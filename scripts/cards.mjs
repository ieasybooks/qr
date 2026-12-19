import { readFile, mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { renderSVG } from 'uqr'
import { metadata } from '../social.js'

// Reuse the site's type, brand, underline and printed ticket. Keep the artwork
// self-contained so it can be regenerated without a server or remote assets.
const dataURI = (type, data) => `data:${type};base64,${Buffer.from(data).toString('base64')}`
const logo = dataURI('image/svg+xml', await readFile('public/easybooks.svg'))
let styles = await readFile('style.css', 'utf8')
for (const [, font] of styles.matchAll(/url\('(@fontsource[^']+)'\)/g)) {
  styles = styles.replace(font, dataURI('font/woff2', await readFile('node_modules/' + font)))
}

const copy = {
  en: {
    title: 'QR codes that<br><mark>never expire</mark>',
    line: 'Paste a link. Save a PNG or SVG.',
  },
  ar: {
    title: '<span>رموز <bdi>QR</bdi></span><mark>لا تنتهي صلاحيتها</mark>',
    line: 'أدخل رابطًا ونزّل الرمز بصيغة PNG أو SVG.',
  },
}

await mkdir('public/og', { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  for (const [lang, { title, line }] of Object.entries(copy)) {
    const tags = metadata(lang)
    const code = renderSVG(tags['og:url'], {
      ecc: 'M', boostEcc: true, border: 4, blackColor: '#1c1b19',
    })
    await page.setContent(`<!doctype html>
      <html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
      <meta charset="utf-8">
      <style>
        ${styles}
        body { padding: 0; grid-template: 1fr / 700px 500px; }
        section { isolation: isolate; display: grid; align-content: center; justify-items: start; padding-inline-start: 76px; }
        .brand { gap: 14px; }
        .brand, .brand:lang(ar) { font-size: 33px; }
        h1 { margin-block: 64px 48px; font-size: 88px; }
        h1:lang(ar) { display: grid; gap: 20px; font-size: 67px; margin-block: 72px 60px; }
        p { font-size: 32px; color: var(--muted); }
        p:lang(ar) { font-size: 27px; }
        .pad { background-size: 23px 23px; background-image: radial-gradient(#9f772043 1.7px, transparent 2px); }
        .ticket { width: 338px; filter: drop-shadow(0 3px 4px #6040081c) drop-shadow(4px 17px 16px #68490e29); }
        figcaption { padding: 21px 0 26px; font-size: 27px; letter-spacing: -.025em; }
      </style>
      <section>
        <a class="brand"><img src="${logo}" width="54" height="62">${tags['og:site_name']}</a>
        <h1>${title}</h1>
        <p>${line}</p>
      </section>
      <div class="pad">
        <figure class="ticket">
          <img id="preview" src="${dataURI('image/svg+xml', code)}">
          <figcaption dir="ltr">qr.ieasybooks.com</figcaption>
        </figure>
      </div>`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `public/og/${lang}.png` })
  }
} finally {
  await browser.close()
}
