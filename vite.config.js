import { defineConfig } from 'vite'
import { metadata } from './social.js'

// Social crawlers read the initial HTML without running the app.
function localize(html, lang) {
  const tags = metadata(lang)
  const head = [
    `<title>${tags['og:title']}</title>`,
    `<link rel="canonical" href="${tags['og:url']}">`,
    ...Object.entries(tags).map(([key, value]) => {
      const attribute = key.startsWith('og:') ? 'property' : 'name'
      return `<meta ${attribute}="${key}" content="${value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}">`
    }),
  ]
  return html
    .replace('<html lang="en" dir="ltr">', `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
    .replace('<!-- localized head -->', head.join('\n    '))
}

export default defineConfig({
  plugins: [{
    name: 'localized-pages',
    transformIndexHtml(html, { originalUrl, bundle }) {
      if (!bundle) return localize(html, originalUrl?.startsWith('/ar/') ? 'ar' : 'en')
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const template = bundle['index.html'].source
        for (const lang of ['en', 'ar']) {
          const source = localize(template, lang)
          this.emitFile({ type: 'asset', fileName: `${lang}/index.html`, source })
          if (lang === 'en') bundle['index.html'].source = source
        }
      },
    },
  }],
})
