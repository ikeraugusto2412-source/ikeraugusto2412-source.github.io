// Reelbend renderers. WebGL 2 draws the film as one bending surface: every frame
// is a strip of triangles shaped by film-shape.js, and the fragment shader paints
// the film base, sprocket holes, edge print and the picture. Without WebGL 2 a
// Canvas 2D renderer draws the same film flat.

import { GAP, WINDOW, point, project } from "./film-shape.js";

// Triangles along one frame and across the film.
const SEGMENTS = 48;
const ROWS = 4;
const FLOATS = 8;
const FRAME_VERTICES = (SEGMENTS + 1) * (ROWS + 1);

// Film layout in film-height units, shared by both renderers.
const HOLES = 8;
const HOLE_CENTRE = 0.088;
const HOLE_HALF_HEIGHT = 0.029;
const HOLE_HALF_WIDTH = 0.29;
const HOLE_RADIUS = 0.012;
const PRINT_FROM = 0.006;
const PRINT_HEIGHT = 0.046;

const VERTEX = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
uniform vec2 uView, uPlacement;
uniform float uCamera;
out vec2 vUv;
out vec3 vNormal;
void main() {
  vUv = aUv;
  vNormal = aNormal;
  float w = uCamera - aPosition.z;
  gl_Position = vec4(aPosition.x * uCamera / (uView.x * 0.5), aPosition.y * uCamera / (uView.y * 0.5), -aPosition.z / uCamera * w, w);
  gl_Position.xy += uPlacement * w;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vNormal;
uniform sampler2D uPhoto;
uniform sampler2D uTop;
uniform sampler2D uBottom;
uniform vec3 uFilm;
uniform float uAspect;
uniform float uPhotoAspect;
uniform float uCorner;
uniform float uColour;
uniform float uTaken;
uniform vec2 uFocal;
out vec4 fragment;

float box(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  float soft = max(fwidth(p.x), fwidth(p.y)) * 0.75 + 0.00001;
  float facing = abs(normalize(vNormal).z);

  float cell = uAspect / ${HOLES}.0;
  vec2 hole = vec2(mod(p.x, cell) - cell * 0.5, p.y - (p.y < 0.5 ? ${HOLE_CENTRE} : ${1 - HOLE_CENTRE}));
  float holeDistance = box(hole, vec2(cell * ${HOLE_HALF_WIDTH}, ${HOLE_HALF_HEIGHT}), ${HOLE_RADIUS});
  float alpha = smoothstep(-soft, soft, holeDistance);
  if (alpha < 0.01) discard;

  vec3 colour = uFilm + vec3(0.2) * pow(1.0 - facing, 1.6) + vec3(0.035) * facing;
  colour += vec3(0.1) * (1.0 - smoothstep(0.0, 0.009, holeDistance));

  float seam = min(p.x, uAspect - p.x);
  colour += vec3(0.1) * (1.0 - smoothstep(0.0012, 0.0012 + soft, seam));

  vec2 topUv = vec2(vUv.x, 1.0 - (p.y - ${1 - PRINT_FROM - PRINT_HEIGHT}) / ${PRINT_HEIGHT});
  vec2 bottomUv = vec2(vUv.x, 1.0 - (p.y - ${PRINT_FROM}) / ${PRINT_HEIGHT});
  if (topUv.y > 0.0 && topUv.y < 1.0) {
    vec4 print = texture(uTop, topUv);
    colour = mix(colour, print.rgb, print.a);
  }
  if (bottomUv.y > 0.0 && bottomUv.y < 1.0) {
    vec4 print = texture(uBottom, bottomUv);
    colour = mix(colour, print.rgb, print.a);
  }

  vec2 centre = vec2(uAspect * 0.5, 0.5);
  vec2 halfWindow = vec2(uAspect * ${(1 - GAP) / 2}, ${WINDOW / 2});
  float window = 1.0 - smoothstep(-soft, soft, box(p - centre, halfWindow, uCorner));
  if (window > 0.0) {
    vec2 q = (p - centre) / halfWindow * 0.5 + 0.5;
    vec2 uv = vec2(q.x, 1.0 - q.y);
    float windowAspect = halfWindow.x / halfWindow.y;
    if (uPhotoAspect > windowAspect) {
      float visible = windowAspect / uPhotoAspect;
      uv.x = uFocal.x * (1.0 - visible) + uv.x * visible;
    } else {
      float visible = uPhotoAspect / windowAspect;
      uv.y = uFocal.y * (1.0 - visible) + uv.y * visible;
    }
    vec3 photo = texture(uPhoto, uv).rgb;
    float grey = dot(photo, vec3(0.299, 0.587, 0.114));
    photo = mix(vec3(grey), photo, uColour) * (0.84 + 0.16 * facing);
    photo = mix(photo, uFilm * 1.5, uTaken);
    colour = mix(colour, photo, window);
  }

  if (!gl_FrontFacing) colour *= 0.55;
  fragment = vec4(colour * alpha, alpha);
}`;

function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

// Largest side a picture is uploaded at; larger pictures are scaled down first.
const MAX_TEXTURE = 2048;

function createWebglRenderer(canvas, doc) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const vertices = new Float32Array(FRAME_VERTICES * FLOATS);
  const indices = new Uint16Array(SEGMENTS * ROWS * 6);
  for (let j = 0, n = 0; j < SEGMENTS; j += 1) {
    for (let r = 0; r < ROWS; r += 1) {
      const i = j * (ROWS + 1) + r;
      indices[n++] = i;
      indices[n++] = i + ROWS + 1;
      indices[n++] = i + 1;
      indices[n++] = i + 1;
      indices[n++] = i + ROWS + 1;
      indices[n++] = i + ROWS + 2;
    }
  }

  let program;
  let uniforms;
  let vertexArray;
  let vertexBuffer;
  let indexBuffer;
  let blank;
  let top;
  let photos = [];
  let bottoms = [];
  let sources = { images: [], top: null, bottoms: [] };
  let lost = false;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "Shader failed to compile.");
    return shader;
  }

  function texture(source, mipmaps) {
    const result = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, result);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    return result;
  }

  function fitted(image) {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const largest = Math.max(width, height);
    if (largest <= MAX_TEXTURE) return image;
    const small = doc.createElement("canvas");
    small.width = Math.round((width * MAX_TEXTURE) / largest);
    small.height = Math.round((height * MAX_TEXTURE) / largest);
    small.getContext("2d").drawImage(image, 0, 0, small.width, small.height);
    return small;
  }

  function uploadImages() {
    photos.forEach(photo => gl.deleteTexture(photo));
    photos = sources.images.map(image => (image ? texture(fitted(image), true) : null));
  }

  function uploadPrints() {
    if (top) gl.deleteTexture(top);
    bottoms.forEach(bottom => gl.deleteTexture(bottom));
    top = sources.top ? texture(sources.top, true) : null;
    bottoms = sources.bottoms.map(bottom => texture(bottom, true));
  }

  function start() {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Program failed to link.");
    uniforms = {};
    for (const name of ["uView", "uPlacement", "uCamera", "uPhoto", "uTop", "uBottom", "uFilm", "uAspect", "uPhotoAspect", "uCorner", "uColour", "uTaken", "uFocal"]) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    vertexArray = gl.createVertexArray();
    gl.bindVertexArray(vertexArray);
    vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
    const stride = FLOATS * 4;
    [["aPosition", 3, 0], ["aNormal", 3, 12], ["aUv", 2, 24]].forEach(([name, size, offset]) => {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
    });
    indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    blank = texture(new ImageData(new Uint8ClampedArray([0, 0, 0, 0]), 1, 1), false);
    uploadImages();
    uploadPrints();
  }

  const position = [0, 0, 0];

  // Fill the vertex buffer with one frame: positions from the film shape, normals from its neighbours.
  function shapeFrame(shape, centreX) {
    const half = shape.pitch / 2;
    for (let j = 0; j <= SEGMENTS; j += 1) {
      const x = centreX - half + (shape.pitch * j) / SEGMENTS;
      for (let r = 0; r <= ROWS; r += 1) {
        const offset = (j * (ROWS + 1) + r) * FLOATS;
        point(shape, x, r / ROWS - 0.5, position);
        vertices[offset] = position[0];
        vertices[offset + 1] = position[1];
        vertices[offset + 2] = position[2];
        vertices[offset + 6] = j / SEGMENTS;
        vertices[offset + 7] = r / ROWS;
      }
    }
    for (let j = 0; j <= SEGMENTS; j += 1) {
      for (let r = 0; r <= ROWS; r += 1) {
        const offset = (j * (ROWS + 1) + r) * FLOATS;
        const along = (Math.min(SEGMENTS, j + 1) * (ROWS + 1) + r) * FLOATS;
        const alongBack = (Math.max(0, j - 1) * (ROWS + 1) + r) * FLOATS;
        const across = (j * (ROWS + 1) + Math.min(ROWS, r + 1)) * FLOATS;
        const acrossBack = (j * (ROWS + 1) + Math.max(0, r - 1)) * FLOATS;
        const ux = vertices[along] - vertices[alongBack];
        const uy = vertices[along + 1] - vertices[alongBack + 1];
        const uz = vertices[along + 2] - vertices[alongBack + 2];
        const vx = vertices[across] - vertices[acrossBack];
        const vy = vertices[across + 1] - vertices[acrossBack + 1];
        const vz = vertices[across + 2] - vertices[acrossBack + 2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const length = Math.hypot(nx, ny, nz) || 1;
        vertices[offset + 3] = nx / length;
        vertices[offset + 4] = ny / length;
        vertices[offset + 5] = nz / length;
      }
    }
  }

  function bind(unit, uniform, value) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, value || blank);
    gl.uniform1i(uniform, unit);
  }

  const onLost = event => {
    event.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    photos = [];
    bottoms = [];
    top = null;
    start();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  start();

  return {
    type: "webgl",
    get available() { return !lost; },
    canvas,
    resize(width, height, ratio) {
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
    },
    setImages(images) {
      sources.images = images;
      if (!lost) uploadImages();
    },
    setPrints(topPrint, bottomPrints) {
      sources.top = topPrint;
      sources.bottoms = bottomPrints;
      if (!lost) uploadPrints();
    },
    draw(scene) {
      if (lost) return;
      const { shape } = scene;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(program);
      gl.bindVertexArray(vertexArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      const zoom = shape.view?.zoom ?? 1;
      gl.uniform2f(uniforms.uView, shape.width / zoom, shape.height / zoom);
      gl.uniform2f(uniforms.uPlacement, 2 * shape.offsetX / shape.width, -2 * shape.offsetY / shape.height);
      gl.uniform1f(uniforms.uCamera, shape.camera);
      gl.uniform3fv(uniforms.uFilm, hexToRgb(scene.filmColor));
      gl.uniform1f(uniforms.uAspect, shape.pitch / shape.filmHeight);
      gl.uniform1f(uniforms.uCorner, scene.corner);
      bind(1, uniforms.uTop, top);
      for (const frame of scene.frames) {
        shapeFrame(shape, frame.x);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
        const image = sources.images[frame.image];
        bind(0, uniforms.uPhoto, photos[frame.image]);
        bind(2, uniforms.uBottom, bottoms[frame.image]);
        gl.uniform1f(uniforms.uPhotoAspect, image ? (image.naturalWidth || image.width) / (image.naturalHeight || image.height) : 1.5);
        gl.uniform1f(uniforms.uColour, frame.colour);
        gl.uniform1f(uniforms.uTaken, frame.taken || !image ? 1 : 0);
        gl.uniform2f(uniforms.uFocal, frame.focalX, frame.focalY);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    destroy() {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

function createCanvasRenderer(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  let images = [];
  let top = null;
  let bottoms = [];
  let ratio = 1;
  const corner = [0, 0, 0];
  const pixel = [0, 0];

  function rounded(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  return {
    type: "canvas",
    canvas,
    resize(width, height, nextRatio) {
      ratio = nextRatio;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
    },
    setImages(next) {
      images = next;
    },
    setPrints(topPrint, bottomPrints) {
      top = topPrint;
      bottoms = bottomPrints;
    },
    draw(scene) {
      const { shape } = scene;
      const film = shape.filmHeight;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, shape.width, shape.height);
      for (const frame of scene.frames) {
        project(shape, point(shape, frame.x - shape.pitch / 2, 0.5, corner), pixel);
        const left = pixel[0];
        const topEdge = pixel[1];
        context.fillStyle = scene.filmColor;
        context.fillRect(left, topEdge, shape.pitch + 0.5, film);
        const cell = shape.pitch / HOLES;
        for (let i = 0; i < HOLES; i += 1) {
          for (const centre of [HOLE_CENTRE, 1 - HOLE_CENTRE]) {
            context.clearRect(left + cell * (i + 0.5 - HOLE_HALF_WIDTH), topEdge + film * (centre - HOLE_HALF_HEIGHT), cell * HOLE_HALF_WIDTH * 2, film * HOLE_HALF_HEIGHT * 2);
          }
        }
        if (top) context.drawImage(top, left, topEdge + film * PRINT_FROM, shape.pitch, film * PRINT_HEIGHT);
        const bottom = bottoms[frame.image];
        if (bottom) context.drawImage(bottom, left, topEdge + film * (1 - PRINT_FROM - PRINT_HEIGHT), shape.pitch, film * PRINT_HEIGHT);
        const image = images[frame.image];
        if (!image || frame.taken) continue;
        const width = shape.pitch * (1 - GAP);
        const height = film * WINDOW;
        const x = left + (shape.pitch * GAP) / 2;
        const y = topEdge + (film * (1 - WINDOW)) / 2;
        const imageWidth = image.naturalWidth || image.width;
        const imageHeight = image.naturalHeight || image.height;
        const cover = Math.max(width / imageWidth, height / imageHeight);
        const sourceWidth = width / cover;
        const sourceHeight = height / cover;
        context.save();
        rounded(x, y, width, height, scene.corner * film);
        context.clip();
        context.filter = `grayscale(${1 - frame.colour})`;
        context.drawImage(image, (imageWidth - sourceWidth) * frame.focalX, (imageHeight - sourceHeight) * frame.focalY, sourceWidth, sourceHeight, x, y, width, height);
        context.restore();
      }
    },
    destroy() {},
  };
}

export function createRenderer(canvas, doc) {
  let target = canvas;
  try {
    const renderer = createWebglRenderer(target, doc);
    if (renderer) return renderer;
  } catch {
    // A canvas that already gave out a WebGL context cannot draw in 2D: swap in a fresh one.
    target = canvas.cloneNode(false);
    canvas.replaceWith(target);
  }
  return createCanvasRenderer(target);
}
