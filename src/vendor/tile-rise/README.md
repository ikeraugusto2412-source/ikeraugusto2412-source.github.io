# Tile Rise

Tile Rise turns the boundary between consecutive sections into a grid of two-sided tiles. As the visitor scrolls, hundreds of small beveled tiles rise together, tip around horizontal hinges and show the next section on their backs. Reversing the scroll retraces the same turn. The address and browser history stay the same.

## Add it to a page

Load the stylesheet, place consecutive sections directly inside a wrapper and mount it once. The document scrolls normally before, through and after the wrapper. Each section fills at least one viewport. A longer section scrolls to its last screen before the transition begins.

```html
<link rel="stylesheet" href="./src/styles.css">
<div id="chapters">
  <section style="background: #bcc9f8; color: #182580">
    <h1>The collection</h1>
  </section>
  <section style="background: #ff6946; color: #441915">
    <h2>In the studio</h2>
  </section>
</div>
<script type="module">
  import { mountTileRise } from './src/tile-rise.js';
  const chapters = mountTileRise(document.querySelector('#chapters'));
</script>
```

Use an opaque section background and normal HTML for headings, text, links and photographs. WebGL 2 draws the two faces, beveled edges, cast shadows and moving highlights. Each section shares one texture across its tiles. Images and embedded fonts should come from your own origin. Links, IDs and keyboard focus belong to the original document. Unavailable WebGL 2, focused content, reduced motion, forms, video, embedded documents, inaccessible fonts or pictures, animated artwork and very complex sections use ordinary scrolling across that boundary. Add `data-tile-native` to a section to select ordinary scrolling explicitly. Tiles show static visual copies during a turn. Set decorative patterns on real elements using CSS backgrounds.

An empty mount starts with three patterned covers. To use one on your own section, set `data-tile-paper` to `loop`, `fan` or `orbit`. To put the sequence inside a scrolling panel, set `data-tile-panel` on the wrapper, give it a definite height and an accessible name.

## React and Next.js

The client component accepts the same options, normal section children and an optional `panel` prop. Import the stylesheet once in your application.

```jsx
import './src/styles.css';
import TileRise from './adapters/react/TileRise.js';

export default function Chapters() {
  return (
    <TileRise options={{ tileSize: 26, stagger: 74 }}>
      <section data-tile-paper="loop"><h1>The collection</h1></section>
      <section data-tile-paper="orbit"><h2>In the studio</h2></section>
    </TileRise>
  );
}
```

## Lifecycle

Await `ready` after mounting. Call `update(options)` to change the grid or motion at the current scroll position. `getState()` returns the section indices, boundary progress, normalized options and current motion state. The runtime tracks section edits and resizes. Call `refresh()` after changing an external theme or ancestor style. Call `destroy()` to release the runtime and restore the original sections.
