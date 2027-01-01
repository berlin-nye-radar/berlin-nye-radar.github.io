# Berlin NYE tracker

Bird's-eye map of incidents from Berlin's New Year's Eve. The current event is Silvester 2026/27. The app is a static replay of one night, and the same code can carry later years.

The record stores links, short summaries, and short attributed quotes. It does not re-host posts, articles, photos, or videos.

## Confirmed and unconfirmed

An incident is **confirmed** when it is reported by an official source — Polizei Berlin or Berliner Feuerwehr — or by at least one established news outlet, such as rbb24, Tagesspiegel, Berliner Zeitung, B.Z., Berliner Morgenpost, dpa, taz, Spiegel, or Zeit.

An incident is **unconfirmed** when the only sources are social posts, from X or Reddit, with a specific place and time. Unconfirmed incidents sit on a separate grey layer.

When a confirmed report matches a social post in the same area, within about 45 minutes, and of the same type, the social post is attached as an extra source on the confirmed incident.

Night-wide official figures are kept separate from the mapped incidents. Figures with different cut-off times are shown with their own times and sources. They are not merged.

## Data

Curation happens outside the app. The site reads static JSON. There is no runtime scraping.

Live files for the current event:

- `public/data/events/nye-2026/incidents.json`
- `public/data/events/nye-2026/summary.json`

Each incident keeps a short summary, a place, a time, casualty counts, and source links. A source link opens the original post or article. Sample files in `data/sample/` are for local experiments and are not part of the production build.

`npm run build` validates the live JSON before compiling.

## Run locally

```bash
npm install
npm run dev
```

The dev server listens on `http://127.0.0.1:4173`.

```bash
npm run build
npm run preview
```

## Add a new event year

1. Copy `public/data/events/nye-2026/` to a new folder, for example `public/data/events/nye-2027/`.
2. Replace `incidents.json` and `summary.json` with the new curated record. Keep summaries short, and keep sources as links.
3. Update `manifest.json` with the new event id, time window, and file paths.
4. Point the loader in `src/load.ts` at the new manifest, or add an event switch if more than one year should stay available.
5. Update the coverage note in the methodology text if the new record is still interim.
6. Run `npm run build`.

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- Map tiles and style from [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/)
- Berlin district boundaries from the official ALKIS dataset, simplified. License: [dl-de-zero-2.0](https://www.govdata.de/dl-de/zero-2-0)
- Incident sources are linked from the map. Short quotes are attributed in the notes and in the incident summaries.

## Sources & attribution

Quoted text, headlines, and linked media belong to their original publishers and authors. They are quoted for reference and reporting, with links to the originals. They are not covered by the MIT license, which covers the code only. Rights holders can ask for removal by opening a GitHub issue.

## Disclaimer

Locations may be approximate. District-only reports are drawn as a wide circle, not as a street address. This page is an informal record. Follow official police channels for public safety information.

## License

MIT, for the code only. See [LICENSE](LICENSE). Quoted reporting and linked media stay with their original publishers and authors.
