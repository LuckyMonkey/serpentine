import { resolvePlacements } from './engine/constraints';
import { computeResponsiveLayout, LayoutSizes, PILL_SIZES } from './layout';
import { SlotMotion, WheelSteps } from './motion';
import { focusIndexAfterStep, updateCardTiers } from './cards';

export interface SerpentineView {
  step: (steps: number) => boolean;
  focus: (index: number) => boolean;
  motion: SlotMotion;
  /** Where a card's slot sits once the track settles (track coordinates), or null when it is off the track. */
  slotCenter: (index: number) => { x: number; y: number } | null;
  /** How many cards the track shows at once. */
  visibleCount: () => number;
  destroy: () => void;
}

export interface MountOptions {
  sizes?: LayoutSizes;
  /** px a card travels while it fades in at the end of the track (rising from below) or out at the start (flying up). */
  spring?: number;
}

/** What paint() last wrote to a card: style and attribute writes cost a style pass, so unchanged values are skipped. */
interface Written { transform: string; translate: string; opacity: string; visible: boolean; live: boolean; origin: string }

export function mountSerpentine(
  element: HTMLElement,
  cards: HTMLElement[],
  onStatus?: (first: number, last: number, total: number) => void,
  onFocus?: (index: number) => void,
  options: MountOptions = {}
): SerpentineView {
  const sizes = options.sizes ?? PILL_SIZES;
  const spring = options.spring ?? 0;
  const motion = new SlotMotion();
  const wheel = new WheelSteps();
  let layout = computeResponsiveLayout(element.clientWidth, element.clientHeight, cards.length, sizes);
  const written: Written[] = cards.map(() => ({ transform: '', translate: '', opacity: '', visible: true, live: true, origin: '' }));
  let lastStatus = '';
  let frame = 0;
  let destroyed = false;
  let focusIndex = 0;
  let focusInitialized = false;
  let tierSlot = Number.NaN;
  let tierFocus = Number.NaN;
  let tierState: ReturnType<typeof updateCardTiers> = [];
  const hoverTimers = new Map<HTMLElement, number>();
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const { signal } = abort;
  if (element.tabIndex < 0) element.tabIndex = 0;

  function syncTiers() {
    const integerSlot = Math.trunc(motion.position);
    if (integerSlot === tierSlot && tierFocus === focusIndex && tierState.length === cards.length) return;
    tierSlot = integerSlot;
    tierFocus = focusIndex;
    tierState = updateCardTiers(cards, focusIndex, layout.path.slots.map(slot => slot.col), tierState);
  }

  function paint() {
    syncTiers();
    const focused = document.activeElement;
    const placements = resolvePlacements(layout.path, cards.length, motion.position * layout.metrics.rowPitch);
    const visible = new Set<number>();
    const last = layout.metrics.visibleSlotCount;
    for (const p of placements) {
      const slot = p.itemIndex - motion.position;
      const opacity = Math.max(0, Math.min(1, slot + 1, last - slot));
      if (opacity <= 0) continue;
      visible.add(p.itemIndex);
      const card = cards[p.itemIndex];
      const w = written[p.itemIndex];
      const transform = `translate3d(${p.left}px, ${p.top}px, 0)`;
      if (w.transform !== transform) { card.style.transform = transform; w.transform = transform; }
      // Entering at the end of the track a card springs up from below; leaving at the start it flies out the top.
      // The CSS translate property composes with the engine's transform without scaling it.
      const lift = !spring || opacity === 1 ? '' : `0 ${((slot < 0 ? -1 : 1) * (1 - opacity) * spring).toFixed(1)}px`;
      if (w.translate !== lift) { card.style.translate = lift; w.translate = lift; }
      const alpha = opacity === 1 ? '1' : opacity.toFixed(3);
      if (w.opacity !== alpha) { card.style.opacity = alpha; w.opacity = alpha; }
      if (!w.visible) { card.style.visibility = 'visible'; delete card.dataset.off; w.visible = true; }
      const live = opacity === 1;
      if (w.live !== live) {
        card.style.pointerEvents = live ? 'auto' : 'none';
        card.tabIndex = live ? 0 : -1;
        card.setAttribute('aria-hidden', String(!live));
        w.live = live;
      }
      const slotIndex = p.itemIndex - Math.floor(motion.position);
      const column = layout.path.slots[slotIndex]?.col ?? layout.path.slots[p.itemIndex]?.col ?? 0;
      const columnCenter = layout.metrics.padX + column * layout.metrics.colPitch + layout.metrics.itemWidth / 2;
      const origin = `${Math.round(Math.max(0, Math.min(layout.metrics.itemWidth, columnCenter - p.left)))}px center`;
      if (w.origin !== origin) { card.style.transformOrigin = origin; w.origin = origin; }
      if (focused === card && !live) element.focus({ preventScroll: true });
    }
    cards.forEach((card, index) => {
      const w = written[index];
      if (visible.has(index) || (!w.visible && !w.live)) return;
      card.style.visibility = 'hidden';
      card.dataset.off = '';   // hosts may take it out of layout (display:none): off-track cards then cost nothing
      card.style.pointerEvents = 'none';
      card.tabIndex = -1;
      card.setAttribute('aria-hidden', 'true');
      w.visible = false;
      w.live = false;
      if (focused === card) element.focus({ preventScroll: true });
    });
    element.dataset.offset = String(motion.position);
    element.dataset.target = String(motion.target);
    element.dataset.animating = String(motion.active);
    if (!motion.active) {
      const status = `${cards.length ? motion.target + 1 : 0}:${Math.min(cards.length, motion.target + last)}:${cards.length}`;
      if (status !== lastStatus) {
        lastStatus = status;
        onStatus?.(cards.length ? motion.target + 1 : 0, Math.min(cards.length, motion.target + last), cards.length);
      }
    }
  }

  function tick(now: number) {
    frame = 0;
    if (destroyed) return;
    motion.sample(now);
    paint();
    if (motion.active) frame = requestAnimationFrame(tick);
  }

  function step(steps: number) {
    const before = motion.target;
    if (!motion.moveBy(steps, performance.now())) return false;
    const nextFocus = focusIndexAfterStep(focusIndex, before, motion.target, cards.length);
    if (nextFocus !== focusIndex) setFocus(nextFocus);
    if (!frame) frame = requestAnimationFrame(tick);
    return true;
  }

  function setFocus(index: number) {
    if (!cards.length) return false;
    const next = Math.max(0, Math.min(cards.length - 1, Math.trunc(index)));
    if (next === focusIndex && focusInitialized) return false;
    focusIndex = next;
    focusInitialized = true;
    onFocus?.(focusIndex);
    paint();
    return true;
  }

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    motion.finish();
    paint();
  }

  function resize() {
    const first = Math.round(motion.position);
    layout = computeResponsiveLayout(element.clientWidth, element.clientHeight, cards.length, sizes);
    lastStatus = '';
    tierSlot = Number.NaN;
    motion.target = first;
    motion.setMax(layout.maxOffsetSlots);
    motion.stepDuration = layout.metrics.turnDepth ? 320 : 240;
    element.style.touchAction = motion.max ? 'pan-x pinch-zoom' : 'auto';
    cards.forEach(card => {
      card.style.width = `${layout.metrics.itemWidth}px`;
      card.style.height = `${layout.metrics.itemHeight}px`;
      card.style.setProperty('--card-height', `${layout.metrics.itemHeight}px`);
    });
    settle();
  }

  element.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    const mode = event.deltaMode; // Read units before deltas (Firefox compatibility).
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
    const direction = Math.sign(event.deltaY);
    if (!motion.active && (direction < 0 ? motion.position === 0 : motion.position === motion.max)) return;
    const steps = wheel.read(mode, event.deltaY, performance.now());
    if (steps) step(steps);
    event.preventDefault();
  }, { passive: false, signal });

  element.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const steps: Record<string, number> = {
      ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1,
      PageDown: layout.metrics.visibleSlotCount, PageUp: -layout.metrics.visibleSlotCount,
      Home: -cards.length, End: cards.length,
    };
    if (steps[event.key] && step(steps[event.key])) event.preventDefault();
  }, { signal });

  element.addEventListener('focus', event => {
    const card = (event.target as HTMLElement).closest?.('.card');
    if (card) {
      const index = cards.indexOf(card as HTMLElement);
      if (index >= 0) setFocus(index);
    }
  }, { capture: true, signal });

  element.addEventListener('pointerover', event => {
    // While the track moves, cards slide under a resting pointer: that is not the person pointing at them.
    if (motion.active) return;
    const card = (event.target as HTMLElement).closest?.('.card') as HTMLElement | null;
    if (!card || !cards.includes(card)) return;
    const previous = hoverTimers.get(card);
    if (previous !== undefined) window.clearTimeout(previous);
    const timer = window.setTimeout(() => setFocus(cards.indexOf(card)), 120);
    hoverTimers.set(card, timer);
  }, { signal });
  element.addEventListener('pointerout', event => {
    const card = (event.target as HTMLElement).closest?.('.card') as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if (!card || (related && card.contains(related))) return;
    const timer = hoverTimers.get(card);
    if (timer !== undefined) window.clearTimeout(timer);
    hoverTimers.delete(card);
  }, { signal });
  element.addEventListener('pointerdown', event => {
    const card = (event.target as HTMLElement).closest?.('.card') as HTMLElement | null;
    if (card) setFocus(cards.indexOf(card));
  }, { signal });

  // Touch: one place per 40 px of finger travel, and a flick keeps going (its speed over the last 100 ms, in places).
  let touch: { id: number; y: number; originY: number; moved: boolean; trail: { y: number; t: number }[] } | null = null;
  let suppressClickUntil = 0;
  element.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || !motion.max) return;
    touch = { id: event.pointerId, y: event.clientY, originY: event.clientY, moved: false, trail: [{ y: event.clientY, t: event.timeStamp }] };
  }, { signal });
  element.addEventListener('pointermove', event => {
    if (!touch || touch.id !== event.pointerId) return;
    const delta = touch.y - event.clientY;
    if (Math.abs(event.clientY - touch.originY) > 10) touch.moved = true;
    touch.trail.push({ y: event.clientY, t: event.timeStamp });
    while (touch.trail.length > 2 && event.timeStamp - touch.trail[0].t > 100) touch.trail.shift();
    const steps = Math.trunc(delta / 40);
    if (steps) {
      step(steps);
      touch.y -= steps * 40;
    }
  }, { signal });
  const release = (event: PointerEvent) => {
    if (touch && touch.id === event.pointerId && touch.moved && event.type === 'pointerup') {
      const first = touch.trail[0];
      const last = touch.trail[touch.trail.length - 1];
      const ms = last.t - first.t;
      const speed = ms > 0 && event.timeStamp - last.t < 80 ? (first.y - last.y) / ms : 0;   // px per ms, up = forward
      if (Math.abs(speed) > 0.5) step(Math.round(flickPlaces(speed)));
    }
    if (touch?.moved) suppressClickUntil = performance.now() + 400;
    touch = null;
  };
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });
  element.addEventListener('click', event => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });
  const updatePreference = () => {
    motion.reducedMotion = preference.matches;
    if (motion.reducedMotion) settle();
  };
  preference.addEventListener('change', updatePreference, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); }, { signal });
  const observer = new ResizeObserver(resize);
  observer.observe(element);
  resize();
  updatePreference();
  if (cards.length && !focusInitialized) setFocus(0);
  const slotCenter = (index: number) => {
    const slot = layout.path.slots[index - motion.target];
    return slot ? { x: slot.cx, y: slot.cy } : null;
  };
  return { step, focus: setFocus, motion, slotCenter, visibleCount: () => layout.metrics.visibleSlotCount, destroy() { destroyed = true; abort.abort(); hoverTimers.forEach(timer => window.clearTimeout(timer)); observer.disconnect(); cancelAnimationFrame(frame); } };
}

/** Places a flick carries on for: none below 0.5 px/ms, then growing with speed, at most 3 screens' worth (24). */
export function flickPlaces(speed: number) {
  const magnitude = Math.min(24, Math.max(0, Math.abs(speed) - 0.5) * 9);
  return magnitude ? Math.sign(speed) * magnitude : 0;
}
