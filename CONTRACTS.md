# Public Contracts (DO NOT RENAME)

## UI (panel.html / panel.js)
- Import CSV button:
  - DOM id: `importBtn`
  - Handler function (panel.js): `importCSV()`
- Build Slates button:
  - DOM id: `buildBtn`
  - Handler function (panel.js): `buildSlates()`
- Parse Data button (optional):
  - DOM id: `parseBtn`
  - Handler function (panel.js): `parseInput()`
- Preview container:
  - DOM selector/id: `slatePreview` (main preview area)
  - Preview elements: `previewLogo`, `previewDate`, `previewTitle`, `previewEvs`, `previewMusic`, `previewTrt`
  - Preview navigation: `previewNav`, `slateCounter`

## Browser functions invoked by UI (panel.js)
- importCSV() -> file picker -> auto-calls parseInput() after 100ms delay
- parseInput() -> calls parseInput() via evalScript -> updates internal parsedData -> calls updatePreview()
- buildSlates() -> calls buildSlatesInTimeline() via evalScript with JSON payload
- updatePreview() -> renders slate preview in DOM from parsedData

## ExtendScript functions invoked via evalScript
- buildSlatesInTimeline(jsonPayload: string) -> main build function in jsx/buildSlates.jsx
- parseInput(textData: string, kind?: string, globals?: object) -> parser in jsx/parseInput.jsx
- Type checks: `typeof buildSlatesInTimeline` and `typeof parseInput` to verify JSX loading

## Asset resolution (paths used today)
- mogrt path: `getMogrtAbsolutePath()` -> `cs.getSystemPath(cs.SystemPath.EXTENSION) + '/mogrt/BLANK_SLATE.mogrt'`
- black clip path: Referenced in JSX as BLACK.png, imported into Premiere project
- tone path: Referenced in JSX as tone.wav, imported into Premiere project

## Critical timing & parsing flow
- Import CSV -> auto-parse after 100ms -> preview update -> Build button enabled
- Build calls JSX with full payload including parsedData, timing, paths, layout settings
- JSX imports MOGRT, black, tone assets and builds on active sequence

## Diagnostics (TO BE REMOVED)
- Diagnostics UI section: `diagnosticsSection`
- Toggle button: `diagToggleTopBtn`
- All diag* function names and handlers (to be fully removed)