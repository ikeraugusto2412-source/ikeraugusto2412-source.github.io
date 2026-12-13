import { translations } from '../data/translations.js';
import { projects } from '../data/projects.js';
import { LANGS, localize } from './i18nPath.js';

/*
 * Title, description and share image of every page, in both languages. Used by <Seo> in the
 * browser and by the build (vite.config.js), which writes one HTML file per page so link
 * previews (WhatsApp, Instagram, X…) and search engines see the right data without JavaScript.
 */

// Menu labels are written in capitals ("SOBRE MÍ"); a title reads better as "Sobre mí"
export function sentenceCase(text, lang) {
  if (text !== text.toLocaleUpperCase(lang)) return text;
  const lower = text.toLocaleLowerCase(lang);
  return lower.charAt(0).toLocaleUpperCase(lang) + lower.slice(1);
}

/** Pages that exist for every language (path without the language prefix). */
export const STATIC_PATHS = ['/', '/works', '/about', '/exhibition', '/archive', '/contact', '/legal', ...projects.map((p) => `/project/${p.id}`)];

/** Share image of a project, generated at build time from its cover. */
export const projectOgImage = (id) => `/og/${id}.jpg`;

export function metaFor(path, lang) {
  const dict = translations[lang] ?? translations.en;
  const page = (label, description, image = '/og-image.jpg') => ({
    title: `${sentenceCase(label, lang)} — ${dict.seo.siteName}`,
    description,
    image,
    found: true,
  });

  if (path === '/') return { title: dict.seo.defaultTitle, description: dict.seo.defaultDescription, image: '/og-image.jpg', found: true };
  if (path === '/works') return page(dict.nav.work, dict.seo.worksDescription);
  if (path === '/about') return page(dict.nav.about, dict.seo.aboutDescription);
  if (path === '/contact') return page(dict.nav.contact, dict.seo.contactDescription);
  if (path === '/exhibition') return page(dict.nav.exhibition, dict.seo.exhibitionDescription);
  if (path === '/archive') return page(dict.nav.videos, dict.seo.archiveDescription);
  if (path === '/legal') return page(dict.legal.title, dict.legal.sections[1].blocks[1].p[0]);

  const projectId = path.match(/^\/project\/([^/]+)$/)?.[1];
  const project = projectId && projects.find((p) => p.id === projectId);
  if (project) {
    // The gallery's own short text, then who made it, so searches for the name find every gallery
    const text = project.description?.[lang] ?? project.description?.en ?? '';
    return page(project.title, `${text} ${dict.seo.byline}`.trim(), projectOgImage(project.id));
  }
  return { ...page(dict.projectDetail.pageNotFound, dict.seo.defaultDescription), found: false };
}

/** Canonical address of a page. Static hosts serve /works/index.html as /works/, so keep the slash. */
export function canonicalUrl(origin, path, lang) {
  const localized = localize(path, lang);
  return `${origin}${localized === '/' ? '/' : `${localized}/`}`;
}

/** hreflang alternates: the same page in each language plus x-default (English). */
export function alternates(origin, path) {
  return [
    ...LANGS.map((l) => ({ hreflang: l, href: canonicalUrl(origin, path, l) })),
    { hreflang: 'x-default', href: canonicalUrl(origin, path, 'en') },
  ];
}
