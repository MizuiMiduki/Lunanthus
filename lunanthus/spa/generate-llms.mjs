import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rawBaseUrl = process.argv[2] || process.env.SITE_URL || "";

if (!rawBaseUrl) {
    console.error("Usage: node lunanthus/spa/generate-llms.mjs <SITE_URL>");
    console.error("Example: node lunanthus/spa/generate-llms.mjs https://example.com");
    process.exit(1);
}

const baseUrl = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
const rootDir = process.cwd();
const outputPath = path.resolve(rootDir, "llms.txt");

/**
 * 文字列またはロケール別オブジェクトからテキストを解決する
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

const indexHtml = fs.existsSync(path.resolve(rootDir, "index.html"))
    ? fs.readFileSync(path.resolve(rootDir, "index.html"), "utf-8")
    : "";
const langMatch = indexHtml.match(/<html[^>]*\slang=["']([^"']+)["']/i);
const defaultLocale = langMatch ? langMatch[1] : "ja";

let siteName = "Lunanthus";
let siteDescription = "";
const manifestPath = path.resolve(rootDir, "lunanthus/pwa/manifest.json");
if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    if (typeof manifest.name === "string" && manifest.name) {
        siteName = manifest.name;
    }
    if (typeof manifest.description === "string" && manifest.description) {
        siteDescription = manifest.description;
    }
}

const routesModule = await import(pathToFileURL(path.resolve(rootDir, "lunanthus/routes.js")).href);
const routes = Array.isArray(routesModule.default) ? routesModule.default : [];

const pageLines = routes
    .filter(
        (route) =>
            route &&
            typeof route.path === "string" &&
            route.path !== "*" &&
            route.noindex !== true &&
            route.llms !== false
    )
    .map((route) => {
        const normalizedPath = route.path.replace(/^\/+/, "");
        const url = new URL(normalizedPath, baseUrl).href;
        const title = resolveLocalizedText(route.title, defaultLocale) || (route.path === "/" ? "Home" : route.path);
        const description = resolveLocalizedText(route.description, defaultLocale);
        return description ? `- [${title}](${url}): ${description}` : `- [${title}](${url})`;
    });

const lines = [`# ${siteName}`, ""];
if (siteDescription) {
    lines.push(`> ${siteDescription}`, "");
}
lines.push("## Pages", "", ...pageLines, "");

fs.writeFileSync(outputPath, lines.join("\n"), "utf-8");
console.log(`Generated ${outputPath} (${pageLines.length} pages)`);
