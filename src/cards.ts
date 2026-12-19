import type { Placement } from './engine/constraints';

export interface CardData {
  name: string;
  url: string;
  description?: string;
  favicon?: string;
  icon?: string;
  touchIcon?: string;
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
  touch_icon?: string;
}

export type CardTier = 'l' | 'm' | 's';
export type ColumnMap = readonly (number | (Pick<Placement, 'itemIndex'> & { col: number }))[];

/** Assigns the visual tier without depending on DOM state or viewport size. */
export function tierFor(itemIndex: number, focusIndex: number, columns: ColumnMap): CardTier {
  if (itemIndex === focusIndex) return 'l';
  if (itemIndex === focusIndex - 1 || itemIndex === focusIndex + 1) return 'm';
  return 's';
}

export interface TierAttributeCard {
  setAttribute: (name: string, value: string) => void;
}

/** Applies tier attributes only when their value changed. */
export function updateCardTiers(
  cards: readonly TierAttributeCard[],
  focusIndex: number,
  columns: ColumnMap,
  previous: readonly CardTier[] = []
) {
  const next: CardTier[] = [];
  cards.forEach((card, index) => {
    const tier = tierFor(index, focusIndex, columns);
    next[index] = tier;
    if (previous[index] !== tier) card.setAttribute('data-tier', tier);
    const focused = String(index === focusIndex);
    if (previous[index] === undefined || String(previous[index] === 'l') !== focused) {
      card.setAttribute('data-focused', focused);
    }
  });
  return next;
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
    touchIcon: item.touchIcon || item.touch_icon,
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
