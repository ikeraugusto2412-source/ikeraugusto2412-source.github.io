// The split state of the tile tree. A node holds a progress from 0 (one tile)
// to 1 (four tiles). A node starts to split only when its parent has finished,
// and merges only when its four children are whole again, so splits ripple
// inward and merges ripple back out.
const key = (level, ix, iy) => (level * 8192 + iy) * 8192 + ix;

export function createTree() {
  const split = new Map();
  let cols = 0;
  let rows = 0;
  let depth = 1;

  return {
    layout(next) {
      ({ cols, rows, depth } = next);
      split.clear();
    },
    clear() {
      split.clear();
    },
    get splitCount() {
      return split.size;
    },
    // wants(level, ix, iy) says whether that tile should be in four pieces. Returns true while any tile moved.
    step(wants, splitStep, mergeStep) {
      let moving = false;
      const visit = (level, ix, iy) => {
        const id = key(level, ix, iy);
        const progress = split.get(id) || 0;
        let whole = true;
        if (progress >= 1) {
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
            if (!visit(level + 1, ix * 2 + i, iy * 2 + j)) whole = false;
          }
        }
        let next = progress;
        if (level < depth && wants(level, ix, iy)) next = Math.min(1, progress + splitStep);
        else if (progress > 0 && whole) next = Math.max(0, progress - mergeStep);
        if (next !== progress) {
          moving = true;
          if (next > 0) split.set(id, next);
          else split.delete(id);
        }
        return next <= 0;
      };
      for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) visit(0, ix, iy);
      return moving;
    },
    // tile(level, ix, iy, progress, quadrant): a whole tile has quadrant -1; a piece still leaving its parent has 0–3.
    walk(tile) {
      const visit = (level, ix, iy) => {
        const progress = split.get(key(level, ix, iy)) || 0;
        if (progress <= 0) {
          tile(level, ix, iy, 1, -1);
          return;
        }
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
          if (progress >= 1) visit(level + 1, ix * 2 + i, iy * 2 + j);
          else tile(level + 1, ix * 2 + i, iy * 2 + j, progress, j * 2 + i);
        }
      };
      for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) visit(0, ix, iy);
    },
  };
}
