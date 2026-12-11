import { normalize, portrait } from './configuration.js';
import { createTileField } from './tiles.js';

let instanceNumber = 0;

export function mountBreathingPortrait(host, initial = {}) {
  if (!(host instanceof HTMLElement)) throw new TypeError('Breathing Portrait needs a host element.');
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.createElement('div');
  root.className = 'breathing-portrait';
  root.setAttribute('role', 'group');
  const surface = document.createElement('div');
  surface.setAttribute('role', 'img');
  surface.className = 'breathing-portrait__image';
  const instructions = document.createElement('span');
  instructions.className = 'breathing-portrait__instructions';
  instructions.id = 'breathing-portrait-keys-' + ++instanceNumber;
  root.append(surface, instructions);
  host.append(root);
  const field = createTileField(surface);
  let options = normalize(initial);
  let requested = options;
  let picture;
  let loading;
  let revision = 0;
  let destroyed = false;
  let paused = false;
  let pointer = null;
  let time = 0;
  let lastTime = null;
  let frame = 0;
  let markReady, failReady;
  const ready = new Promise((resolve, reject) => { markReady = resolve; failReady = reject; });

  function draw(delta = 0) {
    return field.paint(options, time, delta, pointer, reduced.matches);
  }

  function tick(now) {
    frame = 0;
    const delta = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.08);
    lastTime = now;
    time += delta * options.speed;
    if (draw(delta)) schedule();
    else lastTime = null;
  }

  function schedule() {
    if (!frame && picture && !destroyed && !paused && !reduced.matches && !document.hidden && options.depth > 0) {
      frame = requestAnimationFrame(tick);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = null;
  }

  function resize() {
    if (destroyed) return;
    field.layout(options);
    field.crop(picture, options);
    draw();
    schedule();
  }

  function semantics() {
    const interactive = !reduced.matches && options.depth > 0;
    root.tabIndex = interactive ? 0 : -1;
    root.setAttribute('aria-label', 'Breathing Portrait');
    surface.setAttribute('aria-label', options.imageAlt || 'Tiled image');
    if (interactive) {
      const directional = options.mode === 'pointer';
      root.setAttribute('aria-describedby', instructions.id);
      root.setAttribute('aria-keyshortcuts', directional ? 'Space ArrowUp ArrowDown ArrowLeft ArrowRight Escape' : 'Space');
      instructions.textContent = (directional ? 'Use the arrow keys to move across the tiles. Escape releases them. ' : '') + 'Press Space to pause or resume motion.';
    } else {
      root.removeAttribute('aria-describedby');
      root.removeAttribute('aria-keyshortcuts');
      instructions.textContent = '';
    }
  }

  async function update(patch = {}) {
    if (destroyed) return;
    const next = normalize({ ...requested, ...patch });
    const source = new URL(next.imageUrl || portrait.src, document.baseURI).href;
    const current = ++revision;
    requested = next;
    if (loading && loading.src !== source) {
      loading.image.removeAttribute('src');
      loading = null;
    }
    let nextPicture = picture;
    try {
      if (picture?.src !== source) {
        if (loading?.src !== source) {
          const image = new Image();
          image.src = source;
          loading = { src: source, image, ready: image.decode().then(() => image) };
        }
        nextPicture = await loading.ready;
      }
    } catch (error) {
      if (destroyed || current !== revision) return;
      requested = options;
      loading = null;
      if (!picture) failReady(error);
      throw error;
    }
    if (destroyed || current !== revision) return;
    const resized = !picture || ['tileWidth', 'tileHeight', 'gap', 'corners'].some(key => next[key] !== options[key]);
    const recrop = resized || nextPicture !== picture || next.focalX !== options.focalX || next.focalY !== options.focalY;
    if (nextPicture !== picture) surface.style.setProperty('--portrait-image', 'url(' + JSON.stringify(nextPicture.src) + ')');
    if (next.mode !== options.mode) pointer = null;
    options = next;
    picture = nextPicture;
    loading = null;
    surface.style.backgroundColor = options.seamColor;
    semantics();
    if (resized) field.layout(options);
    if (recrop) field.crop(picture, options);
    draw();
    if (options.depth === 0) stop();
    else schedule();
    markReady();
  }

  function moveTo(x, y) {
    if (destroyed || paused || reduced.matches || options.mode !== 'pointer' || !Number.isFinite(x) || !Number.isFinite(y)) return;
    pointer = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
    schedule();
  }

  function release() {
    pointer = null;
    schedule();
  }

  function track(event) {
    if (options.mode !== 'pointer' || paused || reduced.matches) return;
    const bounds = root.getBoundingClientRect();
    if (!bounds.width || !bounds.height || event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      release();
      return;
    }
    moveTo((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
  }

  function pause() {
    paused = true;
    stop();
  }

  function play() {
    paused = false;
    schedule();
  }

  function togglePause() {
    if (paused) play();
    else pause();
  }

  const listener = { signal: events.signal, passive: true };
  window.addEventListener('pointermove', track, listener);
  window.addEventListener('pointerdown', track, listener);
  window.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') release(); }, listener);
  window.addEventListener('pointercancel', release, listener);
  window.addEventListener('pointerout', event => { if (!event.relatedTarget) release(); }, listener);
  window.addEventListener('blur', release, listener);
  root.addEventListener('blur', release, listener);
  root.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || reduced.matches) return;
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    if (options.mode !== 'pointer') return;
    if (event.key === 'Escape') { release(); return; }
    const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    moveTo((pointer?.x ?? 0.5) + step[0] * 0.1, (pointer?.y ?? 0.5) + step[1] * 0.1);
  }, { signal: events.signal });
  reduced.addEventListener('change', () => {
    stop();
    pointer = null;
    semantics();
    draw();
    schedule();
  }, listener);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  }, listener);
  const observer = new ResizeObserver(resize);
  observer.observe(surface);
  // The first picture that actually reaches the screen settles readiness,
  // even when it replaces an earlier request which is still downloading.
  update(options).catch(failReady);

  function getState() {
    return { options: { ...options }, ready: Boolean(picture) && !destroyed, destroyed, paused,
      reducedMotion: reduced.matches, time, tiles: field.count(), pointer: pointer && { ...pointer } };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    events.abort();
    observer.disconnect();
    stop();
    if (!picture) failReady(new DOMException('Unmounted before the image was ready.', 'AbortError'));
    loading?.image.removeAttribute('src');
    root.remove();
    field.clear();
    picture = loading = null;
  }

  return { root, ready, update, moveTo, release, pause, play, togglePause, getState, destroy };
}
