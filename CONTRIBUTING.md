# Contributing

Incident data is curated by hand. The app only reads static JSON.

## Add or correct an incident

1. Edit `public/data/events/nye-2026/incidents.json`.
2. Give the incident a stable id, a short summary, a Berlin location, a time, and at least one source link.
3. Mark it `confirmed` only when an official source or an established news outlet reported it. Social-only reports stay `unconfirmed` and need a final sentence that starts with `Unconfirmed:`.
4. If a social post matches a confirmed report in the same area, within about 45 minutes, and of the same type, attach the social post as an extra source on the confirmed incident.
5. Keep night-wide figures in `summary.json`. Do not merge figures that have different cut-off times.
6. Record the source, author when known, publish time, and original link. Quote only a short attributed excerpt.
7. Run `npm run validate:data` and `npm test`.

## Verify a change

```bash
npm run lint
npm run typecheck
npm test
npm run validate:data
npm run build
```

Do not commit `dist/`, sample files under `public/`, or downloaded copies of posts, articles, photos, or videos.
