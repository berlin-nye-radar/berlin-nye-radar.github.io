# Berlin // Silvester 2026/27

Bird's-eye incident map for Berlin New Year's Eve 2026/27. The page is a static replay of one night. Later years can reuse the same app by adding another event folder.

## Stack

- Vite, React, TypeScript
- MapLibre GL
- OpenFreeMap Dark basemap, restyled locally. No API key.
- Berlin Bezirke from the official ALKIS WFS, simplified. License: dl-de-zero-2.0.

## Run

```bash
npm install
npm run dev
```

The dev server listens on `http://127.0.0.1:4173`.

```bash
npm run build
npm run preview
```

`npm run build` validates the live JSON before compiling.

## Replace the live data

Overwrite these files, then rebuild:

- `public/data/events/nye-2026/incidents.json`
- `public/data/events/nye-2026/summary.json`

Optional companion files for the same event:

- `public/data/events/nye-2026/notes.md`
- `public/data/events/nye-2026/manifest.json`

Sample files live in `data/sample/` and are not part of the production build.

Coverage in the current record runs to about 02:00 on 1 January 2027. Update the map after the morning police and fire brigade reports.

Night-wide figures in `summary.json` use different cut-off times. Keep each figure with its own time and source. Do not merge the midnight fire call-out count with the later fires-attended count.
