// A tile keeps its oscillators for its entire life. Row and column determine
// the seeds, so a resize or a live edit never starts the grid on a common beat.
function variation(row, column, salt) {
  let bits = Math.imul(row + 119, 0x85ebca6b) ^ Math.imul(column + 251, 0xc2b2ae35) ^ Math.imul(salt, 0x27d4eb2d);
  bits = Math.imul(bits ^ (bits >>> 16), 0x45d9f3b);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

// The right side of the wall is closer to the viewer. Use the same camera
// for the visible wall bounds, the photograph and the pointer hit position.
const wallAngle = 38;
const cosine = Math.cos(wallAngle * Math.PI / 180);
const sine = Math.sin(wallAngle * Math.PI / 180);

export function createTileField(surface) {
  const wall = document.createElement('div');
  wall.className = 'breathing-portrait__wall';
  surface.append(wall);
  let tiles = [];
  let distance = 1;
  let horizon = 0;
  let bounds = { left: 0, top: 0, right: 0, bottom: 0 };
  let width = 0;
  let height = 0;
  let pitchX = 1;
  let pitchY = 1;
  let unit = 1;

  function ontoWall(x, y) {
    const dx = x - width / 2;
    const denominator = cosine + dx * sine / distance;
    return {
      x: width / 2 + dx / denominator,
      y: horizon + (y - horizon) * cosine / denominator,
    };
  }

  function layout(options) {
    width = surface.clientWidth;
    height = surface.clientHeight;
    unit = Math.max(0.35, Math.min(width, height) / 720, Math.max(width, height) / 5200);
    pitchX = options.tileWidth * unit;
    pitchY = options.tileHeight * unit;
    if (!width || !height) return;
    // A taller viewport needs a longer camera distance to keep both eyes in view.
    const convergence = Math.min(0.32, 0.1 + 0.2 * width / height);
    distance = width * (sine / cosine) / (2 * convergence);
    horizon = height * 0.47;
    wall.style.transformOrigin = (width / 2) + 'px ' + horizon + 'px';
    wall.style.transform = 'perspective(' + distance + 'px) rotateY(-' + wallAngle + 'deg)';
    const farTop = ontoWall(0, 0);
    const farBottom = ontoWall(0, height);
    const near = ontoWall(width, horizon);
    const bleed = Math.min(pitchX, pitchY) * 0.18;
    bounds = { left: farTop.x - bleed, right: near.x + bleed, top: farTop.y - bleed, bottom: farBottom.y + bleed };
    const centerX = width / 2 - pitchX * 0.43;
    const centerY = height / 2 - pitchY * 0.57;
    const previous = new Map(tiles.map(tile => [tile.key, tile]));
    const next = [];
    const gap = options.gap * unit;
    for (let row = Math.floor((bounds.top - centerY) / pitchY); centerY + row * pitchY < bounds.bottom; row++) {
      const stagger = (variation(row, 0, 19) - 0.5) * 0.65 * pitchX;
      const startX = centerX + stagger;
      for (let col = Math.floor((bounds.left - startX) / pitchX); startX + col * pitchX < bounds.right; col++) {
        const key = row + '/' + col;
        let tile = previous.get(key);
        if (tile) {
          previous.delete(key);
        } else {
          const seed = salt => variation(row, col, salt);
          const node = document.createElement('span');
          node.className = 'breathing-portrait__tile';
          wall.append(node);
          tile = {
            key, node, activity: options.mode === 'continuous' ? 1 : 0,
            phase: seed(1) * Math.PI * 2, phase2: seed(2) * Math.PI * 2,
            rate: 0.66 + seed(3) * 0.8, rate2: 0.29 + seed(4) * 0.47,
            yaw: seed(5) * 21 - 12, pitch: seed(6) * 16 - 8,
            roll: seed(7) * 3.4 - 1.7, lift: seed(8) - 0.5,
          };
        }
        tile.x = startX + col * pitchX + gap / 2;
        tile.y = centerY + row * pitchY + gap / 2;
        tile.cx = tile.x + (pitchX - gap) / 2;
        tile.cy = tile.y + (pitchY - gap) / 2;
        Object.assign(tile.node.style, {
          left: tile.x + 'px', top: tile.y + 'px',
          width: (pitchX - gap) + 'px', height: (pitchY - gap) + 'px',
          borderRadius: options.corners * unit + 'px',
        });
        next.push(tile);
      }
    }
    for (const tile of previous.values()) tile.node.remove();
    tiles = next;
  }

  function crop(picture, options) {
    if (!picture || !width || !height) return;
    const wallWidth = bounds.right - bounds.left;
    const wallHeight = bounds.bottom - bounds.top;
    const scale = Math.max(wallWidth / picture.naturalWidth, wallHeight / picture.naturalHeight);
    const imageWidth = picture.naturalWidth * scale;
    const imageHeight = picture.naturalHeight * scale;
    const x = bounds.left + (wallWidth - imageWidth) * options.focalX / 100;
    const y = bounds.top + (wallHeight - imageHeight) * options.focalY / 100;
    surface.style.setProperty('--portrait-size', imageWidth + 'px ' + imageHeight + 'px');
    for (const tile of tiles) {
      tile.node.style.backgroundPosition = (x - tile.x) + 'px ' + (y - tile.y) + 'px';
    }
  }

  function paint(options, time, delta, pointer, still) {
    const side = Math.min(pitchX, pitchY);
    const amplitude = options.depth / 100;
    const blend = 1 - Math.exp(-delta * 5);
    const focus = options.mode === 'pointer' && pointer ? ontoWall(pointer.x * width, pointer.y * height) : null;
    let moving = false;
    for (const tile of tiles) {
      let target = options.mode === 'continuous' ? 1 : 0;
      if (focus) {
        const dx = (focus.x - tile.cx) / pitchX;
        const dy = (focus.y - tile.cy) / pitchY;
        const weight = Math.max(0, 1 - Math.hypot(dx, dy) / options.reach);
        target = weight * weight * (3 - 2 * weight);
      }
      tile.activity += (target - tile.activity) * blend;
      if (Math.abs(target - tile.activity) < 0.002) tile.activity = target;
      const active = still ? 0 : tile.activity;
      const wave = 0.72 * Math.sin(time * tile.rate + tile.phase)
        + 0.28 * Math.sin(time * tile.rate2 + tile.phase2);
      const breath = active * wave;
      // Travel along the wall's normal so the shared camera sees each tile
      // cross its seam as it rises, then retreat into the portrait.
      const z = side * amplitude * (0.12 * tile.lift + 0.52 * breath);
      const yaw = tile.yaw + amplitude * (8 * tile.lift + 26 * breath);
      const pitch = tile.pitch + amplitude * active * 20 * Math.sin(time * tile.rate + tile.phase + 0.8);
      const roll = tile.roll + 1.35 * amplitude * breath;
      tile.node.style.transform = 'translateZ(' + z.toFixed(2) + 'px)' +
        ' rotateY(' + yaw.toFixed(2) + 'deg) rotateX(' + pitch.toFixed(2) + 'deg)' +
        ' rotateZ(' + roll.toFixed(2) + 'deg)';
      tile.node.style.opacity = (1 - Math.min(0.19, Math.abs(yaw) / 235)).toFixed(3);
      moving ||= active > 0 || target > 0;
    }
    return moving;
  }

  function clear() {
    wall.remove();
    wall.replaceChildren();
    surface.style.removeProperty('--portrait-image');
    tiles = [];
  }

  return { layout, crop, paint, clear, count: () => tiles.length };
}
