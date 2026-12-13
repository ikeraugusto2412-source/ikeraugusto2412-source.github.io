const layout = [
  { key: 'tileSize', label: 'Tile size', min: 18, max: 76, step: 1, unit: 'px' },
];
const motion = [
  { key: 'travel', label: 'Upward travel', min: 10, max: 45, step: 1, unit: '%' },
  { key: 'stagger', label: 'Flip stagger', min: 0, max: 85, step: 1, unit: '%' },
  { key: 'gloss', label: 'Surface gloss', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'shade', label: 'Fold shading', min: 0, max: 100, step: 1, unit: '%' },
];

export const defaults = Object.freeze({ tileSize: 32, travel: 24, stagger: 72, gloss: 72, shade: 78, jointColor: '#202129' });

export function normalize(input = {}) {
  const result = { ...defaults };
  for (const { key, min, max } of [...layout, ...motion]) {
    const raw = input?.[key];
    const value = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
    if (Number.isFinite(value)) result[key] = Math.max(min, Math.min(max, Math.round(value)));
  }
  if (typeof input?.jointColor === 'string' && /^#[0-9a-f]{6}$/i.test(input.jointColor)) result.jointColor = input.jointColor.toLowerCase();
  return result;
}

const ranges = fields => fields.map(field => ({ ...field, type: 'range', numberInput: true }));
export const configurationContract = Object.freeze({
  schemaVersion: 1, templateId: 'tile-rise', title: 'Tile Rise',
  defaults, normalize, toRuntimeOptions: normalize, presets: [], actions: [],
  groups: [
    { id: 'layout', title: 'Tile grid', level: 'simple', fields: ranges(layout) },
    { id: 'motion', title: 'Flip motion', level: 'simple', fields: ranges(motion) },
    { id: 'colors', title: 'Colors', level: 'simple', fields: [
      { key: 'jointColor', label: 'Between tiles', type: 'color', editorCategory: 'colors' },
    ] },
  ],
});
