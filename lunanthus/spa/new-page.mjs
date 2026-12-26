import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith("--") && !arg.includes("=")));
const positional = args.filter((arg) => !arg.startsWith("--"));

const rawRoutePath = positional[0] || "";
if (!rawRoutePath) {
    console.error("Usage: node lunanthus/spa/new-page.mjs <ROUTE_PATH> [--with-js] [--with-css] [--title=TITLE]");
    console.error('Example: npm run new-page -- /contact --with-js --with-css --title="Contact"');
    process.exit(1);
}

const normalizedPath = `/${rawRoutePath.replace(/^\/+|\/+$/g, "")}`;
const slug = normalizedPath.replace(/^\/+/, "") || "home";
if (!/^[a-zA-Z0-9/_-]+$/.test(slug)) {
    console.error("Invalid route path: only alphanumeric characters, '/', '-', and '_' are allowed.");
    process.exit(1);
}

const titleArg = args.find((arg) => arg.startsWith("--title="));
const pageTitle = titleArg ? titleArg.slice("--title=".length) : slug.split("/").pop() || "Page";
const withJs = flags.has("--with-js");
const withCss = flags.has("--with-css");

const rootDir = process.cwd();
const fileName = slug.split("/").pop() || "index";
const htmlRelPath = `/pages/html/${slug}/${fileName}.html`;
const htmlAbsPath = path.resolve(rootDir, htmlRelPath.replace(/^\/+/, ""));

if (fs.existsSync(htmlAbsPath)) {
    console.error(`File already exists: ${htmlRelPath}`);
    process.exit(1);
}

fs.mkdirSync(path.dirname(htmlAbsPath), { recursive: true });
fs.writeFileSync(
    htmlAbsPath,
    `<h1>${pageTitle}</h1>\n<p>Welcome to ${pageTitle}.</p>\n<a href="/">Go to Home</a>\n`,
    "utf-8"
);
console.log(`Created: ${htmlRelPath}`);

/** @type {Record<string, unknown>} */
const routeEntry = {
    title: pageTitle,
    description: `${pageTitle} page`,
    path: normalizedPath,
    file: htmlRelPath
};

if (withJs) {
    const jsRelPath = `/pages/js/${slug}/index.js`;
    const jsAbsPath = path.resolve(rootDir, jsRelPath.replace(/^\/+/, ""));
    if (!fs.existsSync(jsAbsPath)) {
        fs.mkdirSync(path.dirname(jsAbsPath), { recursive: true });
        fs.writeFileSync(jsAbsPath, "export {};\n", "utf-8");
        console.log(`Created: ${jsRelPath}`);
    }
    routeEntry.script = jsRelPath;
}

if (withCss) {
    const cssRelPath = `/pages/css/${slug}/style.css`;
    const cssAbsPath = path.resolve(rootDir, cssRelPath.replace(/^\/+/, ""));
    if (!fs.existsSync(cssAbsPath)) {
        fs.mkdirSync(path.dirname(cssAbsPath), { recursive: true });
        fs.writeFileSync(cssAbsPath, `/* Styles for ${normalizedPath} */\n`, "utf-8");
        console.log(`Created: ${cssRelPath}`);
    }
    routeEntry.style = cssRelPath;
} else {
    routeEntry.style = null;
}

console.log("\nAdd this entry to lunanthus/routes.js:");
console.log(JSON.stringify(routeEntry, null, 4));
