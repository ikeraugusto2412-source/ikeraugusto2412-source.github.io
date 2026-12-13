import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import { projects } from './src/data/projects.js'
import { LANGS, localize } from './src/lib/i18nPath.js'
import { STATIC_PATHS, metaFor, canonicalUrl, alternates, projectOgImage } from './src/lib/seoMeta.js'
import { jsonLdFor } from './src/lib/structuredData.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** Demo, dev server only: the reel framing editor saves each photo's crop point here. */
function reelFramingSaver() {
  const file = path.resolve(__dirname, 'src/data/reelFraming.json')
  return {
    name: 'reel-framing-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__reel-framing', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end() }
        let body = ''
        req.on('data', (c) => { body += c; if (body.length > 1e5) req.destroy() })
        req.on('end', () => {
          try {
            const data = JSON.parse(body)
            const clean = {}
            for (const [id, v] of Object.entries(data)) {
              if (!/^[a-z0-9-]+$/.test(id) || !Array.isArray(v) || v.length !== 2) throw new Error('bad entry')
              clean[id] = v.map((n) => Math.max(0, Math.min(100, Math.round(Number(n)) || 0)))
            }
            fs.writeFileSync(file, JSON.stringify(clean, null, 2) + '\n')
            res.end('ok')
          } catch {
            res.statusCode = 400
            res.end('bad request')
          }
        })
      })
    },
  }
}
const OUT_DIR = path.resolve(__dirname, 'dist')

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The built index.html with one page's language, title, description and share tags. */
function pageHtml(template, base, pagePath, lang, meta) {
  const setMeta = (html, attr, key, value) =>
    html.replace(new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`), `$1${escapeAttr(value)}$2`)

  let html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(meta.title)}</title>`)
  html = setMeta(html, 'name', 'description', meta.description)
  html = setMeta(html, 'name', 'robots', meta.found ? 'index, follow' : 'noindex')
  html = setMeta(html, 'property', 'og:title', meta.title)
  html = setMeta(html, 'property', 'og:description', meta.description)
  html = setMeta(html, 'property', 'og:locale', lang === 'es' ? 'es_ES' : 'en_US')
  html = setMeta(html, 'property', 'og:image', base + meta.image)
  html = setMeta(html, 'property', 'og:image:alt', meta.title)

  const links = meta.found
    ? [
        `<meta property="og:url" content="${canonicalUrl(base, pagePath, lang)}" />`,
        `<link rel="canonical" href="${canonicalUrl(base, pagePath, lang)}" />`,
        ...alternates(base, pagePath).map(({ hreflang, href }) => `<link rel="alternate" hreflang="${hreflang}" href="${href}" />`),
        // schema.org data for search engines ("<" escaped so no text can close the script tag)
        `<script type="application/ld+json">${JSON.stringify(jsonLdFor(base, pagePath, lang)).replace(/</g, '\\u003c')}</script>`,
      ]
    : []
  return html.replace('</head>', `    ${links.join('\n    ')}\n  </head>`)
}

/*
 * Content-Security-Policy for the published site (GitHub Pages can't send headers, so it goes in
 * a <meta>): only our own files plus the few services the site talks to. Anything injected from
 * elsewhere (a script, a form posting to another server) is refused by the browser.
 */
const CSP = [
  "default-src 'self'",
  // 'unsafe-eval': the contact-page avatar library builds its validators with Function()
  "script-src 'self' 'unsafe-eval' https://cloud.umami.is",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self' https://cloud.umami.is https://*.umami.is https://api.web3forms.com https://*.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://api.web3forms.com",
].join('; ')

/**
 * Build-time SEO for a static host (GitHub Pages):
 * - one HTML file per page and language (/works/index.html, /es/works/index.html…) so link
 *   previews and search engines get the right title, description and image without JavaScript;
 * - a 1200×630 share image per project, made from its cover;
 * - robots.txt, sitemap.xml (both languages) and 404.html (unknown URLs still load the app);
 * - drops macOS .DS_Store files from the output.
 * VITE_SITE_URL (e.g. https://ik-com.com) makes the URLs absolute.
 */
function siteMeta(siteUrl) {
  const base = (siteUrl || '').replace(/\/$/, '')

  return {
    name: 'site-meta',
    apply: 'build',
    transformIndexHtml: (html) =>
      html
        .replaceAll('%SITE_URL%', base)
        .replace('<meta name="viewport"', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />\n    <meta name="referrer" content="strict-origin-when-cross-origin" />\n    <meta name="viewport"`),
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /']
      if (base) robots.push('', `Sitemap: ${base}/sitemap.xml`)
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots.join('\n') + '\n' })

      if (base) {
        const urls = STATIC_PATHS.flatMap((p) => LANGS.map((l) => `  <url><loc>${canonicalUrl(base, p, l)}</loc></url>`))
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
        })
      }
    },
    async closeBundle() {
      const template = fs.readFileSync(path.join(OUT_DIR, 'index.html'), 'utf8')

      for (const lang of LANGS) {
        for (const pagePath of STATIC_PATHS) {
          const localized = localize(pagePath, lang)
          const file = path.join(OUT_DIR, localized === '/' ? 'index.html' : `${localized.slice(1)}/index.html`)
          fs.mkdirSync(path.dirname(file), { recursive: true })
          fs.writeFileSync(file, pageHtml(template, base, pagePath, lang, metaFor(pagePath, lang)))
        }
      }
      fs.writeFileSync(path.join(OUT_DIR, '404.html'), pageHtml(template, base, '/404', 'en', metaFor('/404', 'en')))

      // Share images for projects (cropped to the interesting part of the cover)
      await Promise.all(
        projects.map(async (p) => {
          const out = path.join(OUT_DIR, projectOgImage(p.id))
          fs.mkdirSync(path.dirname(out), { recursive: true })
          await sharp(path.join(__dirname, 'public', decodeURI(p.coverImage)))
            .resize(1200, 630, { fit: 'cover', position: 'attention' })
            .jpeg({ quality: 82, mozjpeg: true })
            .toFile(out)
        }),
      )

      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name)
          if (entry.isDirectory()) walk(full)
          else if (entry.name === '.DS_Store') fs.rmSync(full)
        }
      }
      walk(OUT_DIR)
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_')
  return {
    plugins: [react(), siteMeta(env.VITE_SITE_URL), reelFramingSaver()],
    // demo worktree: node_modules is a link to the main project's
    server: { fs: { allow: ['..'] } },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  }
})
