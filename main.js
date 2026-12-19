import { renderSVG } from 'uqr'
import { metadata } from './social.js'

const form = document.querySelector('form')
const { url, ink, custom, format } = form.elements
const preview = document.querySelector('#preview')
const caption = document.querySelector('figcaption')
const paste = document.querySelector('#paste')
const clear = document.querySelector('#clear')
const language = document.querySelector('#language')
const urlError = document.querySelector('#url-error')
const colorError = document.querySelector('#color-error')
const downloadError = document.querySelector('#download-error')
const sample = 'https://ieasybooks.com'
const size = 2048

function initialLanguage() {
  const path = location.pathname.split('/')[1]
  if (path === 'ar' || path === 'en') return path
  try {
    const saved = localStorage.getItem('language')
    if (saved === 'ar' || saved === 'en') return saved
  } catch { /* Language switching also works without storage. */ }
  return navigator.language.startsWith('ar') ? 'ar' : 'en'
}

let locale = initialLanguage()
const text = (en, ar) => locale === 'ar' ? ar : en

function translate() {
  const path = `/${locale}/`
  if (location.pathname !== path) {
    history.replaceState(history.state, '', path + location.search + location.hash)
  }
  const tags = metadata(locale)
  document.title = tags['og:title']
  document.querySelector('link[rel=canonical]').href = tags['og:url']
  for (const [key, value] of Object.entries(tags)) {
    document.querySelector(`meta[property="${key}"], meta[name="${key}"]`).content = value
  }
  document.querySelector('.brand').href = path
  document.documentElement.lang = locale
  document.documentElement.dir = text('ltr', 'rtl')
  for (const node of document.querySelectorAll('[data-ar]')) {
    node.dataset.en ??= node.textContent
    node.textContent = text(node.dataset.en, node.dataset.ar)
  }
  for (const node of document.querySelectorAll('[data-ar-label]')) {
    node.dataset.enLabel ??= node.ariaLabel
    node.ariaLabel = text(node.dataset.enLabel, node.dataset.arLabel)
    node.title = node.ariaLabel
  }
  language.lastElementChild.lang = text('ar', 'en')
  language.lastElementChild.textContent = text('العربية', 'English')
  document.querySelector('#about').href = `https://ieasybooks.com/${locale}/`
  update(Boolean(urlError.textContent))
}

language.addEventListener('click', () => {
  locale = text('ar', 'en')
  try {
    localStorage.setItem('language', locale)
  } catch { /* The preference lasts until the page closes. */ }
  translate()
})

// Preserve the original path, query and fragment, including any signed parameters.
function destination(value) {
  if (!value || /[\s\\]/u.test(value)) return
  const link = /^https?:\/\//i.test(value) ? value : 'https://' + value
  const authority = link.match(/^https?:\/\/([^/?#]+)/i)?.[1]
  if (!authority || authority.includes('@')) return

  let parsed
  try {
    parsed = new URL(link)
  } catch {
    return
  }
  const { hostname } = parsed
  if (!hostname.includes('.') && !hostname.startsWith('[') && hostname !== 'localhost') return
  if (hostname.startsWith('.') || hostname.includes('..')) return
  return { link, authority }
}

function hasContrast(hex) {
  // Require at least 4.5:1 contrast against the white paper.
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair, 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5
}

function makeCode(link, color) {
  const svg = renderSVG(link, { ecc: 'M', boostEcc: true, border: 4, blackColor: color })
  // One vector image supplies the preview and both downloads.
  const source = svg.replace('<svg ', `<svg width="${size}" height="${size}" shape-rendering="crispEdges" `)
  return new Blob([source], { type: 'image/svg+xml' })
}

function update(validate = false) {
  const target = destination(url.value.trim())
  const color = ink.value || custom.value
  let error = ''
  if (!target && validate) {
    error = text('Enter a valid website address.', 'أدخل رابط موقع صحيحًا.')
  }

  let image
  try {
    if (target?.link.length > 2331) throw new RangeError('Too long for QR version 40-M')
    image = makeCode(target?.link ?? sample, color)
  } catch (reason) {
    if (!(reason instanceof RangeError)) throw reason
    error = text('This link is too long for a QR code.', 'هذا الرابط أطول مما يتّسع له رمز QR.')
    image = makeCode(sample, color)
  }

  paste.hidden = Boolean(url.value)
  clear.hidden = !paste.hidden
  urlError.textContent = error
  url.setAttribute('aria-invalid', String(Boolean(error)))
  colorError.textContent = hasContrast(color) ? '' :
    text('Choose a darker color for reliable scanning.', 'اختر لونًا أغمق ليسهل مسح الرمز.')
  downloadError.textContent = ''

  if (preview.src) URL.revokeObjectURL(preview.src)
  preview.src = URL.createObjectURL(image)
  const ready = target && !error
  caption.textContent = ready ? target.authority : text('Sample QR code', 'نموذج توضيحي')
  preview.alt = ready ? text(`QR code for ${target.link}`, `رمز QR للرابط ${target.link}`) : ''
  return ready && !colorError.textContent ? image : null
}

for (const choice of ink) choice.style.setProperty('--ink', choice.value)

form.addEventListener('input', event => {
  if (event.target.name === 'format') return
  if (event.target === custom) {
    for (const choice of ink) choice.checked = false
    custom.parentElement.style.setProperty('--ink', custom.value)
  }
  update()
})
url.addEventListener('blur', () => update(Boolean(url.value)))

clear.addEventListener('click', () => {
  url.value = ''
  update()
  url.focus()
})

paste.addEventListener('click', async () => {
  try {
    url.value = (await navigator.clipboard.readText()).trim()
    update(true)
  } catch {
    urlError.textContent = text('Paste your link in the field above.', 'الصق الرابط في الحقل أعلاه.')
  }
  url.focus()
})

async function png() {
  await preview.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d').drawImage(preview, 0, 0, size, size)
  return new Promise(resolve => canvas.toBlob(resolve))
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  const image = update(true)
  if (!image) {
    if (urlError.textContent) url.focus()
    else custom.focus()
    return
  }

  const extension = format.value
  try {
    const download = document.createElement('a')
    download.download = `qr-code.${extension}`
    download.href = URL.createObjectURL(extension === 'png' ? await png() : image)
    download.click()
    setTimeout(() => URL.revokeObjectURL(download.href), 30_000)
  } catch {
    downloadError.textContent = text('Download failed. Please try again.', 'تعذّر التنزيل. حاول مرة أخرى.')
  }
})

translate()
