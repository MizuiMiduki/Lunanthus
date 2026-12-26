# AGENTS.md

This repository is **Lunanthus**, a lightweight Vanilla JS + jQuery framework and project template for PWA + SPA websites.

## Architecture & File Boundaries

- **User-editable files** (safe for site customization):
  - `index.html`: Base HTML shell (`<main id="app">`).
  - `lunanthus/routes.js`: Route definitions array.
  - `lunanthus/pwa/manifest.json`: PWA metadata and app version.
  - `pages/`: Page HTML, ES module scripts, and stylesheets.
  - `robots.txt`, `llms.txt`: Crawler and LLM guidance files.
- **Framework core files** (overwritten when running `bash lunanthus/about/lunanthus_update.sh`):
  - `lunanthus/router.js`
  - `lunanthus/spa/` (`spa.js`, `i18n.js`, `router-core.mjs`, `route-utils.mjs`, `dev-server.mjs`, `new-page.mjs`, `bump-version.mjs`, `doctor.mjs`, `generate-sitemap.mjs`, `generate-rss.mjs`, `prerender.mjs`, `generate-llms.mjs`, `indexnow.mjs`)
  - `lunanthus/pwa/sw.js`
  - `lunanthus/about/lunanthus_about.json`
  - Avoid modifying core files when building a site from this template unless intentionally customizing the framework.

## Route Definition (`lunanthus/routes.js`)

Each route object supports:
- `path`: `string` (use `"*"` for a custom 404 page; supports `:param` dynamic segments like `"/posts/:id"`)
- `file?`: `string` (HTML fragment path, e.g. `"/pages/html/home/home.html"`)
- `redirect?`: `string` (redirect target URL/path instead of rendering `file`)
- `title?`: `string | Record<string, string> | null` (supports localized map like `{ ja: "...", en: "..." }`)
- `description?`: `string | Record<string, string> | null`
- `script?`: `string` (loaded as `<script type="module">`)
- `style?`: `string | null` (`null` preserves current styles; omitted removes page stylesheets)
- `ogImage?`, `canonical?`, `noindex?`, `seo?`, `alternates?`, `jsonLd?`, `changefreq?`, `priority?`, `sitemap?`, `prerender?`, `llms?`, `indexnow?`

## Commands

- `npm run dev`: Start the built-in Node SPA development server (`http://localhost:4173/`).
- `npm test`: Run `node --test` (validates `routes.js`, file existence, `i18n.js`, and CLI generators).
- `npm run new-page -- /contact [--with-js] [--with-css] [--title="Contact"]`: Scaffold a new page under `pages/`.
- `npm run type-check`: Run `tsc --noEmit` (`tsconfig.json` enforces `checkJs: true` and `strict: true` on all `.js` files).
- `npm run sitemap -- https://example.com`: Generate `sitemap.xml` from `lunanthus/routes.js`.
- `npm run rss -- https://example.com`: Generate `rss.xml` (RSS 2.0) from `lunanthus/routes.js`.
- `npm run llms -- https://example.com`: Generate `llms.txt` from `lunanthus/routes.js` and `manifest.json`.
- `npm run prerender -- https://example.com`: Generate static prerendered HTML pages into `dist/`.
- `npm run indexnow -- https://example.com <KEY> [--write-key] [--dry-run]`: Optionally submit route URLs to IndexNow.
- `npm run doctor`: Validate `index.html`, `routes.js`, `manifest.json`, and project health.
- `npm run version:bump -- 1.9.0`: Bump framework version across `router.js`, `index.html`, `manifest.json`, and `lunanthus_about.json`.

## Conventions & CI Rules

- **Trailing newline**: Every `.js`, `.jsx`, `.ts`, `.tsx`, `.css`, `.scss`, and `.html` file must end with a newline (`\n`).
- **Type safety**: Use JSDoc annotations in `.js` files so `npm run type-check` passes with `strict: true`.
- **No build step required**: Keep runtime code in `lunanthus/` and `pages/` compatible with direct browser execution without bundling.
