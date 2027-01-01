export function assetUrl(path: string, base = import.meta.env.BASE_URL): string {
  if (/^https?:\/\//.test(path)) return path;
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const relative = path.startsWith("/") ? path.slice(1) : path;
  return `${prefix}${relative}`;
}
