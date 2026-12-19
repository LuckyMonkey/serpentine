import { computeTrackMetrics } from './engine/slots';
import { buildSerpentinePath } from './engine/path';

/** Card proportions. The defaults are the focus-tiers pills; hosts may ask for bigger cards (UI2: fridge.local's). */
export interface LayoutSizes {
  maxWidth: number;
  compactMaxWidth: number;
  height: number;
  compactHeight: number;
  maxColumns: number;
}

export const PILL_SIZES: LayoutSizes = { maxWidth: 190, compactMaxWidth: 200, height: 40, compactHeight: 40, maxColumns: 6 };
/** fridge.local's homepage cards (UI1): wide, a square icon well the full height of the card. */
export const CARD_SIZES: LayoutSizes = { maxWidth: 264, compactMaxWidth: 264, height: 60, compactHeight: 54, maxColumns: 5 };

export function computeResponsiveLayout(width: number, height: number, itemCount: number, sizes: LayoutSizes = PILL_SIZES) {
  width = Math.max(1, width);
  height = Math.max(1, height);
  const compact = width < 600;
  const gapX = compact ? 14 : 18;
  const gapY = compact ? 12 : 16;
  const edge = Math.min(width / 8, compact ? 16 : Math.min(48, Math.max(24, Math.round(width * 0.035))));
  const maximum = compact ? sizes.compactMaxWidth : sizes.maxWidth;
  const columns = Math.max(1, Math.min(sizes.maxColumns, Math.floor((width - edge * 2 + gapX) / (maximum + gapX))));
  const itemWidth = Math.min(maximum, (width - edge * 2 - gapX * (columns - 1)) / columns);
  const padX = (width - itemWidth * columns - gapX * (columns - 1)) / 2;
  const padY = Math.min(height / 8, compact ? 16 : 24);
  const itemHeight = Math.max(1, Math.min(compact ? sizes.compactHeight : sizes.height, height - padY * 2));
  const metrics = computeTrackMetrics({ width, height, itemWidth, itemHeight, gapX, gapY, padX, padY });
  const path = buildSerpentinePath(metrics, Math.max(itemCount, metrics.visibleSlotCount + 1));
  return { metrics, path, maxOffsetSlots: Math.max(0, itemCount - metrics.visibleSlotCount) };
}
