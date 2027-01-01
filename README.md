# Berlin NYE tracker

A static bird's-eye map of located incidents from Berlin's New Year's Eve, currently Silvester 2026/27.

![Berlin Silvester incident map](docs/tracker.png)

Live demo: https://michaelwond.github.io/berlin-nye-tracker/

## Features

- Top-down MapLibre map of Berlin districts, with a replay from 31 Dec 18:00 to 1 Jan 06:00 CET.
- Confirmed incidents in red, fire-brigade-only reports in amber, and unconfirmed social reports on a grey layer.
- Chronological feed, incident detail with source links, and a timeline scrubber.
- Night-wide official figures kept separate from the mapped incidents, each with its own cut-off time and source.
- No runtime scraping. The site reads curated JSON.

## Architecture

```mermaid
flowchart LR
  curated["Curated JSON"] --> validation["Zod and JSON Schema validation"]
  validation --> app["Static Vite app"]
  app --> map["MapLibre map"]
```

Curation happens outside the app. `npm run validate:data` checks the live files before `dev` and `build`. The browser loads the same Zod schemas when the dataset is fetched.

## Data schema

Live files for the current event:

- `public/data/events/nye-2026/incidents.json`
- `public/data/events/nye-2026/summary.json`
- `public/data/events/nye-2026/manifest.json`

Contracts:

- [incidents schema](schemas/incidents.schema.json)
- [summary schema](schemas/summary.schema.json)
- [manifest schema](schemas/manifest.schema.json)

Each incident has an id, title, short summary, category, severity, status, time, location, casualty counts, and one or more source links. An unconfirmed summary ends with a sentence that starts with `Unconfirmed:`. The detail card shows that sentence as the reason the item stays on the grey layer.

Sample files in `data/sample/` are for local experiments. They are not part of the production build.

## Verification

An incident is confirmed when it is reported by an official source, Polizei Berlin or Berliner Feuerwehr, or by at least one established news outlet, such as rbb24, Tagesspiegel, Berliner Zeitung, B.Z., Berliner Morgenpost, dpa, taz, Spiegel, or Zeit.

An incident is unconfirmed when the only sources are social posts, from X or Reddit, with a specific place and time.

When a confirmed report matches a social post in the same area, within about 45 minutes, and of the same type, the social post is attached as an extra source on the confirmed incident.

The record stores links, short summaries, and short attributed quotes. It does not re-host posts, articles, photos, or videos. Night-wide figures with different cut-off times are shown separately and are not merged.

## Local development

Use Node.js 22 or newer.

```bash
npm install
npm run dev
```

The dev server listens on `http://127.0.0.1:4173`.

```bash
npm run lint
npm run typecheck
npm test
npm run validate:data
npm run build
npm run preview
```

## Add a new year

1. Copy `public/data/events/nye-2026/` to a new folder, for example `public/data/events/nye-2027/`.
2. Replace `incidents.json` and `summary.json` with the new curated record.
3. Update `manifest.json` with the new event id, time window, and file paths.
4. Point the loader in `src/load.ts` at the new manifest, or add an event switch if more than one year should stay available.
5. Update the coverage note in the methodology text if the new record is still interim.
6. Run `npm run validate:data` and `npm run build`.

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add or verify an incident.

## Tech stack

- Vite, React, and TypeScript
- MapLibre GL JS
- Zod for runtime validation, JSON Schema for the published contract
- Vitest, ESLint, and Prettier
- Basemap: OpenFreeMap dark style, no API key

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- Map tiles and style from [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/)
- Berlin district boundaries from the official ALKIS dataset, simplified. License: [dl-de-zero-2.0](https://www.govdata.de/dl-de/zero-2-0)
- Incident sources are linked from the map. Short quotes are attributed in the notes and in the incident summaries.

## Sources and attribution

Quoted text, headlines, and linked media belong to their original publishers and authors. They are quoted for reference and reporting, with links to the originals. They are not covered by the MIT license, which covers the code only. Rights holders can ask for removal by opening a GitHub issue.

## Disclaimer

Locations may be approximate. District-only reports are drawn as a wide circle, not as a street address. This page is an informal record. Follow official police channels for public safety information.

## License

MIT, for the code only. See [LICENSE](LICENSE). Quoted reporting and linked media stay with their original publishers and authors.
