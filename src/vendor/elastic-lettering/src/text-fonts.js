// Stable values travel with the asset. The stylesheet supplies the local faces.
export const textFamilies = Object.freeze([
  ['Roboto', 'Sans', '100 900'],
  ['Open Sans', 'Sans', '300 800'],
  ['Inter', 'Sans', '100 900'],
  ['Montserrat', 'Sans', '100 900'],
  ['Poppins', 'Sans', '400,700'],
  ['Lato', 'Sans', '400,700'],
  ['Arimo', 'Sans', '400 700'],
  ['Roboto Mono', 'Mono', '100 700'],
  ['Oswald', 'Display', '200 700'],
  ['Noto Sans', 'Sans', '100 900'],
  ['DM Sans', 'Sans', '100 1000'],
  ['Playfair Display', 'Serif', '400 900'],
  ['Nunito Sans', 'Sans', '200 1000'],
  ['Raleway', 'Sans', '100 900'],
  ['Nunito', 'Sans', '200 1000'],
  ['Kanit', 'Sans', '400,700'],
  ['Manrope', 'Sans', '200 800'],
  ['Rubik', 'Sans', '300 900'],
  ['Outfit', 'Sans', '100 900'],
  ['Plus Jakarta Sans', 'Sans', '200 800'],
  ['Figtree', 'Sans', '300 900'],
  ['Roboto Flex', 'Sans', '100 1000'],
  ['Merriweather', 'Serif', '300 900'],
  ['Archivo', 'Sans', '100 900'],
  ['Lora', 'Serif', '400 700'],
  ['Work Sans', 'Sans', '100 900'],
  ['JetBrains Mono', 'Mono', '100 800'],
  ['Archivo Black', 'Display', '400'],
  ['Bebas Neue', 'Display', '400'],
  ['Barlow', 'Sans', '400,700'],
  ['Mulish', 'Sans', '200 1000'],
  ['Jost', 'Sans', '100 900'],
  ['Prompt', 'Sans', '400,700'],
  ['Quicksand', 'Sans', '300 700'],
  ['IBM Plex Sans', 'Sans', '100 700'],
  ['Source Sans 3', 'Sans', '200 900'],
  ['Black Ops One', 'Display', '400'],
  ['Saira', 'Sans', '100 900'],
  ['PT Sans', 'Sans', '400,700'],
  ['Cormorant Garamond', 'Serif', '300 700'],
  ['Inconsolata', 'Mono', '200 900'],
  ['Space Grotesk', 'Sans', '300 700'],
  ['Share Tech', 'Sans', '400'],
  ['Bricolage Grotesque', 'Sans', '200 800'],
  ['Smooch Sans', 'Sans', '100 900'],
  ['IBM Plex Mono', 'Mono', '400,700'],
  ['Barlow Condensed', 'Display', '400,700'],
  ['Karla', 'Sans', '200 800'],
  ['Fira Sans', 'Sans', '400,700'],
  ['Zeyada', 'Handwriting', '400'],
  ['Instrument Serif', 'Serif', '400'],
  ['Titillium Web', 'Sans', '400,700'],
  ['Libre Baskerville', 'Serif', '400 700'],
  ['Anton', 'Display', '400'],
  ['PT Serif', 'Serif', '400,700'],
  ['Heebo', 'Sans', '100 900'],
  ['Inter Tight', 'Sans', '100 900'],
  ['Fraunces', 'Serif', '100 900'],
  ['Noto Serif', 'Serif', '100 900'],
  ['Public Sans', 'Sans', '100 900'],
  ['EB Garamond', 'Serif', '400 800'],
  ['Changa One', 'Display', '400'],
  ['Geist', 'Sans', '100 900'],
  ['Dancing Script', 'Handwriting', '400 700'],
  ['Libre Franklin', 'Sans', '100 900'],
  ['Source Code Pro', 'Mono', '200 900'],
  ['Sora', 'Sans', '100 800'],
  ['Josefin Sans', 'Sans', '100 700'],
  ['Assistant', 'Sans', '200 800'],
  ['Caveat', 'Handwriting', '400 700'],
  ['Cairo', 'Sans', '200 1000'],
  ['Schibsted Grotesk', 'Sans', '400 900'],
  ['DM Serif Display', 'Display', '400'],
  ['Newsreader', 'Serif', '200 800'],
  ['Bitter', 'Serif', '100 900'],
  ['Lexend', 'Sans', '100 900'],
  ['Source Serif 4', 'Serif', '200 900'],
  ['Lobster Two', 'Display', '400,700'],
  ['Geist Mono', 'Mono', '100 900'],
  ['Alfa Slab One', 'Display', '400'],
  ['Cinzel', 'Display', '400 900'],
  ['Pacifico', 'Handwriting', '400'],
  ['Bodoni Moda', 'Display', '400 900'],
  ['Crimson Text', 'Serif', '400,700'],
  ['Orbitron', 'Display', '400 900'],
  ['DM Mono', 'Mono', '400'],
  ['Slabo 27px', 'Serif', '400'],
  ['Lobster', 'Display', '400'],
  ['Domine', 'Serif', '400 700'],
  ['Roboto Serif', 'Serif', '100 900'],
  ['Space Mono', 'Mono', '400,700'],
  ['Cormorant', 'Serif', '300 700'],
  ['Great Vibes', 'Handwriting', '400'],
  ['Marcellus', 'Serif', '400'],
  ['Shadows Into Light', 'Handwriting', '400'],
  ['Spectral', 'Serif', '400,700'],
  ['Patrick Hand', 'Handwriting', '400'],
  ['Kalam', 'Handwriting', '400,700'],
  ['Fira Code', 'Mono', '300 700'],
  ['Courier Prime', 'Mono', '400,700'],
].map(([label, category, weights]) => Object.freeze({
  value: label.toLowerCase().replaceAll(' ', '-'), label, category, weights,
  // ik-com.com: Barlow is the site's own typeface, already loaded by the page
  stack: label === 'Barlow' ? '"Barlow", "Tweakit Barlow", sans-serif' : '"Tweakit ' + label + '"',
})));

export const textFontStacks = Object.freeze(Object.fromEntries(textFamilies.map(face => [face.value, face.stack])));

export function normalizeTextFont(value, fallback) {
  return typeof value === 'string' && Object.hasOwn(textFontStacks, value) ? value : fallback;
}

export function withTextFonts(contract, key = 'font') {
  function addPicker(groups) {
    const original = groups.flatMap(group => group.fields).find(field => field.key === key);
    const options = original?.options || [{ value: 'original', label: 'Asset default' }];
    const field = { key, label: 'Font family', type: 'select', fontPicker: true,
      options: [...options, ...textFamilies], resetWithLook: true };
    return [...groups.map(group => ({ ...group, fields: group.fields.filter(item => item.key !== key) }))
      .filter(group => group.fields.length),
      { id: 'fonts', title: 'Fonts', icon: 'fonts', level: 'simple', fields: [field] }];
  }
  return { ...contract, groups: addPicker(contract.groups),
    ...(contract.editorGroups ? { editorGroups: addPicker(contract.editorGroups) } : {}) };
}

// Canvas and sampled geometry need another measurement when the actual face arrives.
export function watchTextFont(doc, refresh) {
  let revision = 0;
  return async function load(value) {
    const current = ++revision;
    const family = textFontStacks[value];
    if (!family || !doc.fonts) return;
    await doc.fonts.load('32px ' + family);
    if (current === revision) refresh();
  };
}
