# Customize Quadtree Focus

| Option | Default | Range | Effect |
| --- | --- | --- | --- |
| `imageUrl` | empty | URL | Your picture. When empty, the placeholder in `demo/media` is shown. |
| `imageAlt` | Placeholder description | Text | Text alternative read by screen readers. |
| `focalX` | 50% | 0–100% | Which part of a wide picture stays in view. |
| `focalY` | 50% | 0–100% | Which part of a tall picture stays in view. |
| `imageWidth` | 100% | 20–100% | Width of the picture as a share of its host. |
| `imageHeight` | 100% | 20–100% | Height of the picture as a share of its host. |
| `imageRadius` | 0 px | 0–160 px | Radius of the picture's outer corners, limited to half its shorter side. |
| `largestTile` | 160 px | 80–320 px | Size of the color blocks the picture rests in, at the reference scale. |
| `smallestTile` | 10 px | 4–40 px | Size of the last color tiles before the picture turns sharp. Never more than half the largest tile. |
| `focusRadius` | 300 px | 100–600 px | How far from the pointer the blocks start to split. |
| `gap` | 3 px | 0–10 px | Space between tiles. Smaller tiles get narrower gaps. Set to 0 for tiles that touch. |
| `corners` | 16% | 0–50% | How round the tiles are. 50 makes circles. Set to 0 for square tiles. |
| `holdTime` | 1.6 s | 0.2–6 s | How long the tiles stay split after the pointer has moved on. |
| `gapColor` | `#0a0a0c` | Six-digit hex | Color seen between the tiles. |

Sizes scale with the host. Each tile is half the size of the one before it, so the number of tile sizes follows from the largest and smallest tile: 160 and 10 give five sizes. Tile sizes are rounded to whole device pixels to keep every edge crisp, so the measured size can differ slightly from the setting.

The picture stays centered as its dimensions change. The area outside it is transparent. Picture corner radius rounds the outside of the whole reveal, while tile corners round individual color blocks.

```js
await focus.update({ largestTile: 240, corners: 50, gapColor: '#f4f1ea' });
```
