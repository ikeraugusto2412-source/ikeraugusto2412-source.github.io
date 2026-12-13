import { carouselInputDefaults, carouselInputGroup, normalizeCarouselInput, restoreCarouselInput } from './carousel-input.js';
import { normalizePlacement, placementDefaults, withPlacementControls } from './placement.js';
// Reelbend configuration: defaults, normalization and editor descriptors.
// One portable contract serves the live preview, saved settings and every delivery.

function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// The pictures a slot can show before the customer supplies their own.
export const media = freeze([
  { id: "frequency-artist-kira", label: "Braids on pink", alt: "Braided woman looking back over a shoulder against pink.", src: new URL("../demo/media/frequency-artist-kira.jpg", import.meta.url).href },
  { id: "frequency-artist-phase", label: "Shaved head, looking down", alt: "Man with a shaved head looking down and away under blue and pink light.", src: new URL("../demo/media/frequency-artist-phase.jpg", import.meta.url).href },
  { id: "frequency-artist-mira", label: "Halo of curls", alt: "Woman with a halo of dark curls against magenta.", src: new URL("../demo/media/frequency-artist-mira.jpg", import.meta.url).href },
  { id: "frequency-artist-synk", label: "Curls, looking up", alt: "Curly-haired man looking upward off camera.", src: new URL("../demo/media/frequency-artist-synk.jpg", import.meta.url).href },
  { id: "frequency-artist-vesper", label: "Red pixie cut", alt: "Woman with a short red pixie cut, slightly smiling while looking off camera.", src: new URL("../demo/media/frequency-artist-vesper.jpg", import.meta.url).href },
  { id: "frequency-artist-axis", label: "Tied dreadlocks", alt: "Man with long tied dreadlocks, head tipped down, looking at the floor.", src: new URL("../demo/media/frequency-artist-axis.jpg", import.meta.url).href },
  { id: "frequency-artist-neve", label: "Silver bob", alt: "Woman with a silver bob looking sideways over her shoulder.", src: new URL("../demo/media/frequency-artist-neve.jpg", import.meta.url).href },
  { id: "frequency-artist-volt", label: "Auburn curls", alt: "Man with auburn curls and freckles looking far to one side.", src: new URL("../demo/media/frequency-artist-volt.jpg", import.meta.url).href },
  { id: "frequency-artist-aura", label: "Platinum bob", alt: "Platinum-bobbed woman looking upward.", src: new URL("../demo/media/frequency-artist-aura.jpg", import.meta.url).href },
  { id: "frequency-artist-noir", label: "Profile, hair tied back", alt: "Man with long wavy black hair tied back, in profile.", src: new URL("../demo/media/frequency-artist-noir.jpg", import.meta.url).href },
  { id: "frequency-artist-sable", label: "Short curls, silver chain", alt: "Person with short dark curls and a silver chain looking over a shoulder.", src: new URL("../demo/media/frequency-artist-sable.jpg", import.meta.url).href },
  { id: "frequency-artist-dune", label: "Braided bun", alt: "Woman with a high braided bun and silver earrings, head slightly tilted.", src: new URL("../demo/media/frequency-artist-dune.jpg", import.meta.url).href },
]);

const SLOTS = media.length;

// The canonical image value, the same in every image contract: a JPEG, PNG or
// WebP data URL, a project path kept as written, or an http(s) URL without
// credentials. Anything else normalizes to "", which shows the slot's default image.
export function safeImage(value) {
  if (typeof value !== "string" || value.length > 2_000_000) return "";
  if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  if (value.length > 2048 || /[\s<>\\\u0000-\u001f\u007f]/.test(value) || value.startsWith("//")) return "";
  if (/^(?:\.\.?\/|\/)/.test(value)) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password && url.href.length <= 2048 ? url.href : "";
  } catch {
    return "";
  }
}

// [key, label, min, max, step, unit, default]
export const ranges = freeze([
  ["imageCount", "Number of images", 3, SLOTS, 1, "", 8],
  ["frameWidth", "Image width", 240, 720, 1, "px", 480],
  ["frameHeight", "Image height", 160, 480, 1, "px", 320],
  ["corners", "Corners", 0, 40, 1, "px", 4],
  ["wave", "Resting wave", 0, 100, 1, "%", 50],
  ["scrollBend", "Bend while scrolling", 0, 100, 1, "%", 60],
  ["unroll", "Unroll time", 0, 5, 0.1, "s", 1.8],
]);

export const defaults = freeze({
  ...Object.fromEntries(ranges.map(([key, , , , , , value]) => [key, value])),
  filmColor: "#1e1e1e",
  edgePrint: "SAFETY FILM 400",
  ...carouselInputDefaults,
  mediaIds: media.map(item => item.id),
  imageUrls: media.map(() => ""),
  imageAlt: media.map(item => item.alt),
  focalX: media.map(() => 50),
  focalY: media.map(() => 25),
  ariaLabel: "Film strip gallery",
  ...placementDefaults,
});

function clampNumber(value, fallback, min, max, step) {
  const parsed = typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : NaN;
  const finite = Number.isFinite(parsed) ? parsed : fallback;
  const clamped = Math.min(max, Math.max(min, finite));
  return Number((Math.round(clamped / step) * step).toFixed(3));
}

export function normalize(input = {}) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const result = {};
  for (const [key, , min, max, step, , fallback] of ranges) {
    result[key] = clampNumber(source[key], fallback, min, max, step);
  }
  // Corners never exceed half of the shorter picture edge.
  result.corners = Math.min(result.corners, Math.floor(Math.min(result.frameWidth, result.frameHeight) / 2));
  result.filmColor = typeof source.filmColor === "string" && /^#[0-9a-f]{6}$/i.test(source.filmColor) ? source.filmColor.toLowerCase() : defaults.filmColor;
  result.edgePrint = typeof source.edgePrint === "string" ? source.edgePrint.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 28) : defaults.edgePrint;
  Object.assign(result, normalizeCarouselInput(source));
  result.mediaIds = media.map((item, index) => (media.some(option => option.id === source.mediaIds?.[index]) ? source.mediaIds[index] : item.id));
  result.imageUrls = media.map((_, index) => safeImage(source.imageUrls?.[index]));
  result.imageAlt = media.map((_, index) => (typeof source.imageAlt?.[index] === "string" ? source.imageAlt[index].slice(0, 300) : media.find(option => option.id === result.mediaIds[index]).alt));
  result.focalX = media.map((_, index) => clampNumber(source.focalX?.[index], defaults.focalX[index], 0, 100, 1));
  result.focalY = media.map((_, index) => clampNumber(source.focalY?.[index], defaults.focalY[index], 0, 100, 1));
  result.ariaLabel = typeof source.ariaLabel === "string" && source.ariaLabel.trim() ? source.ariaLabel.slice(0, 240) : defaults.ariaLabel;
  return { ...result, ...normalizePlacement(input) };
}

// The pictures on the film, in order, for a normalized configuration.
export function selectedMedia(options) {
  return options.mediaIds.slice(0, options.imageCount).map((id, index) => ({
    src: options.imageUrls[index] || media.find(item => item.id === id).src,
    alt: options.imageAlt[index],
    focalX: options.focalX[index],
    focalY: options.focalY[index],
  }));
}

const fields = Object.fromEntries(ranges.map(([key, label, min, max, step, unit]) => [
  key,
  { key, label, type: "range", min, max, step, unit, numberInput: true },
]));

const layout = field => ({ ...field, editorCategory: "layout" });

const imageFields = media.flatMap((_, index) => {
  const visibleWhen = { key: "imageCount", operator: ">=", value: index + 1 };
  return [
    {
      key: `mediaIds.${index}`,
      label: `Image ${index + 1}`,
      type: "image",
      // crossOrigin: the runtime uploads this image to WebGL, so an image on another
      // domain must be served with an Access-Control-Allow-Origin header.
      crossOrigin: "anonymous",
      imageUrlKey: `imageUrls.${index}`,
      altKey: `imageAlt.${index}`,
      focalXKey: `focalX.${index}`,
      focalYKey: `focalY.${index}`,
      visibleWhen,
      options: media.map(item => ({ value: item.id, label: item.label, src: item.src, alt: item.alt })),
    },
    { key: `focalX.${index}`, label: `Image ${index + 1} crop X`, type: "range", min: 0, max: 100, step: 1, unit: "%", visibleWhen },
    { key: `focalY.${index}`, label: `Image ${index + 1} crop Y`, type: "range", min: 0, max: 100, step: 1, unit: "%", visibleWhen },
  ];
});

export const configurationContract = freeze(withPlacementControls({
  schemaVersion: 1,
  templateId: "reelbend",
  title: "Reelbend",
  defaults,
  normalize,
  toRuntimeOptions: normalize,
  restoreInputSettings: restoreCarouselInput,
  presets: [],
  actions: [{ id: "replay", label: "Replay unroll" }],
  presetPreservedFields: ["imageCount", ...media.flatMap((_, index) => ["mediaIds", "imageUrls", "imageAlt", "focalX", "focalY"].map(key => `${key}.${index}`))],
  groups: [
    carouselInputGroup,
    {
      id: "images",
      title: "Images",
      level: "simple",
      fields: [{ key: "imageCount", label: "Number of images", type: "range", min: 3, max: SLOTS, step: 1, editorCategory: "images" }, ...imageFields],
    },
    {
      id: "film",
      title: "Film",
      level: "simple",
      fields: [
        layout(fields.frameWidth),
        layout(fields.frameHeight),
        layout(fields.corners),
        { key: "filmColor", label: "Film color", type: "color" },
        { key: "edgePrint", label: "Edge print", type: "text", maxLength: 28, hint: "The lettering printed along the top edge of the film. Leave empty for none." },
      ],
    },
    {
      id: "motion",
      title: "Motion",
      level: "simple",
      fields: [
        { ...fields.wave, hint: "How much the film curves when nothing is moving. 0 keeps it straight." },
        { ...fields.scrollBend, hint: "How much more the film bends, ripples and twists the faster it moves. 0 keeps the resting shape." },
        { ...fields.unroll, hint: "How long the roll takes to unroll across the view when it first appears. 0 shows the film already laid out." },
      ],
    },
  ],
}, 'film'));
