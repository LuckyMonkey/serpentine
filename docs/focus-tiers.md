# Focus tiers

Serpentine cards use one small data shape shared by the demo and host adapters:

```ts
type CardData = {
  name: string;
  url: string;
  description?: string;
  favicon?: string;       // small, low-resolution image
  icon?: string;          // larger/high-resolution image
  screenshot?: string;
  lastVisited?: string | number;
  visits?: number;
  meta?: Record<string, string>;
};
```

`normalizeCard` also accepts the existing Fridge fields. `link` is used as the
URL, `hero` as a screenshot, and `category` is retained as a `Category` meta
entry. Existing JSON therefore continues to work without a provider migration.

## Tier rule

The pure `tierFor(itemIndex, focusIndex, columns)` function returns:

- `l`: the one focused item;
- `m`: every item in the focused item’s column, plus logical neighbors at
  `focusIndex - 1` and `focusIndex + 1` (including neighbors crossing a U-turn);
- `s`: every other item.

The view writes `data-tier="s|m|l"` while moving existing mounted nodes. It does
not rebuild the card list. The focused card also has `data-focused="true"`.

Focus starts at the first item, changes after a 120 ms pointer dwell, on pointer
tap, and when a card receives keyboard focus. A wheel, arrow-key, page, or touch
step advances focus by the same clamped number of logical slots, so the focus
stays at its slot while the serpentine moves beneath it. Hosts can call
`view.focus(index)` and receive `onFocus(index)` callbacks.

## Host data and rendering

The host supplies JSON to its adapter, which creates one link node per item.
Favicons are used for the compact tier. Medium cards use `icon` when available
and otherwise enlarge the favicon in a soft tile. The adapter owns the focus
panel: it shows a screenshot or icon, name, URL host, description, relative last
visit wording, visit count, and all `meta` entries in a definition list.

On wide screens the panel takes roughly 40% of the shell and the track is
measured in the remaining space. Below 760 px it moves above the track. The
panel cross-fades in 150 ms, disabled by reduced-motion preferences.

## Not done

The engine still uses one shared item width for deterministic slot and U-turn
clearance. It does not make the focused column 1.35× wider: doing that would
require per-column clearance and new collision guarantees, so the requested
content tiers remain independent of that optional geometry change.
