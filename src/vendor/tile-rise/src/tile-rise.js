import { normalize } from './configuration.js';
import { sectionAtScroll } from './section-scroll.js';
import { sectionTexture } from './section-face.js';
import { createTileField } from './tile-field.js';

export function mountTileRise(host, initial = {}) {
  if (!host?.ownerDocument || host.hasAttribute('data-tile-rise-mounted')) throw new TypeError('Tile Rise needs an available mounting element.');
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const panel = host.hasAttribute('data-tile-panel');
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new win.AbortController();
  const signal = events.signal;
  const anchor = doc.createElement('div');
  const stage = doc.createElement('div');
  anchor.className = 'tile-rise__anchor';
  anchor.setAttribute('aria-hidden', 'true');
  stage.className = 'tile-rise__stage';
  stage.hidden = true;
  const canvas = doc.createElement('canvas');
  stage.append(canvas);
  anchor.append(stage);

  const starters = [];
  if (!host.querySelector(':scope > section')) {
    for (const paper of ['loop', 'fan', 'orbit']) {
      const section = doc.createElement('section');
      section.dataset.tilePaper = paper;
      section.setAttribute('aria-label', paper[0].toUpperCase() + paper.slice(1));
      starters.push(section);
      host.append(section);
    }
  }
  host.prepend(anchor);
  host.setAttribute('data-tile-rise-mounted', '');
  const ownedTabIndex = panel && !host.hasAttribute('tabindex');
  if (ownedTabIndex) host.tabIndex = 0;

  let options = normalize(initial);
  let sections = [];
  let boundaries = [];
  let height = 0;
  let width = 0;
  let pending = 0;
  let destroyed = false;
  let pair = -1;
  let neighbor = -1;
  let activeFaces = [];
  let nearbyFaces = [];
  let prefetch = 0;
  let field;
  let grid = null;
  const captures = new Map();
  let state = { index: 0, next: 0, progress: 0 };
  let scroller = host;
  if (!panel) {
    scroller = host.parentElement;
    while (scroller && !/(auto|scroll)/.test(win.getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    if (scroller === doc.scrollingElement || scroller === doc.documentElement) scroller = null;
  }
  const scrollTarget = scroller || win;
  const offset = () => scroller ? scroller.scrollTop : win.scrollY;

  function releaseCaptures(keep = []) {
    win.clearTimeout(prefetch);
    prefetch = 0;
    for (const [key, entry] of captures) {
      if (keep.includes(entry)) continue;
      entry.events.abort();
      if (entry.texture) field?.releaseFace(entry.texture);
      captures.delete(key);
    }
  }

  function invalidate() {
    pair = -1;
    neighbor = -1;
    activeFaces = [];
    nearbyFaces = [];
    releaseCaptures();
    schedule();
  }

  function measure() {
    if (destroyed) return;
    height = scroller ? scroller.clientHeight : doc.documentElement.clientHeight;
    width = anchor.clientWidth;
    host.style.setProperty('--tile-rise-height', height + 'px');
    const top = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0;
    const nativeStart = offset() - top;
    boundaries = sections.map(section => section.getBoundingClientRect().top + nativeStart);
    invalidate();
  }

  const resize = new win.ResizeObserver(measure);
  const changes = new win.MutationObserver(measure);
  function collect() {
    changes.disconnect();
    resize.disconnect();
    sections = Array.from(host.querySelectorAll(':scope > section'));
    if (starters.length && sections.some(section => !starters.includes(section))) {
      for (const starter of starters.splice(0)) starter.remove();
      sections = Array.from(host.querySelectorAll(':scope > section'));
    }
    resize.observe(host);
    if (scroller && scroller !== host) resize.observe(scroller);
    for (const section of sections) {
      resize.observe(section);
      changes.observe(section, { attributes: true, childList: true, subtree: true, characterData: true });
    }
    measure();
  }

  function hide() {
    stage.hidden = true;
  }

  function pairFaces(index) {
    if (index < 0) return [];
    const next = index + 1;
    if ([sections[index], sections[next]].some(section => section.hasAttribute('data-tile-native')
      || section.offsetHeight < height - 1 || Math.abs(section.offsetWidth - width) > 1)) return [];
    function face(i, crop) {
      const key = i + '/' + crop;
      if (!captures.has(key)) captures.set(key, {
        section: sections[i], crop, events: new win.AbortController(),
        started: false, settled: false, texture: null,
      });
      return captures.get(key);
    }
    const tail = Math.max(0, boundaries[next] - boundaries[index] - height);
    return [face(index, tail), face(next, 0)];
  }

  function capture(entry, density, retryFailed = false) {
    if (entry.started && !(retryFailed && entry.settled && !entry.texture)) return;
    entry.started = true;
    entry.settled = false;
    const signal = entry.events.signal;
    sectionTexture(entry.section, width, height, entry.crop, density, signal)
      .then(image => {
        if (!signal.aborted && image) entry.texture = field.uploadFace(image);
      })
      .catch(() => { /* Unsupported sections retain native scrolling. */ })
      .finally(() => {
        if (signal.aborted) return;
        entry.settled = true;
        schedule();
      });
  }

  function prepare(index, progress, density) {
    const lastPair = sections.length - 2;
    const current = Math.min(index, lastPair);
    if (current < 0) return;
    const other = current === 0 ? Math.min(1, lastPair)
      : current === lastPair || progress < 0.5 ? current - 1 : current + 1;
    const entering = current !== pair;
    if (entering || other !== neighbor) {
      pair = current;
      neighbor = other;
      activeFaces = pairFaces(current);
      nearbyFaces = other !== current ? pairFaces(other) : [];
      releaseCaptures([...activeFaces, ...nearbyFaces]);
    }
    if (!activeFaces.length && !nearbyFaces.length) return;
    if (field === undefined) {
      try { field = createTileField(canvas); } catch { field = null; }
    }
    if (!field) return;
    for (const face of activeFaces) capture(face, density, entering);
    // Upload the adjoining section between paints. Crossing a warm boundary
    // then only changes the bound textures on the same frame as the scroll.
    if (!prefetch && activeFaces.every(face => face.settled) && nearbyFaces.some(face => !face.started)) {
      prefetch = win.setTimeout(() => {
        prefetch = 0;
        for (const face of nearbyFaces) capture(face, density);
      }, 0);
    }
  }

  function render() {
    pending = 0;
    if (destroyed) return;
    // Measure the pair against the actual track position. Content above this
    // asset can change height without resizing the asset itself.
    const viewportTop = scroller ? scroller.getBoundingClientRect().top + scroller.clientTop : 0;
    const shift = sections.length ? sections[0].getBoundingClientRect().top - viewportTop : 0;
    const localTop = (boundaries[0] || 0) - shift;
    state = sectionAtScroll(boundaries, localTop, height);
    const { index, next, progress } = state;
    const density = Math.min(win.devicePixelRatio || 1, 2, 2560 / Math.max(width, height, 1));
    const nearby = shift < height && shift > -(boundaries.at(-1) - boundaries[0]) - height;
    if (!motion.matches && nearby && width && height) prepare(index, progress, density);
    const [front, back] = activeFaces;
    if (pair !== index || !front?.texture || !back?.texture || progress <= 0 || progress >= 1 || motion.matches
      || sections[index]?.contains(doc.activeElement) || sections[next]?.contains(doc.activeElement)) {
      hide();
      return;
    }
    grid = field.draw(width, height, density, progress, options, front.texture, back.texture);
    stage.hidden = false;
  }

  function schedule() {
    if (!pending && !destroyed) pending = win.requestAnimationFrame(render);
  }

  const membership = new win.MutationObserver(collect);
  membership.observe(host, { childList: true });
  scrollTarget.addEventListener('scroll', schedule, { passive: true, signal });
  win.addEventListener('resize', measure, { signal });
  host.addEventListener('load', event => {
    if (!anchor.contains(event.target)) measure();
  }, { capture: true, signal });
  host.addEventListener('focusin', schedule, { signal });
  host.addEventListener('focusout', schedule, { signal });
  motion.addEventListener('change', invalidate, { signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    field = null;
    invalidate();
    hide();
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    field = undefined;
    invalidate();
  }, { signal });
  doc.fonts?.addEventListener('loadingdone', measure, { signal });
  collect();

  function getState() {
    return { options: { ...options }, ...state, sections: sections.length, transitioning: !stage.hidden, grid: grid && { ...grid }, reducedMotion: motion.matches, destroyed };
  }

  return {
    root: host, ready: Promise.resolve(), getState, refresh: measure,
    async update(next) {
      if (destroyed) throw new Error('Tile Rise has been destroyed.');
      options = normalize({ ...options, ...next });
      schedule();
      return getState();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      events.abort();
      membership.disconnect();
      changes.disconnect();
      resize.disconnect();
      win.cancelAnimationFrame(pending);
      releaseCaptures();
      hide();
      field?.destroy();
      field = null;
      anchor.remove();
      for (const section of starters) section.remove();
      host.removeAttribute('data-tile-rise-mounted');
      host.style.removeProperty('--tile-rise-height');
      if (ownedTabIndex) host.removeAttribute('tabindex');
    },
  };
}
