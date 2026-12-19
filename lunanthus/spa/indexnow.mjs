import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--")));
const positional = args.filter((arg) => !arg.startsWith("--"));

const rawBaseUrl = positional[0] || process.env.SITE_URL || "";
const apiKey = positional[1] || process.env.INDEXNOW_KEY || "";
const endpointArg = args.find((arg) => arg.startsWith("--endpoint="));
const endpoint = endpointArg ? endpointArg.slice("--endpoint=".length) : "https://api.indexnow.org/indexnow";
const writeKeyFile = flags.has("--write-key");
const dryRun = flags.has("--dry-run");

if (!rawBaseUrl || !apiKey) {
    console.error("Usage: node lunanthus/spa/indexnow.mjs <SITE_URL> <INDEXNOW_KEY> [--write-key] [--dry-run]");
    console.error("Example: npm run indexnow -- https://example.com your-indexnow-key --write-key");
    process.exit(1);
}

if (!/^[a-zA-Z0-9-]{8,128}$/.test(apiKey)) {
    console.error("Invalid IndexNow key: must be 8-128 characters (a-z, A-Z, 0-9, -).");
    process.exit(1);
}

const baseUrl = rawBaseUrl.endsWith("/") ? rawBaseUrl : `${rawBaseUrl}/`;
const parsedBase = new URL(baseUrl);
const rootDir = process.cwd();

if (writeKeyFile) {
    const keyFilePath = path.resolve(rootDir, `${apiKey}.txt`);
    fs.writeFileSync(keyFilePath, `${apiKey}\n`, "utf-8");
    console.log(`Generated key file: ${keyFilePath}`);
}

const routesModule = await import(pathToFileURL(path.resolve(rootDir, "lunanthus/routes.js")).href);
const routes = Array.isArray(routesModule.default) ? routesModule.default : [];

const urlList = routes
    .filter(
        (route) =>
            route &&
            typeof route.path === "string" &&
            route.path !== "*" &&
            route.noindex !== true &&
            route.indexnow !== false
    )
    .map((route) => new URL(route.path.replace(/^\/+/, ""), baseUrl).href);

if (urlList.length === 0) {
    console.log("No URLs to submit.");
    process.exit(0);
}

const payload = {
    host: parsedBase.host,
    key: apiKey,
    keyLocation: new URL(`${apiKey}.txt`, baseUrl).href,
    urlList
};

if (dryRun) {
    console.log("Dry run payload:");
    console.log(JSON.stringify(payload, null, 2));
    process.exit(0);
}

const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload)
});

if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`IndexNow submission failed: ${response.status} ${response.statusText} ${body}`);
    process.exit(1);
}

console.log(`Submitted ${urlList.length} URLs to IndexNow (${response.status}).`);
