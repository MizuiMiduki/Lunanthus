import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expandRoutes } from "./route-utils.mjs";
import { resolveLocalizedText } from "./router-core.mjs";

const rawBaseUrl = process.argv[2] || process.env.SITE_URL || "";
const outArg = process.argv[3] || "rss.xml";

if (!rawBaseUrl) {
    console.error("Usage: node lunanthus/spa/generate-rss.mjs <SITE_URL> [OUT_FILE]");
    console.error("Example: npm run rss -- https://example.com");
    process.exit(1);
}

const baseUrl = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
const rootDir = process.cwd();
const outputPath = path.resolve(rootDir, outArg);

/**
 * XML 特殊文字をエスケープする
 *
 * @param {string} str
 * @returns {string}
 */
function escapeXml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

/**
 * 公開日時を RFC 822 形式で返す
 *
 * @param {any} route
 * @returns {string}
 */
function getPubDate(route) {
    const rawDate = route.pubDate || route.date;
    if (typeof rawDate === "string" || typeof rawDate === "number") {
        const parsed = new Date(rawDate);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toUTCString();
        }
    }
    if (route.file) {
        const filePath = path.resolve(rootDir, String(route.file).replace(/^\/+/, ""));
        if (fs.existsSync(filePath)) {
            return fs.statSync(filePath).mtime.toUTCString();
        }
    }
    return new Date().toUTCString();
}

const indexHtml = fs.existsSync(path.resolve(rootDir, "index.html"))
    ? fs.readFileSync(path.resolve(rootDir, "index.html"), "utf-8")
    : "";
const langMatch = indexHtml.match(/<html[^>]*\slang=["']([^"']+)["']/i);
const defaultLocale = langMatch ? langMatch[1] : "ja";

let siteTitle = "Lunanthus";
let siteDescription = "";
const manifestPath = path.resolve(rootDir, "lunanthus/pwa/manifest.json");
if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    if (typeof manifest.name === "string" && manifest.name) {
        siteTitle = manifest.name;
    }
    if (typeof manifest.description === "string" && manifest.description) {
        siteDescription = manifest.description;
    }
}

const routesModule = await import(pathToFileURL(path.resolve(rootDir, "lunanthus/routes.js")).href);
const routes = Array.isArray(routesModule.default) ? routesModule.default : [];

const items = expandRoutes(
    routes,
    (route) => route.noindex !== true && route.rss !== false
).map((route) => {
    const link = new URL(route.path.replace(/^\/+/, ""), baseUrl).href;
    const title = resolveLocalizedText(route.title, defaultLocale) || (route.path === "/" ? "Home" : route.path);
    const description = resolveLocalizedText(route.description, defaultLocale) || "";
    const pubDate = getPubDate(route);

    return [
        "    <item>",
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid>${escapeXml(link)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        description ? `      <description>${escapeXml(description)}</description>` : null,
        "    </item>"
    ]
        .filter(Boolean)
        .join("\n");
});

const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    "  <channel>",
    `    <title>${escapeXml(siteTitle)}</title>`,
    `    <link>${escapeXml(baseUrl)}</link>`,
    `    <description>${escapeXml(siteDescription || siteTitle)}</description>`,
    `    <language>${escapeXml(defaultLocale)}</language>`,
    ...items,
    "  </channel>",
    "</rss>",
    ""
].join("\n");

fs.writeFileSync(outputPath, xml, "utf-8");
console.log(`Generated ${outputPath} (${items.length} items)`);
