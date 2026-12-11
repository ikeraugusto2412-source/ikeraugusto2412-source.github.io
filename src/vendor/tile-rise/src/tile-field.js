// One beveled box, instanced across the section. Coordinates and texture crops
// share CSS pixels so the two endpoints meet the native page exactly.
const vertex = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
uniform vec2 uView, uGrid;
uniform float uProgress, uStagger, uTravel, uShadow;
out vec2 vUv;
out vec3 vNormal;
out float vTurn, vSide;

void main() {
  float column = mod(float(gl_InstanceID), uGrid.x);
  float row = floor(float(gl_InstanceID) / uGrid.x);
  vec2 cell = uView / uGrid;
  float across = column / max(1.0, uGrid.x - 1.0);
  float down = clamp(row / uGrid.y, 0.0, 1.0);
  float ripple = 0.5 + 0.5 * sin(across * 5.4 + down * 2.8);
  float variation = fract(sin(dot(vec2(column,row), vec2(17.13, 81.91))) * 4375.343);
  float order = (1.0 - down) * 0.60 + across * 0.14 + ripple * 0.16 + variation * 0.10;
  float t = clamp((uProgress - order * uStagger) / (1.0 - uStagger), 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  float angle = t * 3.14159265;
  float lift = sin(angle);
  float yaw = lift * ((across - 0.5) * 0.32 + (variation - 0.5) * 0.32);
  mat3 pitch = mat3(1,0,0, 0,cos(angle),sin(angle), 0,-sin(angle),cos(angle));
  mat3 twist = mat3(cos(yaw),0,-sin(yaw), 0,1,0, sin(yaw),0,cos(yaw));
  mat3 rotation = twist * pitch;
  vec2 local = aPosition.xy;
  float edge = min(cell.x, cell.y);
  // Bevels and separation emerge only as the painted sheet starts turning.
  local *= 1.0 - 0.035 * lift;
  vec3 point = rotation * vec3(local * cell, aPosition.z * edge * 0.115 * lift);
  vec2 center = (vec2(column, row) + 0.5) * cell;
  float belt = smoothstep(0.0, 1.0, uProgress);
  center.y -= mix(belt, t, 0.34) * uTravel * cell.y;
  point.z += lift * edge * (0.65 + 0.30 * ripple);
  if (uShadow > 0.5) {
    center += vec2(0.58, 0.81) * (point.z + lift * edge * 0.36);
    point.z = -edge;
  }
  vec2 plane = center + point.xy - uView * 0.5;
  float camera = max(uView.y, uView.x * 0.6) * 1.6;
  float w = 1.0 - point.z / camera;
  gl_Position = vec4(plane / (uView * 0.5) * vec2(1,-1), -point.z / camera, w);
  vSide = aNormal.z;
  vec2 uvCell = vec2(column, row) + aPosition.xy + 0.5;
  if (aNormal.z < -0.9) {
    uvCell.y = row - uTravel + 0.5 - aPosition.y;
  }
  vUv = uvCell / uGrid;
  vNormal = normalize(rotation * aNormal);
  vTurn = lift;
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vNormal;
in float vTurn, vSide;
uniform sampler2D uFront, uBack;
uniform float uShade, uGloss, uShadow;
uniform vec3 uJoint;
out vec4 color;

void main() {
  if (uShadow > 0.5) {
    color = vec4(uJoint * 0.32, 0.46 * vTurn);
    return;
  }
  bool face = abs(vSide) > 0.99;
  if ((face && vNormal.z <= 0.0) || (!face && vTurn < 0.001)) discard;
  if (face && (vUv.y < 0.0 || vUv.y > 1.0)) discard;
  vec3 n = normalize(vNormal);
  vec3 eye = vec3(0,0,1);
  vec3 light = normalize(vec3(-0.48,-0.68,0.75));
  vec3 reflected = reflect(-eye, n);
  float softbox = exp(-10.0 * pow(reflected.y + 0.63 + reflected.x * 0.27, 2.0));
  float strip = exp(-95.0 * pow(reflected.y - 0.32 - reflected.x * 0.36, 2.0));
  float fresnel = pow(1.0 - abs(n.z), 2.4);
  vec3 ink = vSide < 0.0 ? texture(uBack, vUv).rgb : texture(uFront, vUv).rgb;
  vec3 alloy = mix(vec3(0.11,0.14,0.19), vec3(0.76,0.82,0.87), 0.5 + 0.5 * n.y);
  vec3 base = face ? ink : alloy;
  float diffuse = 0.48 + 0.52 * max(0.0, dot(n, light));
  vec3 lit = base * mix(1.0, diffuse, uShade);
  lit += uGloss * (softbox * vec3(0.16,0.21,0.27) + strip * vec3(0.31,0.26,0.19)
    + fresnel * vec3(0.12,0.15,0.19));
  if (!face) lit += 0.27 * pow(max(0.0, dot(reflect(-light,n),eye)), 8.0);
  color = vec4(mix(base, lit, face ? vTurn : 1.0), 1.0);
}`;

function boxMesh() {
  const vertices = [];
  function quad(a, b, c, d, normal) {
    for (const point of [a,b,c,a,c,d]) vertices.push(...point, ...normal);
  }
  const square = (half, z) => [[-half,-half,z],[half,-half,z],[half,half,z],[-half,half,z]];
  const front = square(.5, .5), back = square(.5, -.5);
  quad(...front, [0,0,1]);
  quad(...back, [0,0,-1]);
  // The bevel sits outside the printed face and tapers into the dark edge.
  const rim = square(.506, 0);
  for (let i = 0; i < 4; i++) {
    const j = (i+1) % 4;
    const x = front[i][0] + front[j][0], y = front[i][1] + front[j][1];
    quad(front[i],front[j],rim[j],rim[i],[x,y,.38]);
    quad(rim[i],rim[j],back[j],back[i],[x,y,-.38]);
  }
  return new Float32Array(vertices);
}

export function createTileField(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      throw new Error(message || 'Could not compile tile shader.');
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message || 'Could not link tile shader.');
  }
  gl.useProgram(program);
  const uniforms = Object.fromEntries(['View','Grid','Progress','Stagger','Travel','Shadow','Front','Back','Shade','Gloss','Joint']
    .map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
  const vertices = boxMesh();
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (const [name, offset] of [['aPosition',0], ['aNormal',12]]) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, offset);
  }
  gl.uniform1i(uniforms.Front, 0);
  gl.uniform1i(uniforms.Back, 1);
  return {
    uploadFace(image) {
      const texture = gl.createTexture();
      if (!texture) return null;
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        if (gl.getError() === gl.NO_ERROR) return texture;
      } catch { /* An unreadable image stays on the native page. */ }
      gl.deleteTexture(texture);
      return null;
    },
    releaseFace(texture) { gl.deleteTexture(texture); },
    draw(width, height, dpr, progress, options, front, back) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, front);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, back);
      const targetWidth = Math.round(width * dpr), targetHeight = Math.round(height * dpr);
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }
      const edge = Math.max(options.tileSize, Math.sqrt(width * height / 1800));
      const columns = Math.max(2, Math.round(width / edge)), rows = Math.max(2, Math.round(height / edge));
      const travel = Math.max(1, Math.round(rows * options.travel / 100));
      const count = columns * (rows + travel);
      const joint = [1,3,5].map(start => parseInt(options.jointColor.slice(start,start+2),16) / 255);
      gl.viewport(0, 0, targetWidth, targetHeight);
      gl.clearColor(...joint, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(uniforms.View, width, height);
      gl.uniform2f(uniforms.Grid, columns, rows);
      gl.uniform1f(uniforms.Progress, progress);
      gl.uniform1f(uniforms.Travel, travel);
      gl.uniform1f(uniforms.Stagger, options.stagger / 100);
      gl.uniform1f(uniforms.Shade, options.shade / 100);
      gl.uniform1f(uniforms.Gloss, options.gloss / 100);
      gl.uniform3fv(uniforms.Joint, joint);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(uniforms.Shadow, 1);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices.length / 6, count);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.uniform1f(uniforms.Shadow, 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices.length / 6, count);
      return { columns, rows, travelRows: travel };
    },
    destroy() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.width = canvas.height = 1;
    },
  };
}
