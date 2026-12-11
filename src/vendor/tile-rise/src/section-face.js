// Copy the painted appearance of static content. Never mount a second form,
// media player, custom element, link, script or set of document IDs.
const paintable = new Set(('section article header footer main aside nav div span h1 h2 h3 h4 h5 h6 p a strong b em i small br hr img figure figcaption ul ol li blockquote time address mark sub sup code pre').split(' '));
const properties = `display position top right bottom left box-sizing width height min-width min-height max-width max-height
  margin padding border border-radius box-shadow background background-blend-mode opacity color
  font-family font-size font-weight font-style font-stretch font-variant font-kerning font-feature-settings
  line-height letter-spacing word-spacing text-align text-transform text-indent text-decoration white-space word-break overflow-wrap
  vertical-align direction writing-mode overflow overflow-x overflow-y clip-path filter transform transform-origin
  align-content align-items align-self justify-content justify-items justify-self flex-direction flex-wrap
  flex-grow flex-shrink flex-basis order gap grid-template-columns grid-template-rows grid-auto-flow
  grid-column grid-row place-content aspect-ratio object-fit object-position z-index isolation mix-blend-mode`.split(/\s+/);

function sectionFace(section) {
  const doc = section.ownerDocument;
  const win = doc.defaultView;
  let budget = 180;

  function paint(source) {
    if (source.nodeType === 3) return doc.createTextNode(source.data);
    if (source.nodeType !== 1) return null;
    const style = win.getComputedStyle(source);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    if (!paintable.has(source.localName) || --budget < 0 || source.shadowRoot
      || source.isContentEditable || style.position === 'fixed' || style.position === 'sticky'
      || source.getAnimations().length) throw unsupported;
    for (const pseudo of ['::before', '::after']) {
      const content = win.getComputedStyle(source, pseudo).content;
      if (content !== 'none' && content !== 'normal') throw unsupported;
    }
    const image = source.localName === 'img';
    if (image && (!source.complete || !source.naturalWidth)) throw unsupported;
    const replica = doc.createElement(image || source.localName === 'br' ? source.localName : 'div');
    replica.style.all = 'initial';
    for (const property of properties) replica.style.setProperty(property, style.getPropertyValue(property));
    if (image) {
      replica.alt = '';
      replica.dataset.tileImage = source.currentSrc || source.src;
      replica.dataset.imageWidth = source.naturalWidth;
      replica.dataset.imageHeight = source.naturalHeight;
      replica.dataset.boxWidth = source.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      replica.dataset.boxHeight = source.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    } else {
      for (const child of source.childNodes) {
        const node = paint(child);
        if (node) replica.append(node);
      }
    }
    return replica;
  }

  const unsupported = Symbol();
  try {
    const face = paint(section);
    if (!face) return null;
    // Composite a transparent section over the same solid color as its page.
    // A patterned ancestor needs its real scroll coordinates, so leave it live.
    const background = win.getComputedStyle(section).backgroundColor;
    if (background === 'transparent' || background.startsWith('rgba(')) {
      let backing = 'Canvas';
      for (let parent = section.parentElement; parent; parent = parent.parentElement) {
        const style = win.getComputedStyle(parent);
        if (style.backgroundImage !== 'none') return null;
        if (style.backgroundColor === 'transparent' || style.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
        if (style.backgroundColor.startsWith('rgba(')) return null;
        backing = style.backgroundColor;
        break;
      }
      if (background === 'transparent' || background === 'rgba(0, 0, 0, 0)') face.style.backgroundColor = backing;
      else return null;
    }
    Object.assign(face.style, { position: 'relative', inset: 'auto', margin: '0', transform: 'none' });
    return face;
  } catch (error) {
    if (error === unsupported || error.name === 'SecurityError') return null;
    throw error;
  }
}

const svgNamespace = 'http://www.w3.org/2000/svg';

function picture(doc, data, boxWidth, boxHeight, imageWidth, imageHeight, fit, position) {
  if (boxWidth <= 0 || boxHeight <= 0) return null;
  const scaleX = boxWidth / imageWidth, scaleY = boxHeight / imageHeight;
  const contain = Math.min(scaleX, scaleY);
  const scale = fit === 'cover' ? Math.max(scaleX, scaleY) : fit === 'contain' ? contain
    : fit === 'scale-down' ? Math.min(1, contain) : 1;
  const width = fit === 'fill' ? boxWidth : imageWidth * scale;
  const height = fit === 'fill' ? boxHeight : imageHeight * scale;
  const coordinates = position.split(/\s+/);
  if (coordinates.length !== 2) return null;
  const offsets = coordinates.map((value, i) => {
    const space = i === 0 ? boxWidth - width : boxHeight - height;
    if (value === 'center') return space / 2;
    if (value === 'left' || value === 'top') return 0;
    if (value === 'right' || value === 'bottom') return space;
    if (/^-?[\d.]+%$/.test(value)) return parseFloat(value) * space / 100;
    if (/^-?[\d.]+px$/.test(value)) return parseFloat(value);
    return NaN;
  });
  if (!offsets.every(Number.isFinite)) return null;
  const svg = doc.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + boxWidth + ' ' + boxHeight);
  svg.setAttribute('preserveAspectRatio', 'none');
  const image = doc.createElementNS(svgNamespace, 'image');
  image.setAttribute('href', data);
  image.setAttribute('x', String(offsets[0]));
  image.setAttribute('y', String(offsets[1]));
  image.setAttribute('width', String(width));
  image.setAttribute('height', String(height));
  image.setAttribute('preserveAspectRatio', 'none');
  svg.append(image);
  return svg;
}

function familyName(value) {
  return value.split(',')[0].trim().replace(/["']/g, '').toLowerCase();
}

// A self-contained image can use the same bytes the page uses for pictures
// and fonts. Unavailable or off-origin resources leave the live section alone.
async function resourceData(url, doc, signal) {
  const address = new URL(url, doc.baseURI);
  if (address.protocol === 'data:') return address.href;
  if (address.origin !== doc.location.origin) return null;
  const response = await doc.defaultView.fetch(address, { signal, cache: 'force-cache', mode: 'same-origin' });
  if (!response.ok) return null;
  if (Number(response.headers.get('content-length')) > 8 * 1024 * 1024) return null;
  const blob = await response.blob();
  signal.throwIfAborted();
  if (blob.size > 8 * 1024 * 1024) return null;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const abort = () => reader.abort();
    signal.addEventListener('abort', abort, { once: true });
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(signal.reason);
    reader.onloadend = () => signal.removeEventListener('abort', abort);
    reader.readAsDataURL(blob);
  });
}

async function embedUrls(value, base, resource) {
  for (const match of value.matchAll(/url\("([^"]+)"\)/g)) {
    const data = await resource(new URL(match[1], base).href);
    if (!data) return null;
    value = value.replace(match[0], () => 'url("' + data + '")');
  }
  return value;
}

async function captureFonts(doc, families, resource) {
  const wanted = new Set(Array.from(doc.fonts || [])
    .filter(font => font.status === 'loaded' && families.has(familyName(font.family)))
    .map(font => familyName(font.family)));
  if (!wanted.size) return '';
  const matches = [];
  function visit(rules, base) {
    for (const rule of rules) {
      if (rule.type === 5 && wanted.has(familyName(rule.style.fontFamily))) matches.push({ rule, base });
      if (rule.cssRules) visit(rule.cssRules, base);
      if (rule.styleSheet) {
        try { visit(rule.styleSheet.cssRules, rule.styleSheet.href || base); } catch { /* Cross-origin stylesheets remain isolated. */ }
      }
    }
  }
  for (const sheet of [...doc.styleSheets, ...(doc.adoptedStyleSheets || [])]) {
    try { visit(sheet.cssRules, sheet.href || doc.baseURI); } catch { /* Other origins can restrict CSS access. */ }
  }
  const css = [];
  for (const { rule, base } of matches) {
    const embedded = await embedUrls(rule.cssText, base, resource);
    if (embedded === null) return null;
    wanted.delete(familyName(rule.style.fontFamily));
    css.push(embedded);
  }
  return wanted.size ? null : css.join('\n');
}

// The GPU samples one image per section viewport, regardless of grid density.
export async function sectionTexture(section, width, height, cropTop, density, signal) {
  const doc = section.ownerDocument;
  const face = sectionFace(section);
  if (!face) return null;
  const resources = new Map();
  function resource(url) {
    if (!resources.has(url)) resources.set(url, resourceData(url, doc, signal));
    return resources.get(url);
  }
  const families = new Set();
  for (const node of [face, ...face.querySelectorAll('*')]) {
    families.add(familyName(node.style.fontFamily));
    if (node.dataset.tileImage) {
      const data = await resource(node.dataset.tileImage);
      if (!data) return null;
      // An SVG image primitive participates in the SVG decode. WebKit can
      // otherwise upload the section before a nested HTML image is painted.
      const image = picture(doc, data, Number(node.dataset.boxWidth), Number(node.dataset.boxHeight),
        Number(node.dataset.imageWidth), Number(node.dataset.imageHeight), node.style.objectFit, node.style.objectPosition);
      if (!image) return null;
      image.style.cssText = node.style.cssText;
      image.style.overflow = 'hidden';
      node.replaceWith(image);
    }
    const background = node.style.backgroundImage;
    if (background.includes('url(')) {
      const match = /^url\("([^"]+)"\)$/.exec(background);
      const fit = node.style.backgroundSize;
      if (node !== face || !match || !['cover', 'contain'].includes(fit)
        || (fit === 'contain' && node.style.backgroundRepeat !== 'no-repeat')) return null;
      const data = await resource(match[1]);
      if (!data) return null;
      const source = new doc.defaultView.Image();
      source.src = data;
      await source.decode();
      const layer = picture(doc, data, section.clientWidth, section.clientHeight, source.naturalWidth,
        source.naturalHeight, fit, node.style.backgroundPosition);
      if (!layer) return null;
      layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:hidden;z-index:-1';
      node.style.backgroundImage = 'none';
      node.style.isolation = 'isolate';
      node.prepend(layer);
    }
    if ([node.style.filter, node.style.clipPath].some(value => value.includes('url('))) return null;
  }
  const fonts = await captureFonts(doc, families, resource);
  if (fonts === null || signal.aborted) return null;
  const svg = doc.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('width', String(Math.ceil(width * density)));
  svg.setAttribute('height', String(Math.ceil(height * density)));
  svg.setAttribute('viewBox', '0 ' + cropTop + ' ' + width + ' ' + height);
  if (fonts) {
    const style = doc.createElementNS(svgNamespace, 'style');
    style.textContent = fonts;
    svg.append(style);
  }
  const foreign = doc.createElementNS(svgNamespace, 'foreignObject');
  foreign.setAttribute('width', String(width));
  foreign.setAttribute('height', String(Math.max(section.offsetHeight, cropTop + height)));
  foreign.append(face);
  svg.append(foreign);
  const image = new doc.defaultView.Image();
  const xml = new XMLSerializer().serializeToString(svg);
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await image.decode();
    signal.throwIfAborted();
    // Rasterize the composed section before uploading. WebKit's direct SVG
    // texture upload can omit a nested photograph even after decode succeeds.
    const bitmap = doc.createElement('canvas');
    bitmap.width = image.naturalWidth;
    bitmap.height = image.naturalHeight;
    bitmap.getContext('2d').drawImage(image, 0, 0);
    return bitmap;
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}
