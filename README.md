# EasyBooks QR

[qr.ieasybooks.com](https://qr.ieasybooks.com/) creates static QR codes for
web addresses. Paste a link, pick a color, and download a 2048 × 2048 PNG or
a scalable SVG. The interface follows your browser language and remembers
your choice of English or Arabic.

[أنشئ رمز QR](https://qr.ieasybooks.com/) لأي رابط، واختر لونه، ثم نزّله بصيغة
PNG أو SVG. يبقى الرابط على جهازك، ويظلّ الرمز صالحًا ما دام الرابط يعمل.

The browser encodes the destination itself, including the path, query, and
fragment. Bare domains get an HTTPS prefix. There is no redirect service or
expiration date. The destination still has to work, so avoid temporary links.
The page only saves the language preference. Its fonts, icons, and QR encoder
load from the same site, and generation works offline once the page has loaded.

## Sharing

Use [العربية](https://qr.ieasybooks.com/ar/) or
[English](https://qr.ieasybooks.com/en/) for a link preview in that language.
Each URL has its own static Open Graph and X metadata. The root uses the
English card for crawlers and selects the saved or browser language for visitors.
Switching languages updates the shareable URL without including your input.

Run `bun run cards` with Playwright Chromium installed to regenerate both
1200 × 630 PNGs in `public/og/`. Each card’s QR code opens its language’s page.
Commit the images with any artwork changes.

## Development

The page uses HTML, CSS, and JavaScript. Vite bundles the assets. With Node
24 and Bun 1.4.4 installed (see [mise.toml](mise.toml)), run the following.

```sh
bun install --frozen-lockfile
bun run dev
```

Build and test a production bundle before deployment.

```sh
bun run build
bun x playwright install --only-shell chromium
bun run test
bun run deploy:check
```

The browser tests decode the actual downloads with jsQR. To include Firefox
and WebKit, install those browsers with Playwright and run
`bun run test --browser=all`. Set `QR_BASE_URL=https://qr.ieasybooks.com`
to test the live site.

## Hosting

Cloudflare Workers Static Assets serves `dist/` from `qr-web`. The custom
domain, deploy token, and vault permissions live in
[ieasybooks/infrastructure](https://github.com/ieasybooks/infrastructure).
The Worker has no public preview or workers.dev URLs.

[CI](.github/workflows/ci.yml) checks pull requests and main. After checks
pass, a push to main or manual run on main by AliOsm deploys through the
production environment. The vault supplies a token scoped to this Worker
using GitHub OIDC. The last step checks the production script against the
local build.

For a new Worker, build and deploy once with an authorized bootstrap token
before the infrastructure plan. After the infrastructure apply, store
`QR_WEB_DEPLOY_TOKEN` in the vault as described in the infrastructure README.

[Third-party licenses](public/third-party-licenses.txt) cover the QR encoder,
icons, and fonts.
