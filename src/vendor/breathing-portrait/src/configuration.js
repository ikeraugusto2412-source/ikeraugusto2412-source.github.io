const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};

export const portrait = freeze({
  value: 'copper-light-portrait',
  label: 'Copper light',
  alt: 'A freckled woman with copper hair and green eyes looking into the camera.',
  src: new URL('../demo/media/copper-light-portrait.jpg', import.meta.url).href,
});

export const defaults = freeze({
  schemaVersion: 1,
  image: portrait.value,
  imageUrl: '',
  imageAlt: portrait.alt,
  focalX: 50,
  focalY: 45,
  tileWidth: 142,
  tileHeight: 142,
  gap: 5,
  corners: 0,
  seamColor: '#080605',
  mode: 'continuous',
  depth: 80,
  speed: 1.4,
  reach: 2,
});

const ranges = {
  focalX: ['Horizontal crop', 0, 100, 1, '%'],
  focalY: ['Vertical crop', 0, 100, 1, '%'],
  tileWidth: ['Tile width', 80, 240, 1, 'px'],
  tileHeight: ['Tile height', 80, 240, 1, 'px'],
  gap: ['Tile gap', 0, 22, 1, 'px'],
  corners: ['Tile corners', 0, 32, 1, 'px'],
  depth: ['Breathing depth', 0, 100, 1, '%'],
  speed: ['Breathing speed', 0.25, 2, 0.05, '×'],
  reach: ['Pointer reach', 1, 5, 0.1, ' tiles'],
};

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
  input = input && typeof input === 'object' ? input : {};
  const result = { ...defaults };
  for (const [key, [, min, max, step]] of Object.entries(ranges)) {
    const value = input[key] == null || input[key] === '' ? NaN : Number(input[key]);
    const bounded = Math.max(min, Math.min(max, Number.isFinite(value) ? value : defaults[key]));
    result[key] = Number((Math.round(bounded / step) * step).toFixed(2));
  }
  result.imageUrl = safeImage(input.imageUrl);
  result.imageAlt = typeof input.imageAlt === 'string' ? input.imageAlt.slice(0, 300) : result.imageUrl ? '' : portrait.alt;
  result.seamColor = /^#[0-9a-f]{6}$/i.test(input.seamColor) ? input.seamColor.toLowerCase() : defaults.seamColor;
  result.mode = input.mode === 'pointer' ? 'pointer' : 'continuous';
  return result;
}

function range(key, editorCategory) {
  const [label, min, max, step, unit] = ranges[key];
  return { key, label, type: 'range', min, max, step, unit, editorCategory };
}

const groups = [
  {
    id: 'images', title: 'Images', level: 'simple',
    fields: [
      { key: 'image', label: 'Portrait', type: 'image', imageUrlKey: 'imageUrl', altKey: 'imageAlt', focalXKey: 'focalX', focalYKey: 'focalY', options: [portrait] },
      range('focalX', 'images'), range('focalY', 'images'),
    ],
  },
  {
    id: 'layout', title: 'Size & layout', level: 'simple',
    fields: ['tileWidth', 'tileHeight', 'gap', 'corners'].map(key => range(key, 'layout')),
  },
  { id: 'colors', title: 'Colors', level: 'simple', fields: [{ key: 'seamColor', label: 'Seam colour', type: 'color' }] },
  {
    id: 'motion', title: 'Motion', level: 'simple',
    fields: [
      { key: 'mode', label: 'Movement', type: 'segmented', options: [
        { value: 'continuous', label: 'Continuous' }, { value: 'pointer', label: 'Follow pointer' },
      ] },
      range('depth'), range('speed'),
      { ...range('reach'), visibleWhen: { key: 'mode', equals: 'pointer' } },
    ],
  },
];

export const configurationContract = freeze({
  schemaVersion: 1, templateId: 'breathing-portrait', title: 'Breathing Portrait',
  defaults, normalize, toRuntimeOptions: normalize, groups, editorGroups: groups, presets: [],
  actions: [{ id: 'pause', label: 'Pause / play' }],
});
