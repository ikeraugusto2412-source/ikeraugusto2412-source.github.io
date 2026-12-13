# Customization

Use the `options` prop or call `update(patch)` on the mounted field.

| Setting | Default | Effect |
| --- | --- | --- |
| `imageUrl`, `imageAlt` | Included picture slot, with a description | Supply a JPEG, PNG or WebP and its text alternative. The download includes a replacement placeholder. |
| `focalX`, `focalY` | 50%, 45% | Position the image inside its cover crop, from 0 to 100 on each axis. An axis moves only when the photograph overflows it. |
| `tileWidth`, `tileHeight` | 142 × 142 | Set dimensions independently from 80 to 240 px at a 720 px short viewport edge. Both scale with the screen. |
| `gap`, `corners` | 5 px, 0 px | Change the spacing (0–22) and corner radius (0–32) in the same responsive units. |
| `seamColor` | `#080605` | The field colour visible between the moving pieces. Use a six-digit hex colour. |
| `mode` | `continuous` | `continuous` animates all tiles. `pointer` activates the area around a mouse, touch or keyboard position. |
| `depth` | 80% | Set how far the tiles rise and tilt, from 0 to 100. Zero holds the static relief. |
| `speed` | 1.4× | Scale each tile's own rhythm, from 0.25× to 2×. |
| `reach` | 2 tiles | In pointer mode, set the radius of influence from 1 to 5 tile pitches. |

The field fills the viewport in both modes. To fit a new photograph, adjust the crop and tile dimensions independently. Motion preferences take effect immediately.
