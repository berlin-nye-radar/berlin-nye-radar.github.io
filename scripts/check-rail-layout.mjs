import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const baseUrl = process.env.LAYOUT_URL ?? "http://127.0.0.1:4173/";
const chromePath = process.env.CHROME_PATH ?? "google-chrome";
const desktopViewports = [
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1512, 982],
];
const phoneViewports = [
  [390, 844],
  [430, 932],
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(fn, label, timeoutMs = 20000) {
  const start = Date.now();
  let lastError;
  while (Date.now() - start < timeoutMs) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError}` : ""}`);
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 0;
    this.pending = new Map();
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text ?? "Evaluation failed");
    }
    return result.result.value;
  }
}

async function openPage(port) {
  const version = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`);
    if (!response.ok) return null;
    return response.json();
  }, "Chrome debugger");
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  const browser = new Cdp(ws);
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });

  const session = {
    send(method, params = {}) {
      const id = ++browser.nextId;
      browser.ws.send(JSON.stringify({ id, method, params, sessionId }));
      return new Promise((resolve, reject) => {
        browser.pending.set(id, { resolve, reject });
      });
    },
    async evaluate(expression) {
      const result = await session.send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.text ?? "Evaluation failed");
      }
      return result.result.value;
    },
  };

  await session.send("Page.enable");
  await session.send("Runtime.enable");
  return { browser, session, ws };
}

async function setViewport(session, width, height) {
  await session.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width <= 900,
  });
}

async function loadApp(session, width, height) {
  await setViewport(session, width, height);
  await session.send("Page.navigate", { url: baseUrl });
  await waitFor(
    () =>
      session.evaluate(
        `Boolean(document.querySelector(".rail") || document.querySelector(".mobile-bar")) && !document.querySelector(".boot")`,
      ),
    `app load at ${width}x${height}`,
  );
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkDesktop(session, width, height) {
  await loadApp(session, width, height);
  const before = await session.evaluate(`(() => {
    const rail = document.querySelector(".rail");
    const timeline = document.querySelector(".timeline");
    const totals = document.querySelector(".rail .totals");
    const figures = document.querySelector(".rail-figures");
    const railBox = rail.getBoundingClientRect();
    const timelineBox = timeline.getBoundingClientRect();
    const style = getComputedStyle(rail);
    const totalsStyle = getComputedStyle(totals);
    return {
      railBottom: railBox.bottom,
      timelineTop: timelineBox.top,
      overflowY: style.overflowY,
      minHeight: style.minHeight,
      display: style.display,
      flexDirection: style.flexDirection,
      totalsOverflowY: totalsStyle.overflowY,
      totalsClient: totals.clientHeight,
      totalsScroll: totals.scrollHeight,
      railClient: rail.clientHeight,
      railScroll: rail.scrollHeight,
      figuresBottom: figures.getBoundingClientRect().bottom,
    };
  })()`);

  assert(before.display === "flex", `${width}x${height}: rail is not a flex column`);
  assert(
    before.flexDirection === "column",
    `${width}x${height}: rail flex-direction is ${before.flexDirection}`,
  );
  assert(before.overflowY === "auto", `${width}x${height}: rail overflow-y is ${before.overflowY}`);
  assert(before.minHeight === "0px", `${width}x${height}: rail min-height is ${before.minHeight}`);
  assert(
    before.railBottom <= before.timelineTop + 1,
    `${width}x${height}: rail overlaps the timeline (${before.railBottom} > ${before.timelineTop})`,
  );
  assert(
    before.totalsOverflowY !== "auto" && before.totalsOverflowY !== "scroll",
    `${width}x${height}: official figures still scroll internally (${before.totalsOverflowY})`,
  );
  assert(
    before.totalsScroll <= before.totalsClient + 1,
    `${width}x${height}: official figures list is clipped by its own scroll box`,
  );

  await session.evaluate(
    `document.querySelector(".rail").scrollTop = document.querySelector(".rail").scrollHeight`,
  );
  await sleep(100);

  const after = await session.evaluate(`(() => {
    const rail = document.querySelector(".rail");
    const timeline = document.querySelector(".timeline");
    const lastTotal = document.querySelector(".rail .totals .total:last-child");
    const foot = document.querySelector(".rail-foot");
    const railBox = rail.getBoundingClientRect();
    const timelineBox = timeline.getBoundingClientRect();
    const lastBox = lastTotal.getBoundingClientRect();
    const footBox = foot.getBoundingClientRect();
    const visible = (box) =>
      box.top >= railBox.top - 1 &&
      box.bottom <= railBox.bottom + 1 &&
      box.bottom <= timelineBox.top + 1 &&
      box.height > 0;
    return {
      railBottom: railBox.bottom,
      timelineTop: timelineBox.top,
      lastVisible: visible(lastBox),
      footVisible: visible(footBox),
      lastText: lastTotal.textContent.trim().slice(0, 80),
      scrolled: rail.scrollTop > 0 || rail.scrollHeight <= rail.clientHeight + 1,
    };
  })()`);

  assert(after.scrolled, `${width}x${height}: rail did not scroll to the official figures`);
  assert(
    after.lastVisible,
    `${width}x${height}: last official figure is not reachable (${after.lastText})`,
  );
  assert(after.footVisible, `${width}x${height}: rail footer is not reachable above the timeline`);
  assert(
    after.railBottom <= after.timelineTop + 1,
    `${width}x${height}: scrolled rail overlaps the timeline`,
  );
  console.log(`ok desktop ${width}x${height}`);
}

async function checkPhone(session, width, height) {
  await loadApp(session, width, height);
  const layout = await session.evaluate(`(() => {
    const rail = document.querySelector(".rail");
    const mobile = document.querySelector(".mobile-bar");
    const stage = document.querySelector(".stage");
    return {
      railDisplay: getComputedStyle(rail).display,
      mobileDisplay: getComputedStyle(mobile).display,
      stageBottom: stage.getBoundingClientRect().bottom,
      mobileTop: mobile.getBoundingClientRect().top,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  })()`);
  assert(
    layout.railDisplay === "none",
    `${width}x${height}: phone layout still shows the desktop rail`,
  );
  assert(layout.mobileDisplay === "flex", `${width}x${height}: phone bar is missing`);
  assert(
    layout.stageBottom <= layout.mobileTop + 1,
    `${width}x${height}: map overlaps the phone bar`,
  );
  assert(!layout.overflowX, `${width}x${height}: page scrolls horizontally`);

  await session.evaluate(`document.querySelector(".mobile-bar .text-btn").click()`);
  await waitFor(
    () => session.evaluate(`Boolean(document.querySelector(".modal .totals .total"))`),
    `method figures at ${width}x${height}`,
  );
  await session.evaluate(`(() => {
    const modal = document.querySelector(".modal-card");
    modal.scrollTop = modal.scrollHeight;
  })()`);
  const figures = await session.evaluate(`(() => {
    const modal = document.querySelector(".modal-card");
    const last = document.querySelector(".modal .totals .total:last-child");
    const modalBox = modal.getBoundingClientRect();
    const lastBox = last.getBoundingClientRect();
    return {
      reachable: lastBox.bottom <= modalBox.bottom + 1 && lastBox.top >= modalBox.top - 1,
      text: last.textContent.trim().slice(0, 80),
    };
  })()`);
  assert(
    figures.reachable,
    `${width}x${height}: official figures are not reachable in the method sheet (${figures.text})`,
  );
  console.log(`ok phone ${width}x${height}`);
}

const userData = await mkdtemp(join(tmpdir(), "rail-layout-"));
const port = 9333;
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userData}`,
    "about:blank",
  ],
  { stdio: ["ignore", "pipe", "pipe"] },
);

let chromeLog = "";
chrome.stderr.on("data", (chunk) => {
  chromeLog += chunk.toString();
});

try {
  const { session, ws } = await openPage(port);
  for (const [width, height] of desktopViewports) {
    await checkDesktop(session, width, height);
  }
  for (const [width, height] of phoneViewports) {
    await checkPhone(session, width, height);
  }
  ws.close();
  console.log("layout checks passed");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  if (chromeLog) console.error(chromeLog.slice(-2000));
  process.exitCode = 1;
} finally {
  chrome.kill("SIGKILL");
  await new Promise((resolve) => {
    if (chrome.exitCode !== null) resolve();
    else chrome.once("exit", resolve);
  });
  await rm(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
