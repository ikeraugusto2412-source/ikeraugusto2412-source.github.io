import { defaults, normalize, picture } from './configuration.js';
import { createTree } from './quadtree.js';

const SPLIT_TIME = 0.13;
const MERGE_TIME = 0.24;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const directions = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };

export function mountQuadtreeFocus(host, input = {}) {
  if (!host || host.nodeType !== 1) throw new TypeError('Provide a host element for Quadtree Focus.');
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const canvas = doc.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Quadtree Focus requires Canvas 2D.');

  const events = new win.AbortController();
  const listener = { signal: events.signal };
  const passive = { ...listener, capture: true, passive: true };
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const attributes = new Map(['tabindex', 'role', 'aria-label', 'aria-keyshortcuts'].map(name => [name, host.getAttribute(name)]));
  const labelled = host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby');
  const hadClass = host.classList.contains('quadtree-focus-host');
  host.classList.add('quadtree-focus-host');
  if (!host.hasAttribute('tabindex')) host.tabIndex = 0;
  if (!host.hasAttribute('role')) host.setAttribute('role', 'img');
  host.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Space Escape');
  canvas.className = 'quadtree-focus';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  let options = normalize(input);
  let requested = options;
  let image = null;
  let loading = null;
  let revision = 0;
  const tree = createTree();
  // Layout, rebuilt whenever the host, the picture or a tile size changes.
  let width = 0;
  let height = 0;
  let ratio = 1;
  let scale = 1;
  let grid = null;
  let field = null;
  let fieldCols = 0;
  let fieldRows = 0;
  let fieldCell = 1;
  let focus = null;
  let frame = 0;
  let last = 0;
  let paused = false;
  let visible = true;
  let destroyed = false;
  let tileCount = 0;
  let photoTileCount = 0;
  let markReady;
  let failReady;
  const ready = new Promise((resolve, reject) => { markReady = resolve; failReady = reject; });
  ready.catch(() => {});

  const canRun = () => !destroyed && visible && !doc.hidden && !paused && grid;

  function describe() {
    if (!labelled) host.setAttribute('aria-label', (options.imageAlt || 'Picture') + ' Shown in color blocks that sharpen near the pointer. Use the arrow keys to move the focus. Space pauses.');
  }

  function buildGrid() {
    grid = null;
    tree.clear();
    if (!image || !width || !height) return;
    const steps = clamp(Math.round(Math.log2(options.largestTile / options.smallestTile)), 1, 6);
    // The smallest color tile is a whole, even number of device pixels, so every tile edge is crisp.
    const smallest = Math.max(2, Math.round(options.largestTile * scale * ratio / 2 ** steps / 2) * 2);
    const size = smallest * 2 ** steps / ratio;
    const pictureWidth = width * options.imageWidth / 100;
    const pictureHeight = height * options.imageHeight / 100;
    const pictureRadius = Math.min(options.imageRadius, pictureWidth / 2, pictureHeight / 2);
    const cols = Math.max(1, Math.ceil(pictureWidth / size - 0.001));
    const rows = Math.max(1, Math.ceil(pictureHeight / size - 0.001));
    const left = Math.round((width - cols * size) / 2 * ratio) / ratio;
    const top = Math.round((height - rows * size) / 2 * ratio) / ratio;
    const pixelsWide = cols * smallest * 2 ** steps;
    const pixelsHigh = rows * smallest * 2 ** steps;

    // The picture, cropped to cover the whole tile grid.
    const photo = doc.createElement('canvas');
    photo.width = pixelsWide;
    photo.height = pixelsHigh;
    const paint = photo.getContext('2d');
    const cover = Math.max(pixelsWide / image.naturalWidth, pixelsHigh / image.naturalHeight);
    const drawnWide = image.naturalWidth * cover;
    const drawnHigh = image.naturalHeight * cover;
    paint.imageSmoothingQuality = 'high';
    paint.drawImage(image, (pixelsWide - drawnWide) * options.focalX / 100, (pixelsHigh - drawnHigh) * options.focalY / 100, drawnWide, drawnHigh);

    // One small canvas per tile size, each pixel the average color of one tile.
    // Halving step by step keeps every average exact.
    const colors = [];
    let source = photo;
    while (source.width >= cols * 2 ** steps * 2) {
      const half = doc.createElement('canvas');
      half.width = Math.ceil(source.width / 2);
      half.height = Math.ceil(source.height / 2);
      const halfPaint = half.getContext('2d');
      halfPaint.imageSmoothingQuality = 'high';
      halfPaint.drawImage(source, 0, 0, half.width, half.height);
      source = half;
    }
    // Tile sizes that are not a power of two finish with one uneven step.
    const finest = doc.createElement('canvas');
    finest.width = cols * 2 ** steps;
    finest.height = rows * 2 ** steps;
    const finestPaint = finest.getContext('2d');
    finestPaint.imageSmoothingQuality = 'high';
    finestPaint.drawImage(source, 0, 0, finest.width, finest.height);
    colors[steps] = finest;
    for (let level = steps - 1; level >= 0; level--) {
      const coarse = doc.createElement('canvas');
      coarse.width = cols * 2 ** level;
      coarse.height = rows * 2 ** level;
      coarse.getContext('2d').drawImage(colors[level + 1], 0, 0, coarse.width, coarse.height);
      colors[level] = coarse;
    }
    const levels = colors.map((sheet, level) => {
      const tile = size / 2 ** level;
      const fill = ctx.createPattern(sheet, 'repeat');
      fill.setTransform(new win.DOMMatrix([tile, 0, 0, tile, left, top]));
      return { tile, fill, inset: options.gap * scale / 2 * 0.8 ** level, radius: tile * options.corners / 100 };
    });
    const sharp = ctx.createPattern(photo, 'repeat');
    sharp.setTransform(new win.DOMMatrix([1 / ratio, 0, 0, 1 / ratio, left, top]));
    // The sharp picture is seamless: no gaps and no corners.
    levels.push({ tile: size / 2 ** (steps + 1), fill: sharp, inset: 0, radius: 0, sharp: true });
    let pictureEdge = null;
    if (pictureWidth !== width || pictureHeight !== height || pictureRadius > 0) {
      pictureEdge = new win.Path2D();
      pictureEdge.roundRect((width - pictureWidth) / 2, (height - pictureHeight) / 2, pictureWidth, pictureHeight, pictureRadius);
    }
    grid = { cols, rows, left, top, size, steps, depth: steps + 1, levels, pictureEdge };
    tree.layout(grid);

    fieldCell = Math.max(6, size / 2 ** Math.min(steps, 3));
    fieldCols = Math.ceil(cols * size / fieldCell);
    fieldRows = Math.ceil(rows * size / fieldCell);
    field = new Float32Array(fieldCols * fieldRows);
  }

  const attention = (x, y) => field[clamp(Math.floor(y / fieldCell), 0, fieldRows - 1) * fieldCols + clamp(Math.floor(x / fieldCell), 0, fieldCols - 1)];

  // Attention rises around the focus and drains away everywhere else. Returns true while it is still changing.
  function stepField(seconds) {
    // After the hold time a fully sharp spot has drained to where the largest blocks close again.
    const keep = Math.exp(-seconds * 2.8 / options.holdTime);
    const rise = motion.matches ? 1 : Math.min(1, seconds * 10);
    const spread = options.focusRadius * scale / 2.4;
    const fx = focus ? focus.x - grid.left : 0;
    const fy = focus ? focus.y - grid.top : 0;
    let changing = false;
    for (let row = 0; row < fieldRows; row++) {
      const dy = (row + 0.5) * fieldCell - fy;
      for (let col = 0; col < fieldCols; col++) {
        const index = row * fieldCols + col;
        const before = field[index];
        let value = before * keep;
        if (focus) {
          const dx = (col + 0.5) * fieldCell - fx;
          const target = 1.05 * Math.exp(-(dx * dx + dy * dy) / (2 * spread * spread));
          if (target > value) value = Math.max(value, before + (target - before) * rise);
        }
        if (value < 0.004) value = 0;
        if (Math.abs(value - before) > 0.0015) changing = true;
        field[index] = value;
      }
    }
    return changing;
  }

  const wants = (level, ix, iy) => {
    const tile = grid.levels[level].tile;
    return attention((ix + 0.5) * tile, (iy + 0.5) * tile) > 0.06 + 0.78 * level / (grid.depth - 1);
  };

  function draw() {
    const pictureEdge = grid?.pictureEdge;
    if (pictureEdge) {
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.clip(pictureEdge);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = options.gapColor;
    ctx.fillRect(0, 0, width, height);
    tileCount = 0;
    photoTileCount = 0;
    if (!grid) return;
    const { left, top, levels } = grid;
    // Whole tiles of one size are filled together; pieces still leaving their parent are painted one by one.
    const whole = levels.map(() => new win.Path2D());
    const used = levels.map(() => false);
    const leaving = [];
    tree.walk((level, ix, iy, progress, quadrant) => {
      tileCount++;
      const { tile, inset, radius, sharp } = levels[level];
      if (sharp) photoTileCount++;
      const x = left + ix * tile;
      const y = top + iy * tile;
      if (quadrant < 0) {
        used[level] = true;
        if (radius > 0.4) whole[level].roundRect(x + inset, y + inset, tile - inset * 2, tile - inset * 2, radius);
        else whole[level].rect(x + inset, y + inset, tile - inset * 2, tile - inset * 2);
      } else leaving.push(level, x, y, progress, quadrant);
    });
    for (let level = 0; level < levels.length; level++) {
      if (!used[level]) continue;
      ctx.imageSmoothingEnabled = Boolean(levels[level].sharp);
      ctx.fillStyle = levels[level].fill;
      ctx.fill(whole[level]);
    }
    for (let index = 0; index < leaving.length; index += 5) {
      const level = leaving[index];
      const x = leaving[index + 1];
      const y = leaving[index + 2];
      const progress = leaving[index + 3];
      const quadrant = leaving[index + 4];
      const eased = progress * progress * (3 - 2 * progress);
      const own = levels[level];
      const parent = levels[level - 1];
      const onLeft = quadrant % 2 === 0;
      const onTop = quadrant < 2;
      // The outer edges keep the parent's outline and ease to the piece's own; the inner edges crack open.
      const outer = mix(parent.inset, own.inset, eased);
      const inner = own.inset * eased;
      const x0 = x + (onLeft ? outer : inner);
      const y0 = y + (onTop ? outer : inner);
      const x1 = x + own.tile - (onLeft ? inner : outer);
      const y1 = y + own.tile - (onTop ? inner : outer);
      const corner = (horizontal, vertical) => horizontal && vertical ? mix(parent.radius, own.radius, eased) : own.radius * eased;
      const path = new win.Path2D();
      path.roundRect(x0, y0, x1 - x0, y1 - y0, [corner(onLeft, onTop), corner(!onLeft, onTop), corner(!onLeft, !onTop), corner(onLeft, !onTop)]);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.fillStyle = parent.fill;
      ctx.fill(path);
      ctx.imageSmoothingEnabled = Boolean(own.sharp);
      ctx.globalAlpha = eased;
      ctx.fillStyle = own.fill;
      ctx.fill(path);
    }
    ctx.globalAlpha = 1;
    if (pictureEdge) ctx.restore();
  }

  function stopFrame() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
  }

  function schedule() {
    if (frame || !canRun()) return;
    last = win.performance.now();
    const tick = time => {
      frame = 0;
      if (!canRun()) return;
      const seconds = clamp((time - last) / 1000, 0.001, 0.05);
      last = time;
      const fieldMoving = stepField(seconds);
      const instant = motion.matches;
      const treeMoving = tree.step(wants, instant ? 1 : seconds / SPLIT_TIME, instant ? 1 : seconds / MERGE_TIME);
      draw();
      if (fieldMoving || treeMoving) frame = win.requestAnimationFrame(tick);
    };
    frame = win.requestAnimationFrame(tick);
  }

  function release() {
    if (!focus) return;
    focus = null;
    schedule();
  }

  function reset() {
    stopFrame();
    focus = null;
    tree.clear();
    field?.fill(0);
    draw();
  }

  function resize() {
    if (destroyed) return;
    const w = host.clientWidth;
    const h = host.clientHeight;
    const nextRatio = Math.min(win.devicePixelRatio || 1, 2, 4096 / Math.max(1, w, h));
    const cols = Math.max(1, Math.round(w * nextRatio));
    const rows = Math.max(1, Math.round(h * nextRatio));
    if (width === w && height === h && canvas.width === cols && canvas.height === rows) return;
    stopFrame();
    focus = null;
    width = w;
    height = h;
    ratio = nextRatio;
    scale = clamp(Math.min(w / 1280, h / 720), 0.5, 1.3);
    canvas.width = cols;
    canvas.height = rows;
    ctx.setTransform(cols / Math.max(w, 1), 0, 0, rows / Math.max(h, 1), 0, 0);
    buildGrid();
    draw();
  }

  function moveTo(x, y) {
    if (!canRun() || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < 0 || x > width || y < 0 || y > height) {
      release();
      return;
    }
    focus = { x, y };
    schedule();
  }

  function pointer(event) {
    if (event.isPrimary === false) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    moveTo((event.clientX - box.left) * width / box.width, (event.clientY - box.top) * height / box.height);
  }

  function pause() {
    if (destroyed || paused) return;
    paused = true;
    stopFrame();
  }

  function play() {
    if (destroyed || !paused) return;
    paused = false;
    schedule();
  }

  function togglePause() {
    if (paused) play();
    else pause();
  }

  async function update(patch = {}) {
    if (destroyed) return;
    const next = normalize({ ...requested, ...patch });
    const source = new URL(next.imageUrl || picture.src, doc.baseURI).href;
    const current = ++revision;
    requested = next;
    if (loading && loading.src !== source) loading = null;
    let nextImage = image;
    try {
      if (image?.src !== source) {
        if (!loading) {
          const element = new win.Image();
          element.src = source;
          loading = { src: source, ready: element.decode().then(() => element) };
        }
        nextImage = await loading.ready;
      }
    } catch (error) {
      if (destroyed || current !== revision) return;
      requested = options;
      loading = null;
      if (!image) failReady(error);
      throw error;
    }
    if (destroyed || current !== revision) return;
    const rebuild = nextImage !== image || [
      'focalX', 'focalY', 'imageWidth', 'imageHeight', 'imageRadius', 'largestTile', 'smallestTile', 'gap', 'corners',
    ].some(name => next[name] !== options[name]);
    options = next;
    image = nextImage;
    loading = null;
    describe();
    if (rebuild) {
      // A new picture or tile size starts from whole blocks.
      stopFrame();
      buildGrid();
    }
    draw();
    schedule();
    markReady();
  }

  doc.addEventListener('pointermove', pointer, passive);
  doc.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') pointer(event);
  }, passive);
  doc.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse' && event.isPrimary) release();
  }, passive);
  doc.addEventListener('pointercancel', event => { if (event.isPrimary) release(); }, passive);
  doc.addEventListener('pointerout', event => { if (!event.relatedTarget && event.isPrimary) release(); }, passive);
  win.addEventListener('blur', release, listener);
  host.addEventListener('keydown', event => {
    if (event.target !== host || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === ' ') {
      event.preventDefault();
      togglePause();
      return;
    }
    if (event.key === 'Escape') {
      reset();
      return;
    }
    const direction = directions[event.key];
    if (!direction || !canRun()) return;
    event.preventDefault();
    const step = grid.size * (event.shiftKey ? 1 : 0.5);
    const from = focus || { x: width / 2 - direction[0] * step, y: height / 2 - direction[1] * step };
    moveTo(clamp(from.x + direction[0] * step, 0, width), clamp(from.y + direction[1] * step, 0, height));
  }, listener);

  const observer = new win.ResizeObserver(resize);
  observer.observe(host);
  const intersection = new win.IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule();
    else {
      focus = null;
      stopFrame();
    }
  });
  intersection.observe(host);
  win.addEventListener('resize', resize, listener);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) {
      focus = null;
      stopFrame();
    } else schedule();
  }, listener);
  motion.addEventListener('change', schedule, listener);
  resize();
  update().catch(() => {});

  return {
    root: canvas, ready, update, moveTo, release, pause, play, togglePause, reset,
    getState() {
      return {
        status: destroyed ? 'destroyed' : image ? 'ready' : 'loading', configuration: { ...options },
        width, height, paused, running: Boolean(frame), reducedMotion: motion.matches,
        imageReady: Boolean(image), tileCount, photoTileCount, splitCount: tree.splitCount,
        tileSizes: grid ? grid.levels.slice(0, -1).map(level => level.tile / scale) : [],
        columns: grid ? grid.cols : 0, rows: grid ? grid.rows : 0,
        focusing: Boolean(focus), focusX: focus ? focus.x : null, focusY: focus ? focus.y : null,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      events.abort();
      observer.disconnect();
      intersection.disconnect();
      stopFrame();
      if (!image) failReady(new win.DOMException('Unmounted before the picture was ready.', 'AbortError'));
      grid = null;
      field = null;
      tree.clear();
      canvas.remove();
      canvas.width = canvas.height = 0;
      if (!hadClass) host.classList.remove('quadtree-focus-host');
      for (const [name, value] of attributes) {
        if (value === null) host.removeAttribute(name);
        else host.setAttribute(name, value);
      }
    },
  };
}

export { defaults };
