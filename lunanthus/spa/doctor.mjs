import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();
let errors = 0;
let warnings = 0;

const ok = (msg) => console.log(`[OK] ${msg}`);
const warn = (msg) => {
    warnings += 1;
    console.warn(`[WARN] ${msg}`);
};
const fail = (msg) => {
    errors += 1;
    console.error(`[ERROR] ${msg}`);
};

// 1. index.html チェック
const indexPath = path.join(rootDir, "index.html");
if (!fs.existsSync(indexPath)) {
    fail("index.html が見つかりません");
} else {
    const html = fs.readFileSync(indexPath, "utf-8");
    if (!/<(div|main)[^>]*\sid=["']app["']/i.test(html)) {
        fail('index.html に id="app" の要素がありません');
    } else {
        ok('index.html に id="app" を確認');
    }
    if (!/router\.js/i.test(html)) {
        fail("index.html で router.js が読み込まれていません");
    } else {
        ok("index.html で router.js の読み込みを確認");
    }
    if (!/manifest\.json/i.test(html)) {
        warn("index.html に manifest.json のリンクがありません");
    }
}

// 2. PWA manifest.json & アイコンチェック
const manifestPath = path.join(rootDir, "lunanthus/pwa/manifest.json");
let manifestVersion = null;
if (!fs.existsSync(manifestPath)) {
    fail("lunanthus/pwa/manifest.json が見つかりません");
} else {
    try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
        manifestVersion = typeof manifest.version === "string" ? manifest.version : null;
        if (Array.isArray(manifest.icons)) {
            for (const icon of manifest.icons) {
                if (icon && typeof icon.src === "string") {
                    const iconFile = path.resolve(path.dirname(manifestPath), icon.src);
                    if (!fs.existsSync(iconFile)) {
                        fail(`manifest.json のアイコンが存在しません: ${icon.src}`);
                    }
                }
            }
        }
        ok("lunanthus/pwa/manifest.json の構文とアイコンを確認");
    } catch (error) {
        fail(`lunanthus/pwa/manifest.json の解析に失敗しました: ${error}`);
    }
}

// 3. バージョン整合性チェック
const aboutPath = path.join(rootDir, "lunanthus/about/lunanthus_about.json");
const routerPath = path.join(rootDir, "lunanthus/router.js");
let aboutVersion = null;
let routerVersion = null;
if (fs.existsSync(aboutPath)) {
    try {
        aboutVersion = JSON.parse(fs.readFileSync(aboutPath, "utf-8")).version || null;
    } catch (error) {
        fail("lunanthus_about.json の解析に失敗しました");
    }
}
if (fs.existsSync(routerPath)) {
    const match = fs.readFileSync(routerPath, "utf-8").match(/const LUNANTHUS_VERSION = "([^"]+)";/);
    routerVersion = match ? match[1] : null;
}
if (aboutVersion && manifestVersion && aboutVersion !== manifestVersion) {
    warn(`バージョン不一致: lunanthus_about.json (${aboutVersion}) vs manifest.json (${manifestVersion})`);
} else if (aboutVersion && routerVersion && aboutVersion !== routerVersion) {
    warn(`バージョン不一致: lunanthus_about.json (${aboutVersion}) vs router.js (${routerVersion})`);
} else if (aboutVersion) {
    ok(`バージョン整合性を確認 (${aboutVersion})`);
}

// 4. routes.js チェック
const routesPath = path.join(rootDir, "lunanthus/routes.js");
if (!fs.existsSync(routesPath)) {
    fail("lunanthus/routes.js が見つかりません");
} else {
    const routesMod = await import(pathToFileURL(routesPath).href);
    const routes = routesMod.default;
    if (!Array.isArray(routes)) {
        fail("lunanthus/routes.js は配列を default export する必要があります");
    } else {
        const seen = new Set();
        for (const route of routes) {
            if (!route || typeof route.path !== "string") {
                fail("routes.js に path が不正なエントリがあります");
                continue;
            }
            if (route.path !== "*" && !route.path.startsWith("/")) {
                fail(`route.path は "/" で始まる必要があります: ${route.path}`);
            }
            if (seen.has(route.path)) {
                fail(`route.path が重複しています: ${route.path}`);
            }
            seen.add(route.path);

            if (typeof route.redirect === "string" && route.redirect) {
                continue;
            }
            if (typeof route.file !== "string" || !fs.existsSync(path.join(rootDir, route.file.replace(/^\/+/, "")))) {
                fail(`HTML ファイルが見つかりません (${route.path}): ${route.file}`);
            }
            if (route.script && !fs.existsSync(path.join(rootDir, route.script.replace(/^\/+/, "")))) {
                fail(`script ファイルが見つかりません (${route.path}): ${route.script}`);
            }
            if (typeof route.style === "string" && !fs.existsSync(path.join(rootDir, route.style.replace(/^\/+/, "")))) {
                fail(`style ファイルが見つかりません (${route.path}): ${route.style}`);
            }
        }
        ok(`lunanthus/routes.js (${routes.length} ルート) の整合性を確認`);
    }
}

// 5. 推奨ファイルチェック
for (const optionalFile of [".htaccess", "robots.txt", "lunanthus/pwa/sw.js"]) {
    if (fs.existsSync(path.join(rootDir, optionalFile))) {
        ok(`${optionalFile} を確認`);
    } else {
        warn(`${optionalFile} が見つかりません`);
    }
}

console.log(`\nDoctor summary: ${errors} errors, ${warnings} warnings`);
if (errors > 0) {
    process.exit(1);
}
