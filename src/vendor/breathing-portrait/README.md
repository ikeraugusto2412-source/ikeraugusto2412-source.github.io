# Breathing Portrait

A full-screen image asset. The wall is seen obliquely, with the right-hand tiles closest to the viewer and the rows converging to the left. Each tile samples its own part of the photograph and leans, rises and recedes on an independent rhythm. Use continuous motion for a living portrait, or pointer mode to wake the tiles under a visitor's gesture.

## Vanilla

Load `src/styles.css` and provide an empty host at the top level of your page, outside transformed containers. The field uses fixed positioning and fills the viewport without a width or height setting. Layer your page content after the host. Links, scrolling and other pointer interactions pass through the field.

```html
<link rel="stylesheet" href="./src/styles.css">
<div id="portrait"></div>
<script type="module">
  import { mountBreathingPortrait } from './src/breathing-portrait.js';

  const field = mountBreathingPortrait(document.querySelector('#portrait'), {
    imageUrl: './images/your-portrait.jpg',
    imageAlt: 'Describe your photograph',
    mode: 'continuous',
  });
  await field.ready;
</script>
```

The image slot contains a working placeholder. Replace the file at `demo/media/copper-light-portrait.jpg` or pass your own image using `imageUrl`. The crop always covers the screen.

`update(patch)` applies partial settings in place and resolves after a changed image has decoded. A failed image change rejects and keeps the current picture. In pointer mode, `moveTo(x, y)` moves the focus using coordinates between 0 and 1, and `release()` lets nearby tiles settle. Use `pause()`, `play()` or `togglePause()` to control motion, `getState()` to inspect the current settings and `destroy()` to unmount.

## React and Next.js

Load the same stylesheet in your page or layout. Import the client component from `adapters/react/BreathingPortrait.js`, supply your settings in `options` and keep page content in a sibling element. Its ref exposes the motion controls and `getState()`. The optional `onReady(handle)` and `onError(error)` callbacks report initialization and image-loading results.

## Interaction

Continuous mode runs without input. In pointer mode, moving the mouse or touching the screen activates nearby tiles. Leaving the page or lifting a finger releases them. Focus the field with Tab to steer with arrow keys, release with Escape, or pause and resume with Space. Reduced motion shows a still relief with the same picture and crop. Background tabs suspend animation.
