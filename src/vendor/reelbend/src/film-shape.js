// Reelbend film geometry: where every point of the film sits in space.
// Lengths are host pixels. x runs along the film from the middle of the host,
// y is up and z comes towards the viewer. The renderer, pointer picking and the
// picture viewer all read the film through this one module.

// Share of the film height taken by the picture window.
export const WINDOW = 0.74;
// Share of one frame's length left as the black gap between pictures.
export const GAP = 0.05;

const TAU = Math.PI * 2;

export function metrics(options, width, height) {
  const referencePitch = options.frameWidth / (1 - GAP);
  const referenceFilm = options.frameHeight / WINDOW;
  const scale = Math.max(0.05, Math.min(height / 720, width / (referencePitch * 1.3), (height * 0.82) / referenceFilm));
  return {
    scale,
    pitch: referencePitch * scale,
    filmHeight: referenceFilm * scale,
    corner: Math.min(options.corners, options.frameWidth / 2, options.frameHeight / 2) / referenceFilm,
    camera: Math.max(width, height) * 1.4,
  };
}

// The centre line of the resting or bending film at x, with its twist angle.
function line(shape, x, out) {
  if (shape.flat) {
    out[0] = x;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    return out;
  }
  const wavelength = Math.max(900, shape.width * 1.6);
  const angle = (TAU * (x + shape.width * 0.05)) / wavelength + shape.phase;
  const energy = shape.energy;
  const amplitude = shape.height * shape.wave * (0.11 + 0.17 * energy);
  const ripple = shape.height * shape.wave * 0.075 * energy;
  out[0] = x;
  out[1] = amplitude * Math.cos(angle) + ripple * Math.sin(angle * 2.3 + shape.ripple);
  out[2] = x * (0.25 + shape.wave * 0.5) + amplitude * 1.3 * Math.sin(angle);
  out[3] = -0.05 + (0.2 + 1.1 * energy) * shape.wave * Math.sin(angle) + 0.5 * energy * shape.wave * Math.cos(angle * 2.3 + shape.ripple);
  return out;
}

const a = new Float64Array(4);
const b = new Float64Array(4);

// Centre, tangent, across-film direction and facing normal of the film at x.
export function section(shape, x, out = {}) {
  line(shape, x, a);
  line(shape, x + 1, b);
  let tx = b[0] - a[0];
  let ty = b[1] - a[1];
  let tz = b[2] - a[2];
  const length = Math.hypot(tx, ty, tz) || 1;
  tx /= length;
  ty /= length;
  tz /= length;
  const bx = 0;
  const by = Math.cos(a[3]);
  const bz = Math.sin(a[3]);
  let nx = ty * bz - tz * by;
  let ny = tz * bx - tx * bz;
  let nz = tx * by - ty * bx;
  const normal = Math.hypot(nx, ny, nz) || 1;
  nx /= normal;
  ny /= normal;
  nz /= normal;
  out.c = [a[0], a[1], a[2]];
  out.t = [tx, ty, tz];
  out.b = [bx, by, bz];
  out.n = [nx, ny, nz];
  return out;
}

// The roll still to be laid: it rides on the film at `front` and shrinks as it empties.
export function coil(front, end, scale) {
  const gap = 9 * scale;
  const core = 16 * scale;
  const length = Math.max(0, end - front);
  return { front, end, gap, core, length, radius: Math.sqrt(core * core + (gap * length) / Math.PI) };
}

const scratch = {};

// Position of the film point at x along the film and v across it (-0.5 bottom, 0.5 top).
function filmPoint(shape, x, v, out) {
  const roll = shape.coil;
  if (roll && x > roll.front) {
    const s = section(shape, roll.front, scratch);
    const along = Math.min(x - roll.front, roll.length);
    const inside = Math.max(roll.core * roll.core, roll.radius * roll.radius - (roll.gap * along) / Math.PI);
    const theta = (TAU / roll.gap) * (roll.radius - Math.sqrt(inside));
    const radius = roll.radius - (roll.gap * theta) / TAU;
    const sin = Math.sin(theta) * radius;
    const cos = roll.radius - Math.cos(theta) * radius;
    const across = v * shape.filmHeight;
    out[0] = s.c[0] + s.t[0] * sin + s.n[0] * cos + s.b[0] * across;
    out[1] = s.c[1] + s.t[1] * sin + s.n[1] * cos + s.b[1] * across;
    out[2] = s.c[2] + s.t[2] * sin + s.n[2] * cos + s.b[2] * across;
    return out;
  }
  line(shape, x, a);
  const across = v * shape.filmHeight;
  out[0] = a[0];
  out[1] = a[1] + Math.cos(a[3]) * across;
  out[2] = a[2] + Math.sin(a[3]) * across;
  if (shape.lift > 0.001) {
    const distance = Math.abs(x - shape.liftAt) / shape.pitch;
    if (distance < 0.8) {
      const bump = Math.cos((distance / 0.8) * Math.PI * 0.5);
      out[2] += shape.lift * shape.filmHeight * 0.1 * bump * bump;
    }
  }
  return out;
}

// Rotate the whole continuous strip around its middle, including the geometry used for picking.
export function updateViewOrigin(shape) {
  if (shape.view) filmPoint(shape, 0, 0, shape.view.origin);
}

export function point(shape, x, v, out) {
  filmPoint(shape, x, v, out);
  const view = shape.view;
  if (!view) return out;
  const dx = out[0] - view.origin[0], dy = out[1] - view.origin[1], dz = out[2] - view.origin[2];
  const z = dz * view.cosYaw - dx * view.sinYaw;
  out[0] = dx * view.cosYaw + dz * view.sinYaw;
  out[1] = dy * view.cosPitch - z * view.sinPitch;
  out[2] = dy * view.sinPitch + z * view.cosPitch;
  return out;
}

// Host pixel position of a point in space, measured from the host's top left.
export function project(shape, position, out = [0, 0]) {
  const depth = (shape.view?.zoom ?? 1) * shape.camera / Math.max(1, shape.camera - position[2]);
  out[0] = shape.width / 2 + (shape.offsetX ?? 0) + position[0] * depth;
  out[1] = shape.height / 2 + (shape.offsetY ?? 0) - position[1] * depth;
  return out;
}

const corner = [0, 0, 0];

// Outline of one frame's picture window in host pixels, as a closed polygon.
export function windowOutline(shape, centreX, steps = 6) {
  const half = (shape.pitch * (1 - GAP)) / 2;
  const outline = [];
  for (let i = 0; i <= steps; i += 1) {
    outline.push(project(shape, point(shape, centreX - half + (2 * half * i) / steps, WINDOW / 2, corner), [0, 0]));
  }
  for (let i = steps; i >= 0; i -= 1) {
    outline.push(project(shape, point(shape, centreX - half + (2 * half * i) / steps, -WINDOW / 2, corner), [0, 0]));
  }
  return outline;
}

export function inside(outline, x, y) {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export function bounds(outline) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const [x, y] of outline) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { left, top, width: right - left, height: bottom - top };
}
