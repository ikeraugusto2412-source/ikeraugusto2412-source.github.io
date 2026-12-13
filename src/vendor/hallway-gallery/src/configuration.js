import { carouselInputDefaults, normalizeCarouselInput, withCarouselInput } from './carousel-input.js';
// Hallway Gallery configuration: defaults, normalization and editor descriptors.
// One portable contract serves the live preview, saved settings and every delivery.

function freeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

// The artworks hung before the customer supplies their own: a series of
// screen prints in portrait, square and landscape proportions.
export const media = freeze([
  { id: "print-ribbon-flow", label: "Ribbon flow", alt: "A black and white striped ribbon curves down a red print beside a cyan dot.", src: new URL("../demo/media/print-ribbon-flow.webp", import.meta.url).href },
  { id: "crate-split-sun", label: "Split sun", alt: "A striped blue sun sits on the line between a red sky and black ground.", src: new URL("../demo/media/crate-split-sun.webp", import.meta.url).href },
  { id: "print-line-fan", label: "Line fan", alt: "Fine black lines fan over a red semicircle and a pink disc on cyan.", src: new URL("../demo/media/print-line-fan.webp", import.meta.url).href },
  { id: "crate-arc-stack", label: "Arc stack", alt: "Stacked black arcs on off-white paper with a red block and a blue disc.", src: new URL("../demo/media/crate-arc-stack.webp", import.meta.url).href },
  { id: "print-checker-lens", label: "Checker lens", alt: "A pink starburst and a red crescent around a distorted checkerboard sphere.", src: new URL("../demo/media/print-checker-lens.webp", import.meta.url).href },
  { id: "crate-blue-bars", label: "Blue bars", alt: "Black bars of different heights rise on ultramarine under a red quarter circle.", src: new URL("../demo/media/crate-blue-bars.webp", import.meta.url).href },
  { id: "print-contour-pair", label: "Contour pair", alt: "Cyan and pink looping contours meet across a white diagonal on black.", src: new URL("../demo/media/print-contour-pair.webp", import.meta.url).href },
  { id: "crate-red-orbit", label: "Red orbit", alt: "A large red disc crossed by blue rings and a small white dot on black.", src: new URL("../demo/media/crate-red-orbit.webp", import.meta.url).href },
  { id: "print-folded-shards", label: "Folded shards", alt: "Sharp red and white shards radiate across pink around a thin cyan circle.", src: new URL("../demo/media/print-folded-shards.webp", import.meta.url).href },
  { id: "crate-offset-target", label: "Offset target", alt: "Black and white target rings on red with a blue corner triangle.", src: new URL("../demo/media/crate-offset-target.webp", import.meta.url).href },
  { id: "print-stepped-rhythm", label: "Stepped rhythm", alt: "Broad black and white steps cross a red circle on pink with a cyan accent.", src: new URL("../demo/media/print-stepped-rhythm.webp", import.meta.url).href },
  { id: "crate-halftone-knot", label: "Halftone knot", alt: "A looping knot of red halftone dots on black with a blue square.", src: new URL("../demo/media/crate-halftone-knot.webp", import.meta.url).href },
  { id: "print-halftone-cut", label: "Halftone cut", alt: "A red capsule crosses a black halftone circle and a cyan square on white.", src: new URL("../demo/media/print-halftone-cut.webp", import.meta.url).href },
  { id: "crate-paper-fan-cut", label: "Paper fan", alt: "A pleated paper fan in deep blue duotone crossed by a red diagonal.", src: new URL("../demo/media/crate-paper-fan-cut.webp", import.meta.url).href },
  { id: "print-radial-pulse", label: "Radial pulse", alt: "A cyan, black and white pinwheel inside a scalloped pink outline on red.", src: new URL("../demo/media/print-radial-pulse.webp", import.meta.url).href },
  { id: "crate-chrome-band", label: "Chrome band", alt: "A black and white chrome sphere in a circle on red above a dark band.", src: new URL("../demo/media/crate-chrome-band.webp", import.meta.url).href },
]);

export const SLOTS = media.length;

// How each artwork is presented, on the wall and among the finishes a buyer can choose.
export const displays = freeze([
  { value: "canvas", label: "Canvas" },
  { value: "white-canvas", label: "White canvas" },
  { value: "framed", label: "Framed" },
  { value: "float", label: "Float frame" },
]);
const DISPLAY_VALUES = displays.map(item => item.value);

export const fits = freeze([
  { value: "natural", label: "Own proportions" },
  { value: "fill", label: "Fill the size" },
]);

export const walls = freeze([
  { value: "both", label: "Both walls" },
  { value: "outer", label: "Outer wall" },
]);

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
const RANGES = [
  ["artworkCount", "Number of artworks", 4, SLOTS, 1, "", 12],
  ["artWidth", "Artwork width", 40, 200, 1, "cm", 90],
  ["artHeight", "Artwork height", 40, 200, 1, "cm", 110],
  ["cornerRadius", "Artwork corners", 0, 20, 0.5, "cm", 0],
  ["spacing", "Space between artworks", 40, 400, 5, "cm", 150],
  ["hangHeight", "Hanging height", 110, 220, 1, "cm", 155],
  ["bend", "Hallway bend", 0, 100, 1, "%", 55],
  ["hallWidth", "Hallway width", 300, 800, 10, "cm", 460],
  ["frameWidth", "Frame width", 1, 10, 0.5, "cm", 3.5],
  ["matWidth", "White border", 0, 20, 0.5, "cm", 7],
  ["depth", "Canvas depth", 1.5, 8, 0.5, "cm", 4],
  ["lighting", "Gallery lights", 0, 100, 1, "%", 70],
  ["warmth", "Light warmth", 0, 100, 1, "%", 35],
  ["walkSpeed", "Walking speed", 0.25, 3, 0.05, "×", 1],
  ["autoWalk", "Stroll when idle", 0, 100, 1, "%", 50],
  ["lookAround", "Look around with the pointer", 0, 100, 1, "%", 40],
];
export const ranges = freeze(Object.fromEntries(RANGES.map(([key, label, min, max, step, unit, initial]) => [key, { key, label, min, max, step, unit, initial }])));

const COLORS = {
  wallColor: "#f3f1ec",
  floorColor: "#d8d4cc",
  frameColor: "#22201d",
  matColor: "#fbfaf6",
  panelColor: "#ffffff",
  panelInk: "#1a1917",
  buttonColor: "#1a1917",
};

const OFFERS = { offerCanvas: "canvas", offerWhiteCanvas: "white-canvas", offerFramed: "framed", offerFloat: "float" };

export const defaults = freeze({
  ...Object.fromEntries(RANGES.map(([key, , , , , , initial]) => [key, initial])),
  ...COLORS,
  display: "framed",
  imageFit: "natural",
  walls: "both",
  wallLabels: true,
  offerCanvas: true,
  offerWhiteCanvas: true,
  offerFramed: true,
  offerFloat: true,
  ...carouselInputDefaults,
  mediaIds: media.map(item => item.id),
  imageUrls: media.map(() => ""),
  imageAlt: media.map(item => item.alt),
  focalX: media.map(() => 50),
  focalY: media.map(() => 50),
});

const hex = (value, fallback) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
const pick = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;
const flag = (value, fallback) => typeof value === "boolean" ? value : fallback;

function number(value, field) {
  const parsed = value === null || value === "" ? NaN : Number(value);
  const bounded = Number.isFinite(parsed) ? Math.min(field.max, Math.max(field.min, parsed)) : field.initial;
  return Number((Math.round(bounded / field.step) * field.step).toFixed(2));
}

export function normalize(value = {}) {
  const input = value && typeof value === "object" ? value : {};
  const selected = media.map((fallback, index) => media.find(item => item.id === input.mediaIds?.[index]) || fallback);
  const result = { ...normalizeCarouselInput(value) };
  for (const field of Object.values(ranges)) result[field.key] = number(input[field.key], field);
  for (const [key, fallback] of Object.entries(COLORS)) result[key] = hex(input[key], fallback);
  result.display = pick(input.display, DISPLAY_VALUES, defaults.display);
  result.imageFit = pick(input.imageFit, fits.map(item => item.value), defaults.imageFit);
  result.walls = pick(input.walls, walls.map(item => item.value), defaults.walls);
  result.wallLabels = flag(input.wallLabels, defaults.wallLabels);
  for (const key of Object.keys(OFFERS)) result[key] = flag(input[key], defaults[key]);
  result.mediaIds = selected.map(item => item.id);
  result.imageUrls = media.map((_, index) => safeImage(input.imageUrls?.[index]));
  result.imageAlt = selected.map((item, index) => (typeof input.imageAlt?.[index] === "string" ? input.imageAlt[index] : item.alt).slice(0, 300));
  result.focalX = media.map((_, index) => number(input.focalX?.[index], { min: 0, max: 100, step: 1, initial: 50 }));
  result.focalY = media.map((_, index) => number(input.focalY?.[index], { min: 0, max: 100, step: 1, initial: 50 }));
  return result;
}

// The image shown in each slot: an uploaded or linked image, else the chosen library image.
export function artworkImages(options) {
  const settings = normalize(options);
  return Array.from({ length: settings.artworkCount }, (_, index) => ({
    src: settings.imageUrls[index] || media.find(item => item.id === settings.mediaIds[index])?.src || media[index].src,
    alt: settings.imageAlt[index],
    focalX: settings.focalX[index],
    focalY: settings.focalY[index],
  }));
}

// The finishes a buyer can choose, in a fixed order. The finish shown on the
// wall is always offered, so the panel opens on what the visitor just saw.
export function offeredFinishes(options) {
  const settings = normalize(options);
  return DISPLAY_VALUES.filter(value => value === settings.display ||
    settings[Object.keys(OFFERS).find(key => OFFERS[key] === value)]);
}

// ---- The shop: developer options outside the visual editor -----------------

const SHOP_LABELS = {
  finish: "Finish",
  add: "Add to cart",
  added: "Added to cart",
  close: "Close",
  previous: "Previous artwork",
  next: "Next artwork",
  view: "View",
  gallery: "Artworks in this hallway",
  finishes: { canvas: "Canvas", "white-canvas": "White canvas", framed: "Framed", float: "Float frame" },
};

export const defaultShop = freeze({ currency: "USD", locale: "", labels: SHOP_LABELS });

const text = (value, fallback) => typeof value === "string" && value.trim() ? value.trim().slice(0, 120) : fallback;

export function normalizeShop(value = {}) {
  const input = value && typeof value === "object" ? value : {};
  let currency = defaultShop.currency;
  if (typeof input.currency === "string" && /^[A-Za-z]{3}$/.test(input.currency)) currency = input.currency.toUpperCase();
  let locale = "";
  if (typeof input.locale === "string" && input.locale) {
    try {
      locale = Intl.NumberFormat.supportedLocalesOf([input.locale])[0] || "";
    } catch {
      locale = "";
    }
  }
  const labels = { ...SHOP_LABELS };
  for (const key of Object.keys(SHOP_LABELS)) {
    if (key !== "finishes") labels[key] = text(input.labels?.[key], SHOP_LABELS[key]);
  }
  labels.finishes = Object.fromEntries(DISPLAY_VALUES.map(key => [key, text(input.labels?.finishes?.[key], SHOP_LABELS.finishes[key])]));
  return { currency, locale, labels };
}

// ---- Editor contract ---------------------------------------------------------

const IMAGE_GUIDE = "Each artwork keeps its own proportions on the wall, fitted inside the artwork width and height. Use JPEG, PNG or WebP, at least 1600 px on the long side. Choose Fill the size to crop every artwork to the same rectangle; the crop sliders then set what stays in view.";

const range = (key, extra = {}) => {
  const { initial, ...field } = ranges[key];
  return { ...field, type: "range", ...extra };
};
const layout = (key, extra = {}) => range(key, { editorCategory: "layout", ...extra });
const paint = (key, label, hint) => ({ key, label, type: "color", editorCategory: "colors", ...(hint ? { hint } : {}) });

const imageOptions = media.map(item => ({ value: item.id, label: item.label, src: item.src, alt: item.alt }));
const imageFields = media.flatMap((_, index) => {
  const shown = { key: "artworkCount", operator: ">=", value: index + 1 };
  return [
    {
      key: `mediaIds.${index}`, label: `Artwork ${index + 1}`, type: "image",
      imageUrlKey: `imageUrls.${index}`, altKey: `imageAlt.${index}`, focalXKey: `focalX.${index}`, focalYKey: `focalY.${index}`,
      crossOrigin: "anonymous", options: imageOptions, editorCategory: "images", visibleWhen: shown,
    },
    { key: `focalX.${index}`, label: `Artwork ${index + 1} horizontal crop`, type: "range", min: 0, max: 100, step: 1, unit: "%", editorCategory: "images", visibleWhen: [shown, { key: "imageFit", operator: "==", value: "fill" }] },
    { key: `focalY.${index}`, label: `Artwork ${index + 1} vertical crop`, type: "range", min: 0, max: 100, step: 1, unit: "%", editorCategory: "images", visibleWhen: [shown, { key: "imageFit", operator: "==", value: "fill" }] },
  ];
});

export const configurationContract = freeze(withCarouselInput({
  schemaVersion: 1,
  templateId: "hallway-gallery",
  title: "Hallway Gallery",
  defaults,
  normalize,
  toRuntimeOptions: normalize,
  presets: [],
  actions: [],
  groups: [
    {
      id: "images",
      title: "Images",
      description: IMAGE_GUIDE,
      level: "simple",
      fields: [
        range("artworkCount", { editorCategory: "images", hint: "How many artworks hang in the hallway. The hallway is a loop, so walking on brings you back to the first." }),
        { key: "imageFit", label: "Artwork shape", type: "segmented", options: fits, editorCategory: "images", hint: "Own proportions hangs every image uncropped. Fill the size crops them all to the artwork width and height." },
        ...imageFields,
      ],
    },
    {
      id: "layout",
      title: "Size & layout",
      level: "simple",
      fields: [
        layout("artWidth", { numberInput: true, hint: "The widest an artwork can be, frame included." }),
        layout("artHeight", { numberInput: true, hint: "The tallest an artwork can be, frame included." }),
        layout("cornerRadius", { hint: "Rounds the corners of the canvas or frame. 0 keeps them square." }),
        layout("spacing", { hint: "The wall space between neighbouring artworks on the same wall." }),
        layout("hangHeight", { hint: "How high the middle of each artwork hangs above the floor." }),
        { key: "walls", label: "Hang artworks on", type: "segmented", options: walls, editorCategory: "layout", hint: "Both walls alternates the artworks left and right. Outer wall keeps them all on the wall the hallway bends away from." },
        layout("bend", { hint: "0 is a long, gentle curve; 100 bends the hallway tightly to the left." }),
        layout("hallWidth"),
      ],
    },
    {
      id: "colors",
      title: "Colors",
      level: "simple",
      fields: [
        paint("wallColor", "Walls"),
        paint("floorColor", "Floor"),
        paint("frameColor", "Frame", "The frame of framed and float-framed artworks."),
        paint("matColor", "White border", "The border around the image on a white canvas, and the mat inside a frame."),
        paint("panelColor", "Panel", "The surface of the panel that opens beside a chosen artwork."),
        paint("panelInk", "Panel text"),
        paint("buttonColor", "Add to cart button"),
      ],
    },
    {
      id: "artworks",
      title: "Artworks",
      level: "simple",
      fields: [
        { key: "display", label: "Hang as", type: "segmented", options: displays, hint: "Canvas wraps the image around a stretcher. White canvas leaves a white border. Framed puts it behind glass with a mat. Float frame sets the canvas inside a frame with a shadow gap." },
        { ...range("frameWidth"), visibleWhen: [{ key: "display", operator: "!=", value: "canvas" }, { key: "display", operator: "!=", value: "white-canvas" }] },
        { ...range("matWidth", { hint: "The white border of a white canvas, or the mat inside a frame. 0 removes it." }), visibleWhen: [{ key: "display", operator: "!=", value: "canvas" }, { key: "display", operator: "!=", value: "float" }] },
        { ...range("depth", { hint: "How far a canvas stands off the wall." }), visibleWhen: [{ key: "display", operator: "!=", value: "framed" }] },
        { key: "wallLabels", label: "Wall labels", type: "toggle", hint: "A small label under each artwork with its title and the line below it from your page." },
        range("lighting", { hint: "The arched pools of light around each artwork. 0 lights the hallway evenly." }),
        range("warmth", { hint: "0 is cool daylight, 100 warm tungsten." }),
      ],
    },
    {
      id: "shop",
      title: "Buying",
      level: "simple",
      fields: [
        { key: "offerCanvas", label: "Offer canvas", type: "toggle", hint: "Finishes a buyer can choose in the panel. The finish on the wall is always offered." },
        { key: "offerWhiteCanvas", label: "Offer white canvas", type: "toggle" },
        { key: "offerFramed", label: "Offer framed", type: "toggle" },
        { key: "offerFloat", label: "Offer float frame", type: "toggle" },
      ],
    },
    {
      id: "motion",
      title: "Motion",
      level: "simple",
      fields: [
        range("walkSpeed", { hint: "How far each scroll or drag walks you along the hallway." }),
        range("autoWalk", { hint: "Walks slowly on by itself while nobody is scrolling. 0 stays put." }),
        range("lookAround", { hint: "How far the view turns toward the pointer." }),
      ],
    },
  ],
}));
