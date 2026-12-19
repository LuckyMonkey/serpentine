import type { Placement } from './engine/constraints';

export interface CardData {
  name: string;
  url: string;
  description?: string;
  favicon?: string;
  icon?: string;
  screenshot?: string;
  lastVisited?: string | number;
  visits?: number;
  meta?: Record<string, string>;
}

/** The fields emitted by the existing Fridge homepage provider. */
export interface LegacyCardData extends Omit<CardData, 'url'> {
  url?: string;
  link?: string;
  category?: string;
  hero?: string;
  host?: string;
}

export type CardTier = 'l' | 'm' | 's';
export type ColumnMap = readonly (number | (Pick<Placement, 'itemIndex'> & { col: number }))[];

function columnAt(columns: ColumnMap, index: number) {
  const entry = columns[index];
  if (typeof entry === 'number') return entry;
  if (entry && typeof entry === 'object' && entry.itemIndex === index) return entry.col;
  const placement = (columns as readonly { itemIndex?: number; col?: number }[]).find(item => item?.itemIndex === index);
  return placement?.col;
}

/** Assigns the visual tier without depending on DOM state or viewport size. */
export function tierFor(itemIndex: number, focusIndex: number, columns: ColumnMap): CardTier {
  if (itemIndex === focusIndex) return 'l';
  const focusColumn = columnAt(columns, focusIndex);
  if (focusColumn !== undefined && columnAt(columns, itemIndex) === focusColumn) return 'm';
  if (itemIndex === focusIndex - 1 || itemIndex === focusIndex + 1) return 'm';
  return 's';
}

export function focusIndexAfterStep(focusIndex: number, beforeTarget: number, afterTarget: number, itemCount: number) {
  if (!itemCount) return 0;
  const moved = afterTarget - beforeTarget;
  return Math.max(0, Math.min(itemCount - 1, focusIndex + moved));
}

export function normalizeCard(item: LegacyCardData): CardData {
  return {
    ...item,
    url: item.url || item.link || '',
    screenshot: item.screenshot || item.hero,
    meta: {
      ...(item.meta || {}),
      ...(item.category && !(item.meta && 'Category' in item.meta) ? { Category: item.category } : {})
    }
  };
}

function localDay(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
}

export function formatLastVisited(value: string | number | undefined, now = new Date()): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const date = new Date(typeof value === 'number' ? value : value);
  if (Number.isNaN(date.getTime())) return undefined;
  const days = Math.round((localDay(now) - localDay(date)) / 86400000);
  if (days === 0) {
    const hour = date.getHours();
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `today ${hour % 12 || 12}:${minute} ${hour < 12 ? 'am' : 'pm'}`;
  }
  if (days === 1) return 'yesterday';
  if (days > 1) return `${days} days ago`;
  return `on ${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
