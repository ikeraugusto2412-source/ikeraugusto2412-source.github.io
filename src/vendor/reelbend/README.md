# Reelbend

A dependency-free **asset**: a strip of 35mm film that carries your pictures across its host. The film is one bending surface, so the pictures, sprocket holes, frame numbers and edge print all warp with it. When it first comes into view it unrolls from a roll, and the picture that lands in the middle turns from black and white to colour. Scrolling, dragging or the arrow keys move the film without end; the faster it moves, the more it bends, ripples and twists, and it eases back to a gentle wave when it stops. Colour follows position: a picture fills with colour as it nears the middle and drains as it leaves. Hovering a frame lifts it; clicking pulls the picture out as a large flat image while the film dims behind it. The runtime draws only the film on a transparent surface; it has no copy or backdrop.

```js
import { mountReelbend } from './src/reelbend.js';
import './src/styles.css';

const film = mountReelbend(document.querySelector('#film'), {
  imageCount: 6,
  imageUrls: ['./pictures/one.jpg', './pictures/two.jpg'],
  imageAlt: ['First picture', 'Second picture'],
  scrollBend: 80,
});
await film.ready;
await film.update({ wave: 30 });
film.next();
film.goTo(3);
film.open(3);
film.close();
// Roll the film up and unroll it again.
film.replay();
// Release listeners, observers and frames; restore the original host nodes.
film.destroy();
```

Give the host an explicit width and height, for example `width:100%;height:100vh`. Picture width, height and corners are given at a 720 px reference height and scale with the host, so the film holds its composition on small and large hosts. On narrow hosts it shrinks until a little more than one picture fits across.

**Pictures.** The film shows `imageCount` pictures (3 to 12) and repeats them without end. Each slot takes an address in `imageUrls`, a description in `imageAlt` and a crop position in `focalX` and `focalY` (0 to 100 %). Pictures are cropped to fill their frame. The download ships a placeholder for each slot; replace the files under `demo/media/` or set `imageUrls`. Pictures from another site must allow cross-origin use to be drawn on the film.

**Moving the film.** Mouse drag (`mouseDrag`) and directional keys (`keyboard`) can each be switched off independently. Both default to on. Pointer drag and horizontal touch swipe move it and a flick carries it a little further; vertical touch movement still scrolls the page. With `wheel` on (the default), scrolling over the film moves it and does not scroll the page; turn `wheel` off to leave the wheel to the page. The film takes keyboard focus: the left and right arrow keys move it by one picture, Enter or Space enlarges the picture in the middle and Escape closes it. When movement stops the film settles with the nearest picture in the middle.

**Enlarged picture.** A click, a tap, Enter or `open(index)` pulls a picture out of its frame into a large flat image; the film dims behind it. Escape, the close button, a click outside the picture or `close()` returns it to its frame.

WebGL 2 draws the bending film. Without it, a Canvas 2D fallback draws the same film flat, without the unroll; `getState().renderer` reports `webgl` or `canvas`.

Reduced motion shows the film already laid out, moves it without extra bending or settling glide, and fades the enlarged picture in and out. The film is drawn on a canvas hidden from assistive technology; the focusable region is named by `ariaLabel` (default "Film strip gallery"), lists each picture's description and announces the picture in the middle when the film settles.

`ready` resolves when the pictures have loaded and rejects if one cannot load. The unroll starts when the film first enters the viewport. `getState()` returns the normalized configuration, the film position and its target in pictures, the current bend, the unroll progress, the hovered and enlarged picture, and each frame in view with its picture, colour (0 to 1), centre and on-screen box.

React and Next.js: `adapters/react/Reelbend.js` mounts the same runtime. It accepts `options`, host props, `style` (default height 640 px), `onReady` and `onError`, and its ref exposes `getState()`, `replay()`, `next()`, `previous()`, `goTo()`, `open()` and `close()`. Put page content in a sibling, not inside the component.

No external runtime dependencies.
