import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import jsQR from 'jsqr'

// Read the saved file as pixels, independently of the QR encoder.
async function scanDownload(page, format) {
  const pending = page.waitForEvent('download', { timeout: 5000 })
  await page.locator('[type=submit]').click()
  const download = await pending
  expect(download.suggestedFilename()).toBe(`qr-code.${format}`)
  const file = await readFile(await download.path())
  const mime = format === 'svg' ? 'image/svg+xml' : 'image/png'
  return scanImage(page, file, mime, 2048, 2048)
}

async function scanImage(page, file, mime, width, height) {
  const pixels = await page.evaluate(async source => {
    const image = new Image()
    image.src = source
    await image.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 800 / image.naturalWidth)
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data
    return {
      size: [image.naturalWidth, image.naturalHeight],
      width: canvas.width, height: canvas.height,
      rgba: new Uint8Array(rgba.buffer).toBase64(),
    }
  }, `data:${mime};base64,${file.toString('base64')}`)
  expect(pixels.size).toEqual([width, height])
  return jsQR(new Uint8ClampedArray(Buffer.from(pixels.rgba, 'base64')), pixels.width, pixels.height)?.data
}

test('PNG and SVG preserve the full URL without network access', async ({ page, context }) => {
  const link = 'https://example.org/كتب/مقدمة?item=7&lang=ar&ref=one%2Ftwo#section-2'
  await page.goto('/')
  await expect(page.locator('figcaption')).toHaveText('Sample QR code')
  // WebKit can request the Arabic font after the page load event.
  await page.evaluate(() => document.fonts.ready)
  const requests = []
  page.on('request', request => {
    if (request.url().startsWith('http')) requests.push(request.url())
  })
  await context.setOffline(true)
  await page.locator('#url').fill(link)
  await page.getByRole('radio', { name: 'Blue' }).check()
  await expect(page.locator('figcaption')).toHaveText('example.org')
  expect(await scanDownload(page, 'png')).toBe(link)
  await page.getByRole('radio', { name: 'SVG' }).check()
  expect(await scanDownload(page, 'svg')).toBe(link)
  expect(requests).toEqual([])
})

test('phone layout mirrors and translates without losing the QR code', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  const input = page.locator('#url')
  await input.fill('مثال.إختبار/كتاب')
  await page.locator('#language').click()
  await expect(page).toHaveURL('/ar/')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://qr.ieasybooks.com/og/ar.png')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(input).toHaveAttribute('dir', 'ltr')
  await expect(page.getByRole('button', { name: 'تنزيل الرمز' })).toBeInViewport()
  await expect(page.locator('figcaption')).toHaveText('مثال.إختبار')
  expect(await scanDownload(page, 'png')).toBe('https://مثال.إختبار/كتاب')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(input).toHaveValue('')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('invalid and oversized input cannot download the sample or previous QR code', async ({ page }) => {
  const downloads = []
  page.on('download', item => downloads.push(item))
  await page.goto('/')
  const input = page.locator('#url')
  await input.fill('https://example.com')
  for (const invalid of ['', 'not a link', 'javascript:alert(1)', 'https://', 'ftp://example.com', 'example.org/' + 'a'.repeat(3000)]) {
    await input.fill(invalid)
    await input.press('Enter')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#url-error')).toBeVisible()
    await expect(page.locator('figcaption')).toHaveText('Sample QR code')
  }
  await page.locator('#clear').click()
  await expect(input).toBeFocused()
  await expect(page.locator('#url-error')).toBeEmpty()
  expect(downloads).toHaveLength(0)
})

test('paste, custom color contrast, and clear', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { readText: async () => ' http://example.org:8080/ ' } })
  })
  await page.goto('/')
  await page.locator('#paste').click()
  await expect(page.locator('#url')).toHaveValue('http://example.org:8080/')
  await page.locator('[type=color]').fill('#ffff00')
  await expect(page.locator('#color-error')).toBeVisible()
  await page.locator('[type=color]').fill('#123456')
  await expect(page.locator('#color-error')).toBeEmpty()
  await page.getByRole('radio', { name: 'SVG' }).check()
  expect(await scanDownload(page, 'svg')).toBe('http://example.org:8080/')
  await page.locator('#clear').click()
  await expect(page.locator('#url')).toHaveValue('')
  await expect(page.locator('#paste')).toBeVisible()
})

test.describe('link previews without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const lang of ['ar', 'en']) {
    test(`${lang} serves localized Open Graph and X tags`, async ({ page }) => {
      await page.goto(`/${lang}/`)
      const meta = key => page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute('content')
      const url = `https://qr.ieasybooks.com/${lang}/`
      const image = `https://qr.ieasybooks.com/og/${lang}.png`
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url)
      expect(await meta('og:url')).toBe(url)
      expect(await meta('og:locale')).toBe(lang === 'ar' ? 'ar_SA' : 'en_US')
      expect(await meta('og:title')).toMatch(lang === 'ar' ? /أنشئ رمز/ : /QR Code Generator/)
      expect(await meta('og:description')).toBe(await meta('description'))
      expect(await meta('og:image')).toBe(image)
      expect(await meta('twitter:card')).toBe('summary_large_image')
      for (const field of ['title', 'description', 'image', 'image:alt']) {
        expect(await meta('twitter:' + field)).toBe(await meta('og:' + field))
      }
    })
  }
})

test('each published card scans back to its own language', async ({ page, request }) => {
  for (const lang of ['ar', 'en']) {
    const response = await request.get(`/og/${lang}.png`)
    expect(response.headers()['content-type']).toContain('image/png')
    expect(await scanImage(page, await response.body(), 'image/png', 1200, 630))
      .toBe(`https://qr.ieasybooks.com/${lang}/`)
  }
})

test('shared links override the saved language, and the switch keeps form data private', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('language', 'ar'))
  await page.goto('/')
  await expect(page).toHaveURL('/ar/')
  await page.goto('/en/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.locator('#url').fill('https://example.com/private')
  await page.locator('#language').click()
  await page.locator('#language').click()
  await expect(page).toHaveURL('/en/')
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://qr.ieasybooks.com/en/')
  await expect(page.locator('#url')).toHaveValue('https://example.com/private')
})
