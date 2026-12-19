const origin = 'https://qr.ieasybooks.com'
const copy = {
  en: {
    site: 'EasyBooks',
    title: 'QR Code Generator | EasyBooks',
    description: 'Make a permanent QR code for any link in your browser. Download a PNG or SVG for free.',
    alt: 'QR codes that never expire. Scan the code to open the EasyBooks QR generator in English.',
    locale: 'en_US',
  },
  ar: {
    site: 'الكتب المُيسّرة',
    title: 'أنشئ رمز QR | الكتب المُيسّرة',
    description: 'حوّل أي رابط إلى رمز QR لا تنتهي صلاحيته ونزّله مجانًا بصيغة PNG أو SVG. يبقى رابطك على جهازك.',
    alt: 'رموز QR لا تنتهي صلاحيتها. امسح الرمز لفتح أداة الكتب المُيسّرة لإنشاء الرموز بالعربية.',
    locale: 'ar_SA',
  },
}

// A crawler and a browser switching languages use the same public URLs.
// Never include the visitor's input or query string in a preview.
export function metadata(lang) {
  const { site, title, description, alt, locale } = copy[lang]
  const image = `${origin}/og/${lang}.png`
  return {
    description,
    'og:site_name': site,
    'og:title': title,
    'og:description': description,
    'og:url': `${origin}/${lang}/`,
    'og:locale': locale,
    'og:locale:alternate': copy[lang === 'ar' ? 'en' : 'ar'].locale,
    'og:image': image,
    'og:image:alt': alt,
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
}
