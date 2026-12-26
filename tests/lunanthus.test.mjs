import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();

test("routes.js: 定義されたすべてのルートが有効で参照ファイルが実在する", async () => {
    const routesMod = await import(pathToFileURL(path.join(rootDir, "lunanthus/routes.js")).href);
    const routes = routesMod.default;

    assert.ok(Array.isArray(routes) && routes.length > 0, "routes.js must export a non-empty array");

    const seenPaths = new Set();
    for (const route of routes) {
        assert.equal(typeof route.path, "string", "route.path must be a string");
        assert.ok(route.path === "*" || route.path.startsWith("/"), `route.path must start with '/' or be '*': ${route.path}`);
        assert.ok(!seenPaths.has(route.path), `Duplicate route path found: ${route.path}`);
        seenPaths.add(route.path);

        assert.equal(typeof route.file, "string", `route.file must be a string for ${route.path}`);
        const htmlFile = path.join(rootDir, route.file.replace(/^\/+/, ""));
        assert.ok(fs.existsSync(htmlFile), `Missing HTML file for ${route.path}: ${route.file}`);

        if (route.script) {
            const scriptFile = path.join(rootDir, route.script.replace(/^\/+/, ""));
            assert.ok(fs.existsSync(scriptFile), `Missing script file for ${route.path}: ${route.script}`);
        }
        if (typeof route.style === "string") {
            const styleFile = path.join(rootDir, route.style.replace(/^\/+/, ""));
            assert.ok(fs.existsSync(styleFile), `Missing style file for ${route.path}: ${route.style}`);
        }
    }
});

test("version: manifest.json と lunanthus_about.json のバージョンが一致している", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "lunanthus/pwa/manifest.json"), "utf-8"));
    const about = JSON.parse(fs.readFileSync(path.join(rootDir, "lunanthus/about/lunanthus_about.json"), "utf-8"));

    assert.equal(typeof manifest.version, "string");
    assert.equal(manifest.version, about.version, "manifest.json and lunanthus_about.json versions must match");
});

test("i18n.js: 辞書登録・キー翻訳・プレースホルダ置換・フォールバックが動作する", async () => {
    const i18n = await import(pathToFileURL(path.join(rootDir, "lunanthus/spa/i18n.js")).href);

    i18n.setFallbackLocale("ja");
    i18n.registerMessages({
        ja: { greeting: "こんにちは、{{name}}さん", onlyJa: "日本語のみ" },
        en: { greeting: "Hello, {{name}}!" }
    });

    i18n.setLocale("en");
    assert.equal(i18n.getLocale(), "en");
    assert.equal(i18n.t("greeting", { name: "Lunanthus" }), "Hello, Lunanthus!");
    assert.equal(i18n.t("onlyJa"), "日本語のみ");
    assert.equal(i18n.t("missing.key", "fallback"), "fallback");

    i18n.setLocale("ja");
    assert.equal(i18n.t("greeting", { name: "Lunanthus" }), "こんにちは、Lunanthusさん");
});

test("CLI scripts: sitemap / llms / prerender / indexnow が正常に実行できる", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lunanthus-test-"));
    try {
        for (const entry of ["index.html", "lunanthus", "pages", ".htaccess", "robots.txt"]) {
            const src = path.join(rootDir, entry);
            if (fs.existsSync(src)) {
                fs.cpSync(src, path.join(tmpDir, entry), { recursive: true });
            }
        }

        const siteUrl = "https://example.com";

        execFileSync(process.execPath, ["lunanthus/spa/generate-sitemap.mjs", siteUrl], { cwd: tmpDir });
        const sitemap = fs.readFileSync(path.join(tmpDir, "sitemap.xml"), "utf-8");
        assert.ok(sitemap.includes("<loc>https://example.com/</loc>"));
        assert.ok(sitemap.includes("<loc>https://example.com/about</loc>"));

        execFileSync(process.execPath, ["lunanthus/spa/generate-rss.mjs", siteUrl], { cwd: tmpDir });
        const rss = fs.readFileSync(path.join(tmpDir, "rss.xml"), "utf-8");
        assert.ok(rss.includes('<rss version="2.0">'));
        assert.ok(rss.includes("<link>https://example.com/about</link>"));

        execFileSync(process.execPath, ["lunanthus/spa/generate-llms.mjs", siteUrl], { cwd: tmpDir });
        const llms = fs.readFileSync(path.join(tmpDir, "llms.txt"), "utf-8");
        assert.ok(llms.includes("https://example.com/"));
        assert.ok(llms.includes("https://example.com/about"));

        execFileSync(process.execPath, ["lunanthus/spa/prerender.mjs", siteUrl, "dist"], { cwd: tmpDir });
        const aboutHtml = fs.readFileSync(path.join(tmpDir, "dist/about/index.html"), "utf-8");
        assert.ok(aboutHtml.includes('<main id="app"><h1>About</h1>'));
        assert.ok(aboutHtml.includes('<link rel="canonical" href="https://example.com/about">'));

        const dryRunOut = execFileSync(
            process.execPath,
            ["lunanthus/spa/indexnow.mjs", siteUrl, "test-key-1234", "--dry-run"],
            { cwd: tmpDir, encoding: "utf-8" }
        );
        assert.ok(dryRunOut.includes('"host": "example.com"'));
        assert.ok(dryRunOut.includes('"https://example.com/about"'));

        execFileSync(
            process.execPath,
            ["lunanthus/spa/new-page.mjs", "/contact", "--with-js", "--with-css", "--title=Contact"],
            { cwd: tmpDir }
        );
        assert.ok(fs.existsSync(path.join(tmpDir, "pages/html/contact/contact.html")));
        assert.ok(fs.existsSync(path.join(tmpDir, "pages/js/contact/index.js")));
        assert.ok(fs.existsSync(path.join(tmpDir, "pages/css/contact/style.css")));

        execFileSync(process.execPath, ["lunanthus/spa/bump-version.mjs", "9.9.9"], { cwd: tmpDir });
        const bumpedManifest = JSON.parse(fs.readFileSync(path.join(tmpDir, "lunanthus/pwa/manifest.json"), "utf-8"));
        const bumpedAbout = JSON.parse(fs.readFileSync(path.join(tmpDir, "lunanthus/about/lunanthus_about.json"), "utf-8"));
        assert.equal(bumpedManifest.version, "9.9.9");
        assert.equal(bumpedAbout.version, "9.9.9");
        assert.ok(fs.readFileSync(path.join(tmpDir, "lunanthus/router.js"), "utf-8").includes('LUNANTHUS_VERSION = "9.9.9"'));
        assert.ok(fs.readFileSync(path.join(tmpDir, "index.html"), "utf-8").includes('content="Lunanthus 9.9.9"'));

        const doctorOut = execFileSync(process.execPath, ["lunanthus/spa/doctor.mjs"], {
            cwd: tmpDir,
            encoding: "utf-8"
        });
        assert.ok(doctorOut.includes("0 errors"));
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test("route-utils.mjs: 動的ルート(:param)の paths 展開と redirect 除外が動作する", async () => {
    const { expandRoutes } = await import(pathToFileURL(path.join(rootDir, "lunanthus/spa/route-utils.mjs")).href);
    const expanded = expandRoutes([
        { path: "/", file: "/pages/html/home/home.html" },
        { path: "/old", redirect: "/about" },
        { path: "/posts/:id", file: "/pages/html/post.html", paths: ["/posts/1", "/posts/2"] },
        { path: "/users/:id", file: "/pages/html/user.html" },
        { path: "*", file: "/pages/html/404.html" }
    ]);

    assert.deepEqual(
        expanded.map((r) => r.path),
        ["/", "/posts/1", "/posts/2"]
    );
});

test("spa.js: getQueryParams と getParams が安全に動作する", async () => {
    const spa = await import(pathToFileURL(path.join(rootDir, "lunanthus/spa/spa.js")).href);
    assert.deepEqual(spa.getQueryParams("?tab=docs&lang=ja"), { tab: "docs", lang: "ja" });
    assert.deepEqual(spa.getParams(), {});
});

test("prerender.mjs: カスタム404(*)ルートがある場合に404.htmlを生成する", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lunanthus-404-test-"));
    try {
        for (const entry of ["index.html", "lunanthus", "pages"]) {
            fs.cpSync(path.join(rootDir, entry), path.join(tmpDir, entry), { recursive: true });
        }
        fs.writeFileSync(path.join(tmpDir, "pages/html/404.html"), "<h1>Custom 404</h1>\n", "utf-8");
        fs.writeFileSync(
            path.join(tmpDir, "lunanthus/routes.js"),
            'export default [\n  { path: "/", file: "/pages/html/home/home.html" },\n  { path: "*", title: "Not Found", file: "/pages/html/404.html" }\n];\n',
            "utf-8"
        );
        execFileSync(process.execPath, ["lunanthus/spa/prerender.mjs", "https://example.com", "dist"], { cwd: tmpDir });
        const notFoundHtml = fs.readFileSync(path.join(tmpDir, "dist/404.html"), "utf-8");
        assert.ok(notFoundHtml.includes("<main id=\"app\"><h1>Custom 404</h1>"));
        assert.ok(notFoundHtml.includes('<meta name="robots" content="noindex">'));
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test("router-core.mjs: パス正規化・動的ルート解決・多言語テキスト解決が動作する", async () => {
    const core = await import(pathToFileURL(path.join(rootDir, "lunanthus/spa/router-core.mjs")).href);

    assert.equal(core.normalizePath("/"), "/");
    assert.equal(core.normalizePath("/about/"), "/about");
    assert.equal(core.normalizePath("/docs/guide///"), "/docs/guide");

    const sampleRoutes = [
        { path: "/", title: "Home" },
        { path: "/posts/:id", title: "Post" },
        { path: "/posts/featured", title: "Featured" },
        { path: "*", title: "404" }
    ];

    const exact = core.resolveRoutes(sampleRoutes, "/posts/featured/");
    assert.equal(exact.matchedRoute?.title, "Featured");
    assert.deepEqual(exact.params, {});

    const dynamic = core.resolveRoutes(sampleRoutes, "/posts/hello%20world/");
    assert.equal(dynamic.matchedRoute?.title, "Post");
    assert.deepEqual(dynamic.params, { id: "hello world" });

    const notFound = core.resolveRoutes(sampleRoutes, "/unknown");
    assert.equal(notFound.matchedRoute, undefined);
    assert.equal(notFound.notFoundRoute?.title, "404");

    assert.equal(core.resolveLocalizedText({ ja: "概要", en: "About" }, "en-US"), "About");
    assert.equal(core.resolveLocalizedText({ ja: "概要" }, "fr"), "概要");
    assert.equal(core.appendVersionQuery("/a.js", "1.11.0"), "/a.js?v=1.11.0");
    assert.equal(core.appendVersionQuery("/a.js?foo=1", "1.11.0"), "/a.js?foo=1&v=1.11.0");
});
