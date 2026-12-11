# Customization

`src/configuration.js` owns defaults, normalization and editor descriptors. `normalize(values)` returns a complete portable configuration: unknown properties are dropped and numbers are clamped to their ranges and steps.

- **Pictures:** number of pictures 3–12 (default 8). Each slot has a library picture (`mediaIds`), an optional address of your own (`imageUrls`), a description (`imageAlt`) and a crop position (`focalX` default 50 %, `focalY` default 25 %).
- **Film:** picture width 240–720 px (default 480) and height 160–480 px (default 320) at the 720 px reference height; corners 0–40 px (default 4, never more than half the shorter picture edge); film color (default `#1e1e1e`); edge print, the lettering along the top edge of the film, up to 28 characters (default "SAFETY FILM 400", empty for none).
- **Motion:** resting wave 0–100 % (default 50), how much the film curves when nothing is moving; bend while scrolling 0–100 % (default 60), how much more it bends, ripples and twists the faster it moves, where 0 keeps the resting shape; unroll time 0–5 s (default 1.8), where 0 shows the film already laid out.

The Input drawer offers Scroll (`wheel`), Keyboard (`keyboard`) and Mouse drag (`mouseDrag`). All three default to on. Turn each on or off independently. Touch and opening a picture remain available.

`ariaLabel` names the film for assistive technology (default "Film strip gallery").

Every setting is shared by the live preview, saved settings and the Vanilla, React and Next.js downloads.
