// Keep the original wheel key so a saved Scroll preference remains portable.
export const carouselInputDefaults = Object.freeze({ wheel: true, keyboard: true, mouseDrag: true });

export const carouselInputGroup = Object.freeze({
  id: 'input',
  title: 'Input',
  icon: 'pointer',
  level: 'simple',
  fields: Object.freeze([
    { key: 'wheel', label: 'Scroll', type: 'toggle' },
    { key: 'keyboard', label: 'Keyboard', type: 'toggle' },
    { key: 'mouseDrag', label: 'Mouse drag', type: 'toggle' },
  ].map(Object.freeze)),
});

export function normalizeCarouselInput(values) {
  return Object.fromEntries(Object.entries(carouselInputDefaults).map(([key, fallback]) =>
    [key, values?.[key] == null ? fallback : Boolean(values[key])]));
}

// Upgrade only absent fields. The editor still validates every supplied value.
export function restoreCarouselInput(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return values;
  return { ...carouselInputDefaults, ...values };
}

// The editor can curate a second set of groups. Both paths expose the same switches.
export function withCarouselInput(contract) {
  return {
    ...contract,
    groups: [...contract.groups, carouselInputGroup],
    ...(contract.editorGroups && { editorGroups: [...contract.editorGroups, carouselInputGroup] }),
    restoreInputSettings: contract.restoreInputSettings || restoreCarouselInput,
  };
}

const editable = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), dialog, [role="dialog"], [role="slider"], [role="spinbutton"]';

export function carouselKeyAllowed(event, root, options) {
  return options.keyboard && root.contains(root.ownerDocument.activeElement)
    && !event.defaultPrevented && !event.isComposing && !event.altKey && !event.ctrlKey && !event.metaKey
    && !event.target.closest?.(editable);
}

export function carouselWheelPixels(event, root, options) {
  if (!options.wheel || event.defaultPrevented || event.ctrlKey || event.metaKey || event.target.closest?.(editable)) return 0;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  return Number.isFinite(delta) ? delta * unit : 0;
}

// Track a primary mouse press without taking click activation away from cards.
// Capture starts only when the press becomes a drag. Touch stays with the asset.
export function attachCarouselMouseDrag(root, { enabled, accept, start, move, end, signal }) {
  const win = root.ownerDocument.defaultView;
  const events = new win.AbortController();
  let press = null;
  let suppressClick = false;

  function finish(event, cancelled) {
    if (!press || (event && event.pointerId !== press.id)) return;
    const current = press;
    press = null;
    current.events.abort();
    if (current.started && root.hasPointerCapture(current.id)) root.releasePointerCapture(current.id);
    if (current.started) end?.({ dx: current.x - current.originX, dy: current.y - current.originY, cancelled: cancelled || !enabled() }, event);
  }

  function pointerMove(event) {
    if (event.pointerId !== press?.id) return;
    if (!(event.buttons & 1)) { finish(event, true); return; }
    const dx = event.clientX - press.originX, dy = event.clientY - press.originY;
    if (!press.moved && Math.hypot(dx, dy) < 6) return;
    press.moved = true;
    suppressClick = true;
    if (!enabled()) {
      if (press.started) finish(event, true);
      return;
    }
    const deltaX = event.clientX - press.x, deltaY = event.clientY - press.y;
    press.x = event.clientX;
    press.y = event.clientY;
    if (!press.started) {
      press.started = true;
      root.setPointerCapture(event.pointerId);
      start?.(event);
    }
    move?.({ dx, dy, deltaX, deltaY }, event);
  }

  function pointerDown(event) {
    suppressClick = false;
    if (press || event.button !== 0 || !event.isPrimary || event.pointerType !== 'mouse'
      || event.target.closest?.(editable) || (accept && !accept(event))) return;
    const tracking = new win.AbortController();
    press = { id: event.pointerId, originX: event.clientX, originY: event.clientY,
      x: event.clientX, y: event.clientY, started: false, moved: false, events: tracking };
    const track = { capture: true, signal: tracking.signal };
    win.addEventListener('pointermove', pointerMove, track);
    win.addEventListener('pointerup', event => finish(event, false), track);
    win.addEventListener('pointercancel', event => finish(event, true), track);
    root.addEventListener('lostpointercapture', event => finish(event, true), track);
  }

  const listen = { capture: true, signal: events.signal };
  root.addEventListener('pointerdown', pointerDown, listen);
  root.addEventListener('dragstart', event => { if (press) event.preventDefault(); }, listen);
  root.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, listen);
  function dispose() {
    finish(null, true);
    events.abort();
  }
  if (signal?.aborted) dispose();
  else signal?.addEventListener('abort', dispose, { once: true });
  return dispose;
}

// Preserve native card activation in assets with their own calibrated drag handlers.
export function suppressCarouselDragClick(root) {
  return attachCarouselMouseDrag(root, { enabled: () => false });
}

// Horizontal image strips are the non-WebGL presentation of several carousels.
// Keep native touch scrolling and release wheel input to the page at either end.
export function attachCarouselFallbackStrip(root, strip, options, active) {
  const events = new root.ownerDocument.defaultView.AbortController();
  const { signal } = events;
  function desktopScroll() {
    strip.style.overflowX = 'hidden';
  }
  const disposeDrag = attachCarouselMouseDrag(root, {
    enabled: () => options().mouseDrag,
    accept: () => active(),
    start() { desktopScroll(); strip.style.scrollSnapType = 'none'; },
    move({ deltaX }) { strip.scrollLeft -= deltaX; },
    end() { strip.style.scrollSnapType = ''; },
    signal,
  });
  root.addEventListener('touchstart', () => {
    if (active()) strip.style.overflowX = '';
  }, { capture: true, passive: true, signal });
  root.addEventListener('wheel', event => {
    if (!active()) return;
    desktopScroll();
    const delta = carouselWheelPixels(event, root, options());
    if (!delta) return;
    const left = strip.scrollLeft;
    const limit = Math.max(0, strip.scrollWidth - strip.clientWidth);
    if ((delta < 0 && left <= 1) || (delta > 0 && left >= limit - 1)) return;
    event.preventDefault();
    strip.scrollLeft = Math.max(0, Math.min(limit, left + delta));
  }, { passive: false, signal });
  root.addEventListener('keydown', event => {
    if (!active() || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    desktopScroll();
    if (!carouselKeyAllowed(event, root, options())) return;
    const cards = [...strip.children].filter(card => !card.hidden);
    if (!cards.length) return;
    const center = strip.getBoundingClientRect().left + strip.clientWidth / 2;
    const distance = node => Math.abs(node.getBoundingClientRect().left + node.offsetWidth / 2 - center);
    const current = cards.reduce((best, card, index) => distance(card) < distance(cards[best]) ? index : best, 0);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1
      : Math.max(0, Math.min(cards.length - 1, current + (event.key === 'ArrowRight' ? 1 : -1)));
    event.preventDefault();
    const card = cards[next];
    strip.scrollLeft += card.getBoundingClientRect().left + card.offsetWidth / 2 - center;
  }, { signal });
  return () => { events.abort(); disposeDrag(); };
}

// Convert a wheel or trackpad gesture into one discrete advance. At the ends the
// unconsumed gesture reaches the page, including the tail of the final swipe.
export function attachCarouselWheelStep(root, { options, step, canStep = () => true, signal }) {
  let previousAt = -Infinity;
  let previousDirection = 0;
  let accumulated = 0;
  let used = false;
  function onWheel(event) {
    const pixels = carouselWheelPixels(event, root, options());
    if (!pixels) return;
    const direction = Math.sign(pixels);
    if (direction !== previousDirection || event.timeStamp - previousAt > 160) {
      accumulated = 0;
      used = false;
    }
    previousAt = event.timeStamp;
    previousDirection = direction;
    if (!canStep(direction)) return;
    event.preventDefault();
    accumulated += Math.abs(pixels);
    if (!used && accumulated >= 24) {
      used = true;
      step(direction);
    }
  }
  root.addEventListener('wheel', onWheel, { passive: false, signal });
  return () => root.removeEventListener('wheel', onWheel);
}

// These galleries intentionally use native scroll positions for touch, keyboard,
// drag and animation. Change which physical inputs can start a native pan while
// retaining programmatic scroll positions and the browser's own touch inertia.
export function attachNativeCarouselScroll(surface, { axis, options, signal }) {
  const property = axis === 'x' ? 'overflowX' : 'overflowY';
  const original = surface.style[property];
  const setEnabled = enabled => { surface.style[property] = enabled ? original : 'hidden'; };
  const onPointer = event => setEnabled(event.pointerType === 'touch' || options().wheel);
  const onWheel = () => setEnabled(options().wheel);
  const onKey = () => setEnabled(options().keyboard);
  surface.addEventListener('pointerover', onPointer, { passive: true, signal });
  surface.addEventListener('pointerdown', onPointer, { passive: true, signal });
  surface.addEventListener('wheel', onWheel, { capture: true, passive: true, signal });
  surface.addEventListener('keydown', onKey, { capture: true, signal });
  return () => {
    surface.removeEventListener('pointerover', onPointer);
    surface.removeEventListener('pointerdown', onPointer);
    surface.removeEventListener('wheel', onWheel, true);
    surface.removeEventListener('keydown', onKey, true);
    surface.style[property] = original;
  };
}
