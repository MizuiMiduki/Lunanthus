import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rawBaseUrl = process.argv[2] || process.env.SITE_URL || "";

if (!rawBaseUrl) {
    console.error("Usage: node lunanthus/spa/generate-sitemap.mjs <SITE_URL>");
    console.error("Example: node lunanthus/spa/generate-sitemap.mjs https://example.com");
    process.exit(1);
}

const baseUrl = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
const rootDir = process.cwd();
const routesPath = path.resolve(rootDir, "lunanthus/routes.js");
const outputPath = path.resolve(rootDir, "sitemap.xml");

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
 * 対象 HTML ファイルの最終更新日（YYYY-MM-DD）を取得する
 *
 * @param {string | undefined} filePath
 * @returns {string}
 */
function getLastMod(filePath) {
    if (filePath) {
        const resolved = path.resolve(rootDir, filePath.replace(/^\/+/, ""));
        if (fs.existsSync(resolved)) {
            return fs.statSync(resolved).mtime.toISOString().slice(0, 10);
        }
    }
    return new Date().toISOString().slice(0, 10);
}

const routesModule = await import(pathToFileURL(routesPath).href);
const routes = Array.isArray(routesModule.default) ? routesModule.default : [];

const targetRoutes = routes.filter(
    (route) =>
        route &&
        typeof route.path === "string" &&
        route.path !== "*" &&
        route.sitemap !== false &&
        route.noindex !== true
);

const hasAlternates = targetRoutes.some(
    (route) => route.alternates && typeof route.alternates === "object" && Object.keys(route.alternates).length > 0
);

const urlEntries = targetRoutes.map((route) => {
    const normalizedPath = route.path.replace(/^\/+/, "");
    const loc = new URL(normalizedPath, baseUrl).href;
    const lastmod = getLastMod(route.file);

    const lines = [
        "  <url>",
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`
    ];

    if (typeof route.changefreq === "string" && route.changefreq) {
        lines.push(`    <changefreq>${escapeXml(route.changefreq)}</changefreq>`);
    }

    if (typeof route.priority === "number" || typeof route.priority === "string") {
        lines.push(`    <priority>${escapeXml(String(route.priority))}</priority>`);
    }

    if (route.alternates && typeof route.alternates === "object") {
        for (const [hreflang, altPath] of Object.entries(route.alternates)) {
            if (typeof altPath !== "string" || !altPath) {
                continue;
            }
            const altHref = new URL(altPath.replace(/^\/+/, ""), baseUrl).href;
            lines.push(`    <xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(altHref)}" />`);
        }
    }

    lines.push("  </url>");
    return lines.join("\n");
});

const urlsetOpen = hasAlternates
    ? '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
    : '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';

const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    urlsetOpen,
    ...urlEntries,
    "</urlset>",
    ""
].join("\n");

fs.writeFileSync(outputPath, xml, "utf-8");
console.log(`Generated ${outputPath} (${urlEntries.length} URLs)`);
