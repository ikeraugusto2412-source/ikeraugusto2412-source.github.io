# Quadtree Focus

Quadtree Focus shows a picture as a wall of large rounded color blocks. Near the pointer each block cracks into four smaller tiles, those crack again, and the smallest tiles give way to the sharp photograph. The detail follows the pointer and lingers behind it for a moment, then the tiles close up into whole blocks again, smallest first.

## Install

Load `src/styles.css`, give the host a width and height, and mount the asset into it with your picture.

```html
<link rel="stylesheet" href="./src/styles.css">
<div id="focus" style="position:absolute;inset:0"></div>
<script type="module">
  import { mountQuadtreeFocus } from './src/quadtree-focus.js';
  const focus = mountQuadtreeFocus(document.querySelector('#focus'), {
    imageUrl: './your-picture.jpg',
    imageAlt: 'Describe your picture here.',
  });
  await focus.ready;
  // When removing this part of the page, call focus.destroy().
</script>
```

The picture is cropped to fill a centered frame that covers the host by default. Use `imageWidth`, `imageHeight` and `imageRadius` to size and round the picture independently of its tiles. The host never takes pointer events, so links, buttons and scrolling in content placed above or below it keep working. Mouse and pen movement sharpen the picture without a press. On touchscreens, touch or drag across it. A keyboard user can focus the host and move the sharp spot with the arrow keys, hold Shift for larger steps, press Space to pause or resume, and press Escape to merge every tile. With reduced motion the tiles change in plain steps with no crack animation.

A picture from another website needs to allow cross-origin use only if you also read the canvas yourself; the asset does not read pixels back.

## Use from code

`update(partialOptions)` applies new settings and resolves once a new picture has loaded. `moveTo(x, y)` places the sharp spot at local CSS-pixel coordinates, and `release()` lets it go. Use `pause()`, `play()`, `togglePause()`, `reset()` and `getState()` to control or inspect the effect. `destroy()` releases the canvas and all listeners.

In React or Next.js, render the default export from `adapters/react/QuadtreeFocus.js` with an `options` object and a sized `style`. Load the stylesheet once. The adapter manages mount and teardown and accepts `onReady`, `onError` and a ref for motion controls. See `CUSTOMIZATION.md` for settings.
