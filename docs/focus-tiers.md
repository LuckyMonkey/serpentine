# Focus tiers

Serpentine cards use one small data shape shared by the demo and host adapters:

```ts
type CardData = {
  name: string;
  url: string;
  description?: string;
  favicon?: string;       // small, low-resolution image
  icon?: string;          // larger/high-resolution image
  touchIcon?: string;     // site's apple-touch-icon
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
- `m`: only the logical neighbors at `focusIndex - 1` and `focusIndex + 1`,
  including neighbors crossing a U-turn;
- `s`: every other item.

Small cards are the default: their slots are 40px high, with a 16px favicon,
one-line name, and no description. The focused item remains small in the track;
its large form is the framed focus panel. Medium cards keep the same slot
geometry but use `scale: 1.3`, a raised stacking order, a larger icon, and the
one-line description.

The view writes `data-tier="s|m|l"` while moving existing mounted nodes. Tier
work is checked only when the integer slot or focus index changes, and the view
updates only cards whose tier or focused state changed. Per-frame paint only
updates placement and visibility; it does not read layout geometry.

Focus starts at the first item, changes after a 120 ms pointer dwell, on pointer
tap, and when a card receives keyboard focus. A wheel, arrow-key, page, or touch
step advances focus by the same clamped number of logical slots, so the focus
stays at its slot while the serpentine moves beneath it. Hosts can call
`view.focus(index)` and receive `onFocus(index)` callbacks.

## Host data and rendering

The host supplies JSON to its adapter, which creates one link node per item.
Small cards always use `favicon`. Medium cards prefer `touchIcon`, then `icon`,
then the low-resolution favicon on a soft tile, then a letter tile. The focus
panel uses a screenshot when present and otherwise follows the same icon
priority. The adapter owns the focus panel: it shows the visual, name, URL host,
description, relative last visit wording, visit count, and all `meta` entries in
a definition list.

On wide screens the panel takes roughly 40% of the shell and the track is
measured in the remaining space. Below 760 px it moves above the track. The
panel cross-fades in 150 ms, disabled by reduced-motion preferences.

The engine still uses one shared item width and height for deterministic slot
and U-turn clearance. Medium growth is visual only, so the serpentine path and
its timing remain unchanged. Scale origins point toward the current column
centre, including turn lanes, to keep the focus ring visually clear.
