import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expandRoutes } from "./route-utils.mjs";

const rawBaseUrl = process.argv[2] || process.env.SITE_URL || "";
const outDirArg = process.argv[3] || process.env.OUT_DIR || "dist";

if (!rawBaseUrl) {
    console.error("Usage: node lunanthus/spa/prerender.mjs <SITE_URL> [OUT_DIR]");
    console.error("Example: node lunanthus/spa/prerender.mjs https://example.com dist");
    process.exit(1);
}

const baseUrl = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
const rootDir = process.cwd();
const outDir = path.resolve(rootDir, outDirArg);

/**
 * HTML 属性値向けに文字列をエスケープする
 *
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

/**
 * 文字列またはロケール別オブジェクトからデフォルトテキストを解決する
 *
 * @param {string | Record<string, string> | null | undefined} value
 * @param {string} locale
 * @returns {string | null}
 */
function resolveLocalizedText(value, locale) {
    if (typeof value === "string") {
        return value;
    }
    if (value && typeof value === "object") {
        if (typeof value[locale] === "string") {
            return value[locale];
        }
        const firstValue = Object.values(value).find((val) => typeof val === "string");
        return firstValue ?? null;
    }
    return null;
}

/**
 * ルートパスに対応する出力先 HTML ファイルパスを返す
 *
 * @param {string} routePath
 * @returns {string}
 */
function resolveOutputFile(routePath) {
    const cleaned = routePath.replace(/^\/+/, "");
    if (!cleaned) {
        return path.join(outDir, "index.html");
    }
    if (cleaned.endsWith(".html")) {
        return path.join(outDir, cleaned);
    }
    return path.join(outDir, cleaned, "index.html");
}

const indexTemplate = fs.readFileSync(path.resolve(rootDir, "index.html"), "utf-8");
const langMatch = indexTemplate.match(/<html[^>]*\slang=["']([^"']+)["']/i);
const defaultLocale = langMatch ? langMatch[1] : "ja";

let appName = "";
const manifestPath = path.resolve(rootDir, "lunanthus/pwa/manifest.json");
if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    if (typeof manifest.name === "string") {
        appName = manifest.name;
    }
}

const routesModule = await import(pathToFileURL(path.resolve(rootDir, "lunanthus/routes.js")).href);
const routes = Array.isArray(routesModule.default) ? routesModule.default : [];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// 静的アセット・設定ファイルを出力先へコピー
for (const entry of ["lunanthus", "pages", ".htaccess", "robots.txt", "sitemap.xml", "rss.xml", "llms.txt"]) {
    const src = path.resolve(rootDir, entry);
    if (fs.existsSync(src)) {
        fs.cpSync(src, path.join(outDir, entry), { recursive: true });
    }
}

let renderedCount = 0;

/**
 * 1ルート分のプリレンダ済み HTML を出力する
 *
 * @param {any} route
 * @param {string} outFile
 * @param {boolean} isNotFound
 */
function writePrerenderedRoute(route, outFile, isNotFound) {
    const pageFile = path.resolve(rootDir, String(route.file || "").replace(/^\/+/, ""));
    if (!fs.existsSync(pageFile)) {
        console.warn(`Skip ${route.path}: file not found (${route.file})`);
        return;
    }

    const pageHtml = fs.readFileSync(pageFile, "utf-8");
    const pageTitle = resolveLocalizedText(route.title, defaultLocale) || (isNotFound ? "404 Not Found" : null);
    const fullTitle = appName && pageTitle ? `${pageTitle} - ${appName}` : pageTitle || appName || "Lunanthus";
    const description = resolveLocalizedText(route.description, defaultLocale);
    const canonicalHref = isNotFound
        ? null
        : route.canonical
            ? new URL(route.canonical.replace(/^\/+/, ""), baseUrl).href
            : new URL(route.path.replace(/^\/+/, ""), baseUrl).href;
    const ogImageHref = route.ogImage ? new URL(route.ogImage.replace(/^\/+/, ""), baseUrl).href : null;

    const headTags = [
        `<meta property="og:type" content="website">`,
        `<meta property="og:title" content="${escapeHtml(fullTitle)}">`
    ];

    if (canonicalHref) {
        headTags.push(`<meta property="og:url" content="${escapeHtml(canonicalHref)}">`);
        headTags.push(`<link rel="canonical" href="${escapeHtml(canonicalHref)}">`);
    }
    if (description) {
        headTags.push(`<meta name="description" content="${escapeHtml(description)}">`);
        headTags.push(`<meta property="og:description" content="${escapeHtml(description)}">`);
    }
    if (ogImageHref) {
        headTags.push(`<meta property="og:image" content="${escapeHtml(ogImageHref)}">`);
    }
    if (isNotFound || route.noindex) {
        headTags.push(`<meta name="robots" content="noindex">`);
    }
    if (!isNotFound && route.alternates && typeof route.alternates === "object") {
        for (const [hreflang, altPath] of Object.entries(route.alternates)) {
            if (typeof altPath === "string" && altPath) {
                const altHref = new URL(altPath.replace(/^\/+/, ""), baseUrl).href;
                headTags.push(
                    `<link rel="alternate" hreflang="${escapeHtml(hreflang)}" href="${escapeHtml(altHref)}" data-lunanthus-seo="alternate">`
                );
            }
        }
    }
    if (route.jsonLd) {
        headTags.push(
            `<script type="application/ld+json" data-lunanthus-seo="jsonld">${JSON.stringify(route.jsonLd)}</script>`
        );
    }
    if (route.style) {
        headTags.push(
            `<link rel="stylesheet" href="${escapeHtml(route.style)}" type="text/css" title="Style">`
        );
    }

    let html = indexTemplate
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(fullTitle)}</title>`)
        .replace(/<(div|main)\s+id=["']app["'][^>]*>[\s\S]*?<\/\1>/i, `<$1 id="app">${pageHtml}</$1>`)
        .replace(/<\/head>/i, `    ${headTags.join("\n    ")}\n</head>`);

    if (route.script) {
        const scriptTag = `<script src="${escapeHtml(route.script)}" type="module" charset="UTF-8"></script>`;
        html = html.replace(/<\/body>/i, `    ${scriptTag}\n</body>`);
    }

    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, html, "utf-8");
    renderedCount += 1;
}

const targetRoutes = expandRoutes(routes, (route) => route.prerender !== false);
for (const route of targetRoutes) {
    writePrerenderedRoute(route, resolveOutputFile(route.path), false);
}

const notFoundRoute = routes.find((route) => route && route.path === "*" && route.prerender !== false && route.file);
if (notFoundRoute) {
    writePrerenderedRoute(notFoundRoute, path.join(outDir, "404.html"), true);
}

console.log(`Prerendered ${renderedCount} pages into ${outDir}`);
