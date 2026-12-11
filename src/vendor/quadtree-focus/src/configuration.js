const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};

export const picture = freeze({
  value: 'fold-index-fan',
  label: 'Red fold',
  alt: 'A red lacquer fan covers one eye above a cobalt shirt.',
  src: new URL('../demo/media/fold-index-fan.webp', import.meta.url).href,
});

const ranges = {
  focalX: { value: 50, min: 0, max: 100, step: 1, unit: '%' },
  focalY: { value: 50, min: 0, max: 100, step: 1, unit: '%' },
  imageWidth: { value: 100, min: 20, max: 100, step: 1, unit: '%' },
  imageHeight: { value: 100, min: 20, max: 100, step: 1, unit: '%' },
  imageRadius: { value: 0, min: 0, max: 160, step: 1, unit: 'px' },
  largestTile: { value: 160, min: 80, max: 320, step: 4, unit: 'px' },
  smallestTile: { value: 10, min: 4, max: 40, step: 1, unit: 'px' },
  focusRadius: { value: 300, min: 100, max: 600, step: 10, unit: 'px' },
  gap: { value: 3, min: 0, max: 10, step: 0.5, unit: 'px' },
  corners: { value: 16, min: 0, max: 50, step: 1, unit: '%' },
  holdTime: { value: 1.6, min: 0.2, max: 6, step: 0.1, unit: 's' },
};

export const defaults = freeze({
  image: picture.value,
  imageUrl: '',
  imageAlt: picture.alt,
  ...Object.fromEntries(Object.entries(ranges).map(([key, range]) => [key, range.value])),
  gapColor: '#0a0a0c',
});

// The canonical image value, the same in every image contract: a JPEG, PNG or
// WebP data URL, a project path kept as written, or an http(s) URL without
// credentials. Anything else normalizes to "", which shows the slot's default image.
function safeImage(value) {
  if (typeof value !== 'string' || value.length > 2_000_000) return '';
  if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  if (value.length > 2048 || /[\s<>\\\u0000-\u001f\u007f]/.test(value) || value.startsWith('//')) return '';
  if (/^(?:\.\.?\/|\/)/.test(value)) return value;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && url.href.length <= 2048 ? url.href : '';
  } catch {
    return '';
  }
}

export function normalize(input = {}) {
  const result = { ...defaults };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return result;
  for (const [key, { min, max, step }] of Object.entries(ranges)) {
    const raw = input[key];
    if (typeof raw !== 'number' && !(typeof raw === 'string' && raw.trim())) continue;
    const value = Number(raw);
    if (Number.isFinite(value)) result[key] = Number((Math.round(Math.min(max, Math.max(min, value)) / step) * step).toFixed(2));
  }
  // The smallest tile is at most half of the largest, so there is always something to split into.
  result.smallestTile = Math.min(result.smallestTile, result.largestTile / 2);
  result.imageUrl = safeImage(input.imageUrl);
  result.imageAlt = typeof input.imageAlt === 'string' ? input.imageAlt.slice(0, 300) : result.imageUrl ? '' : picture.alt;
  if (typeof input.gapColor === 'string' && /^#[\da-f]{6}$/i.test(input.gapColor)) result.gapColor = input.gapColor.toLowerCase();
  return result;
}

function slider(key, label, description, editorCategory) {
  const { min, max, step, unit } = ranges[key];
  return { key, label, description, type: 'range', min, max, step, unit, numberInput: true, ...(editorCategory ? { editorCategory } : {}) };
}

const groups = [
  { id: 'images', title: 'Images', level: 'simple', fields: [
    { key: 'image', label: 'Picture', type: 'image', imageUrlKey: 'imageUrl', altKey: 'imageAlt', focalXKey: 'focalX', focalYKey: 'focalY', options: [picture] },
    slider('focalX', 'Horizontal crop', 'Which part of a wide picture stays in view.', 'images'),
    slider('focalY', 'Vertical crop', 'Which part of a tall picture stays in view.', 'images'),
  ] },
  { id: 'layout', title: 'Size & layout', level: 'simple', fields: [
    slider('imageWidth', 'Width', undefined, 'layout'),
    slider('imageHeight', 'Height', undefined, 'layout'),
    slider('imageRadius', 'Corner radius', undefined, 'layout'),
    slider('largestTile', 'Largest tile', 'The size of the color blocks the picture rests in.', 'layout'),
    slider('smallestTile', 'Smallest tile', 'The size of the last color tiles before the picture turns sharp.', 'layout'),
    slider('focusRadius', 'Focus radius', 'How far from the pointer the blocks start to split.', 'layout'),
    slider('gap', 'Tile gap', 'The space between tiles. Set to 0 for tiles that touch.', 'layout'),
    slider('corners', 'Tile corners', 'How round the tiles are. Set to 0 for square tiles.', 'layout'),
  ] },
  { id: 'colors', title: 'Colors', level: 'simple', fields: [
    { key: 'gapColor', label: 'Gap color', type: 'color' },
  ] },
  { id: 'motion', title: 'Motion', level: 'simple', fields: [
    slider('holdTime', 'Hold time', 'How long the tiles stay split after the pointer has moved on.'),
  ] },
];

export const configurationContract = freeze({
  schemaVersion: 1, templateId: 'quadtree-focus', title: 'Quadtree Focus',
  defaults, normalize, toRuntimeOptions: normalize, groups, editorGroups: groups,
  presets: [],
  actions: [{ id: 'pause', label: 'Pause / Resume' }, { id: 'reset', label: 'Merge all' }],
});
