# Focus tiers implementation report

Implemented the focus-tier card experience on branch `focus-tiers`.

## Delivered

- Added and exported `CardData`, legacy Fridge normalization, `tierFor`, relative
  last-visited formatting, and slot-following focus helpers in `src/cards.ts`.
- Added one focused item to `mountSerpentine`, including `view.focus(index)`, an
  `onFocus(index)` callback, keyboard/pointer/tap focus, 120 ms hover dwell, and
  focus movement that follows the track’s logical slot.
- Cards now receive `data-tier="s|m|l"` and `data-focused="true"` without node
  rebuilding.
- Updated the Fridge adapter with compact favicon cards, medium icon/description
  cards, a responsive framed focus panel, screenshot/icon fallback, host,
  description, visit details, metadata, and reduced-motion-aware cross-fade.
- Updated the demo with realistic card data, inline SVG favicons/screenshots,
  visit history, metadata, and all three visual tiers.
- Added tier, edge, turn-adjacency, date-wording, and slot-following tests.
- Added [docs/focus-tiers.md](docs/focus-tiers.md).
- Rebuilt `dist/demo.js` and `dist/fridge-homepage.js`.

## Verification

All requested commands pass:

```text
nice npm test       4 suites, 25 tests passed
nice npm run typecheck
nice npm run build
```

The test script uses Node’s native test runner with the installed `tsx` loader.
The previous `tsx --test` launcher could not create its temporary IPC pipe in
this restricted environment (`listen EPERM`), so `package.json` now uses the
equivalent `node --import tsx --test` invocation.

## Optional column-width item

Per-column widths were not changed. The current deterministic path and U-turn
clearance proofs use one shared card width; introducing a wider focus column
would require per-column pitch/turn clearance and new overlap tests. The content
tiers and responsive focus panel are implemented independently of that optional
geometry change.

No live deployment files, `/srv`, or external services were touched, and no git
commit was created.
