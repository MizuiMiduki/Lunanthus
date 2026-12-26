/**
 * @typedef {{
 *   title?: string | Record<string, string> | null;
 *   description?: string | Record<string, string> | null;
 *   ogImage?: string;
 *   canonical?: string;
 *   noindex?: boolean;
 *   seo?: boolean;
 *   alternates?: Record<string, string>;
 *   jsonLd?: Record<string, unknown> | Record<string, unknown>[];
 *   path: string;
 *   file: string;
 *   script?: string;
 *   style?: string | null;
 * }} LunanthusRoute
 */

const LUNANTHUS_VERSION = "1.7.0";

/** @type {HTMLScriptElement | null} */
const currentScriptEl =
    typeof document !== "undefined" && document.currentScript instanceof HTMLScriptElement
        ? document.currentScript
        : null;

/** @type {string | null} */
const currentScriptSrc = currentScriptEl ? currentScriptEl.src : null;

const enableSeo = currentScriptEl?.dataset.seo !== "false";
const enableI18n = currentScriptEl?.dataset.i18n !== "false";
const enableFocusManagement = currentScriptEl?.dataset.focus !== "false";

/** @type {Record<string, string>} */
let currentRouteParams = {};

/**
 * Wappalyzer 等がフレームワークとバージョンを検出できるようメタ情報を公開する
 */
const exposeLunanthusMetadata = () => {
    if (typeof window !== "undefined" && !Object.prototype.hasOwnProperty.call(window, "Lunanthus")) {
        const metadata = {};
        Object.defineProperties(metadata, {
            name: { value: "Lunanthus", enumerable: true },
            version: { value: LUNANTHUS_VERSION, enumerable: true },
            params: {
                get: () => ({ ...currentRouteParams }),
                enumerable: true
            }
        });
        Object.defineProperty(window, "Lunanthus", {
            value: Object.freeze(metadata),
            enumerable: true
        });
    }

    if (typeof document !== "undefined" && document.head && !document.querySelector('meta[name="generator"]')) {
        const meta = document.createElement("meta");
        meta.name = "generator";
        meta.content = `Lunanthus ${LUNANTHUS_VERSION}`;
        document.head.appendChild(meta);
    }
};

exposeLunanthusMetadata();

/**
 * router.js の設置場所を基準に相対パスを解決する（eval 実行環境にも対応）
 *
 * @param {string} relativePath
 * @param {string} fallbackPath
 * @returns {string}
 */
const resolveLunanthusUrl = (relativePath, fallbackPath) => {
    if (currentScriptSrc) {
        return new URL(relativePath, currentScriptSrc).href;
    }

    const scriptElement = Array.from(document.scripts).find(
        (script) => Boolean(script.src) && /\/router\.js(?:$|[?#])/.test(script.src)
    );
    if (scriptElement) {
        return new URL(relativePath, scriptElement.src).href;
    }

    return fallbackPath;
};

const routesPromise = import(resolveLunanthusUrl("./routes.js", "/lunanthus/routes.js"));

$(async function () {
    /** @type {{ default: LunanthusRoute[] }} */
    const routes = await routesPromise;
    /** @type {{ getLocale: () => string; applyTranslations: (root?: ParentNode) => void } | null} */
    let i18nModule = null;
    /** @type {Promise<{ getLocale: () => string; applyTranslations: (root?: ParentNode) => void } | null> | null} */
    let i18nLoadPromise = null;
    const $app = $("#app");

    /**
     * 必要な場合のみ i18n モジュールを遅延読み込みする
     *
     * @returns {Promise<{ getLocale: () => string; applyTranslations: (root?: ParentNode) => void } | null>}
     */
    const getI18nModule = async () => {
        if (!enableI18n) {
            return null;
        }
        if (i18nModule) {
            return i18nModule;
        }
        if (!i18nLoadPromise) {
            i18nLoadPromise = import(resolveLunanthusUrl("./spa/i18n.js", "/lunanthus/spa/i18n.js"))
                .then((mod) => {
                    i18nModule = mod;
                    return mod;
                })
                .catch(() => null);
        }
        return i18nLoadPromise;
    };

    /** @type {{ name: string; version: string } | null} */
    let cachedManifestInfo = null;
    let currentRenderId = 0;
    let hasNavigatedOnce = false;
    const defaultDescription =
        typeof document !== "undefined"
            ? document.head.querySelector('meta[name="description"]')?.getAttribute("content") ?? null
            : null;

    /**
     * 現在のロケールを取得する
     *
     * @returns {string}
     */
    const getCurrentLocale = () => {
        if (i18nModule) {
            return i18nModule.getLocale();
        }
        try {
            const saved = localStorage.getItem("lunanthus:locale");
            if (saved) {
                return saved;
            }
        } catch (error) {
            // ストレージ無効環境は無視
        }
        if (typeof document !== "undefined" && document.documentElement.lang) {
            return document.documentElement.lang;
        }
        if (typeof navigator !== "undefined" && navigator.language) {
            return navigator.language;
        }
        return "ja";
    };

    /**
     * 文字列またはロケール別オブジェクトからテキストを解決する
     *
     * @param {string | Record<string, string> | null | undefined} value
     * @param {string} locale
     * @returns {string | null}
     */
    const resolveLocalizedText = (value, locale) => {
        if (typeof value === "string") {
            return value;
        }
        if (value && typeof value === "object") {
            const baseLocale = locale.split(/[-_]/)[0];
            if (typeof value[locale] === "string") {
                return value[locale];
            }
            if (typeof value[baseLocale] === "string") {
                return value[baseLocale];
            }
            const firstValue = Object.values(value).find((val) => typeof val === "string");
            return firstValue ?? null;
        }
        return null;
    };

    /**
     * manifest.json からアプリ名とバージョンを取得する（初回取得後はキャッシュ）
     *
     * @returns {Promise<{ name: string; version: string }>}
     */
    const getManifestInfo = async () => {
        if (cachedManifestInfo !== null) {
            return cachedManifestInfo;
        }

        try {
            const manifestUrl = resolveLunanthusUrl("./pwa/manifest.json", "/lunanthus/pwa/manifest.json");
            const manifest = await fetch(manifestUrl);
            const manifestData = await manifest.json();
            const info = {
                name: typeof manifestData.name === "string" ? manifestData.name : "",
                version:
                    typeof manifestData.version === "string" && manifestData.version
                        ? manifestData.version
                        : LUNANTHUS_VERSION
            };
            cachedManifestInfo = info;
            return info;
        } catch (error) {
            // 取得失敗時はフォールバック値を返す
        }

        return { name: "", version: LUNANTHUS_VERSION };
    };

    /**
     * ページタイトルと履歴エントリのタイトルを更新する
     *
     * @param {string | null | undefined} pageTitle
     * @param {string} appName
     */
    const updatePageTitle = (pageTitle, appName) => {
        if (appName && pageTitle) {
            document.title = `${pageTitle} - ${appName}`;
        } else if (pageTitle) {
            document.title = pageTitle;
        } else if (appName) {
            document.title = appName;
        }

        history.replaceState(history.state, document.title, location.href);
    };

    /**
     * meta タグを更新または削除する
     *
     * @param {"name" | "property"} attrName
     * @param {string} key
     * @param {string | null} content
     */
    const upsertMetaTag = (attrName, key, content) => {
        const selector = `meta[${attrName}="${key}"]`;
        const existing = document.head.querySelector(selector);

        if (!content) {
            existing?.remove();
            return;
        }

        if (existing) {
            existing.setAttribute("content", content);
            return;
        }

        const meta = document.createElement("meta");
        meta.setAttribute(attrName, key);
        meta.setAttribute("content", content);
        document.head.appendChild(meta);
    };

    /**
     * SEO 用メタタグ（description / canonical / OGP / noindex / hreflang / JSON-LD）を更新する
     *
     * @param {LunanthusRoute | null} route
     * @param {string} appName
     * @param {boolean} isNotFound
     * @param {string} locale
     */
    const updateSeoTags = (route, appName, isNotFound, locale) => {
        const pageTitle = route ? resolveLocalizedText(route.title, locale) : "404 Not Found";
        const fullTitle =
            appName && pageTitle ? `${pageTitle} - ${appName}` : pageTitle || appName || document.title;

        const description =
            route && route.description !== undefined
                ? resolveLocalizedText(route.description, locale)
                : isNotFound
                    ? null
                    : defaultDescription;
        const canonicalHref =
            route && route.canonical
                ? new URL(route.canonical, location.origin).href
                : `${location.origin}${location.pathname}`;
        const ogImageHref = route && route.ogImage ? new URL(route.ogImage, location.origin).href : null;
        const shouldNoindex = isNotFound || Boolean(route && route.noindex);

        upsertMetaTag("name", "description", description);
        upsertMetaTag("name", "robots", shouldNoindex ? "noindex" : null);
        upsertMetaTag("property", "og:type", "website");
        upsertMetaTag("property", "og:title", fullTitle);
        upsertMetaTag("property", "og:description", description);
        upsertMetaTag("property", "og:url", canonicalHref);
        upsertMetaTag("property", "og:image", ogImageHref);

        // canonical
        const existingCanonical = document.head.querySelector('link[rel="canonical"]');
        if (isNotFound) {
            existingCanonical?.remove();
        } else if (existingCanonical) {
            existingCanonical.setAttribute("href", canonicalHref);
        } else {
            const link = document.createElement("link");
            link.rel = "canonical";
            link.href = canonicalHref;
            document.head.appendChild(link);
        }

        // hreflang alternates
        document.head.querySelectorAll('link[rel="alternate"][data-lunanthus-seo="alternate"]').forEach((el) => el.remove());
        if (route && route.alternates && typeof route.alternates === "object") {
            for (const [hreflang, altPath] of Object.entries(route.alternates)) {
                if (typeof altPath !== "string" || !altPath) {
                    continue;
                }
                const link = document.createElement("link");
                link.rel = "alternate";
                link.hreflang = hreflang;
                link.href = new URL(altPath, location.origin).href;
                link.setAttribute("data-lunanthus-seo", "alternate");
                document.head.appendChild(link);
            }
        }

        // JSON-LD
        document.head.querySelectorAll('script[type="application/ld+json"][data-lunanthus-seo="jsonld"]').forEach((el) => el.remove());
        if (route && route.jsonLd) {
            const script = document.createElement("script");
            script.type = "application/ld+json";
            script.setAttribute("data-lunanthus-seo", "jsonld");
            script.textContent = JSON.stringify(route.jsonLd);
            document.head.appendChild(script);
        }
    };

    /**
     * アセット URL にバージョンベースのキャッシュバスターを付与する
     *
     * @param {string} assetPath
     * @param {string} version
     * @returns {string}
     */
    const appendVersionQuery = (assetPath, version) => {
        const sep = assetPath.includes("?") ? "&" : "?";
        return `${assetPath}${sep}v=${encodeURIComponent(version)}`;
    };

    /**
     * スクリプトの動的読み込み（type="module" 対応・jQuery の同期 XHR を回避）
     *
     * @param {string | undefined} scriptPath
     * @param {string} version
     */
    const updatePageScript = (scriptPath, version) => {
        document.querySelectorAll("script[type='module']").forEach((el) => el.remove());

        if (!scriptPath) {
            return;
        }

        const script = document.createElement("script");
        script.src = appendVersionQuery(scriptPath, version);
        script.type = "module";
        script.charset = "UTF-8";
        document.body.appendChild(script);
    };

    /**
     * HTML を #app に挿入し、埋め込み <script> を同期 XHR なしで実行する
     *
     * @param {string} html
     */
    const renderHtmlIntoApp = (html) => {
        const container = $app[0];
        if (!container) {
            return;
        }
        container.innerHTML = html;
        container.querySelectorAll("script").forEach((oldScript) => {
            const newScript = document.createElement("script");
            for (const attr of Array.from(oldScript.attributes)) {
                newScript.setAttribute(attr.name, attr.value);
            }
            newScript.textContent = oldScript.textContent;
            oldScript.replaceWith(newScript);
        });
    };

    /**
     * スタイルシートの動的読み込み（title="Style" で識別）
     *
     * @param {string | null | undefined} stylePath
     * @param {string} version
     */
    const updatePageStyle = (stylePath, version) => {
        $("link[rel='stylesheet'][title='Style']").remove();

        if (stylePath === null) {
            // 明示的にスタイルシートが無い場合は何もしない
            return;
        }

        if (stylePath) {
            const $style = $("<link>").attr({
                rel: "stylesheet",
                href: appendVersionQuery(stylePath, version),
                type: "text/css",
                title: "Style"
            });
            $("head").append($style);
        } else {
            // route.style が無い場合はすべてのstylesheetを削除
            $("link[rel='stylesheet']").remove();
        }
    };

    /**
     * パス末尾のスラッシュを正規化する（"/" 以外）
     *
     * @param {string} pathname
     * @returns {string}
     */
    const normalizePath = (pathname) => {
        if (!pathname || pathname === "/") {
            return "/";
        }
        return pathname.replace(/\/+$/, "") || "/";
    };

    /**
     * 動的ルートパターン（例: /posts/:id）を実パスにマッチしパラメータを抽出する
     *
     * @param {string} routePath
     * @param {string} actualPath
     * @returns {Record<string, string> | null}
     */
    const matchRoutePattern = (routePath, actualPath) => {
        const patternParts = normalizePath(routePath).split("/").filter(Boolean);
        const actualParts = normalizePath(actualPath).split("/").filter(Boolean);

        if (patternParts.length !== actualParts.length) {
            return null;
        }

        /** @type {Record<string, string>} */
        const params = {};
        for (let i = 0; i < patternParts.length; i += 1) {
            const patternPart = patternParts[i];
            const actualPart = actualParts[i];
            if (patternPart.startsWith(":") && patternPart.length > 1) {
                const key = patternPart.slice(1);
                try {
                    params[key] = decodeURIComponent(actualPart);
                } catch (error) {
                    params[key] = actualPart;
                }
            } else if (patternPart !== actualPart) {
                return null;
            }
        }
        return params;
    };

    /**
     * パスに一致するルートと 404 ルートを解決する（完全一致優先、次に :param 動的ルート）
     *
     * @param {string} pathname
     * @returns {{ matchedRoute: LunanthusRoute | undefined; notFoundRoute: LunanthusRoute | undefined; params: Record<string, string> }}
     */
    const resolveRoutes = (pathname) => {
        const normalized = normalizePath(pathname);
        const notFoundRoute = routes.default.find((r) => r.path === "*");

        const exactMatch = routes.default.find(
            (r) => r.path !== "*" && normalizePath(r.path) === normalized
        );
        if (exactMatch) {
            return { matchedRoute: exactMatch, notFoundRoute, params: {} };
        }

        for (const candidate of routes.default) {
            if (candidate.path === "*" || !candidate.path.includes(":")) {
                continue;
            }
            const params = matchRoutePattern(candidate.path, normalized);
            if (params) {
                return { matchedRoute: candidate, notFoundRoute, params };
            }
        }

        return { matchedRoute: undefined, notFoundRoute, params: {} };
    };

    /**
     * 画面遷移後に #app へフォーカスを移動する（初回ロード時は除外）
     */
    const moveFocusToApp = () => {
        if (hasNavigatedOnce && enableFocusManagement && $app[0]) {
            if (!$app[0].hasAttribute("tabindex")) {
                $app[0].setAttribute("tabindex", "-1");
            }
            $app[0].focus({ preventScroll: true });
        }
        hasNavigatedOnce = true;
    };

    const renderPage = async () => {
        const renderId = ++currentRenderId;
        window.scrollTo(0, 0);

        const path = normalizePath(location.pathname);
        const { matchedRoute, notFoundRoute, params } = resolveRoutes(path);
        const route = matchedRoute ?? notFoundRoute;
        const isNotFound = !matchedRoute;

        if (!route) {
            const { name: appName } = await getManifestInfo();
            if (renderId !== currentRenderId) {
                return;
            }
            currentRouteParams = {};
            updatePageTitle("404 Not Found", appName);
            if (enableSeo) {
                updateSeoTags(null, appName, true, getCurrentLocale());
            }
            $app.html("<h1>404<br>Not Found</h1>");
            moveFocusToApp();
            window.dispatchEvent(
                new CustomEvent("lunanthus:navigated", {
                    detail: { path, route: null, isNotFound: true, params: {} }
                })
            );
            return;
        }

        const [manifestInfo, html] = await Promise.all([
            getManifestInfo(),
            fetch(route.file, { cache: "no-cache" }).then(res => res.text())
        ]);

        if (renderId !== currentRenderId) {
            return;
        }

        currentRouteParams = params;
        const locale = getCurrentLocale();
        const resolvedTitle = resolveLocalizedText(route.title, locale);
        updatePageTitle(resolvedTitle, manifestInfo.name);
        if (enableSeo && route.seo !== false) {
            updateSeoTags(route, manifestInfo.name, isNotFound, locale);
        }

        renderHtmlIntoApp(html);
        if (enableI18n && $app[0] && $app[0].querySelector("[data-i18n], [data-i18n-attr]")) {
            const loadedI18n = await getI18nModule();
            if (renderId !== currentRenderId) {
                return;
            }
            loadedI18n?.applyTranslations($app[0]);
        }
        updatePageScript(route.script, manifestInfo.version);
        updatePageStyle(route.style, manifestInfo.version);
        moveFocusToApp();

        window.dispatchEvent(
            new CustomEvent("lunanthus:navigated", {
                detail: { path, route, isNotFound, params: { ...params } }
            })
        );
    };

    // ロケール変更時に現在のルートタイトルと SEO タグを再反映
    window.addEventListener("lunanthus:locale-changed", async () => {
        const { matchedRoute, notFoundRoute } = resolveRoutes(location.pathname);
        const route = matchedRoute ?? notFoundRoute;
        if (!route) {
            return;
        }
        const { name: appName } = await getManifestInfo();
        const locale = getCurrentLocale();
        const resolvedTitle = resolveLocalizedText(route.title, locale);
        updatePageTitle(resolvedTitle, appName);
        if (enableSeo && route.seo !== false) {
            updateSeoTags(route, appName, !matchedRoute, locale);
        }
    });

    // popstate（ブラウザの戻る・進む）で再描画
    $(window).on("popstate", renderPage);

    // 内部リンクのクリックをインターセプト（SPA風ナビゲーション）
    $("body").on("click", "a", function (event) {
        const $target = $(this);
        const href = $target.attr("href");

        if (href && $target.prop("origin") === location.origin) {
            const pathname = new URL(href, location.origin).pathname;

            if (resolveRoutes(pathname).matchedRoute) {
                event.preventDefault();
                history.pushState(null, "", pathname);
                renderPage();
            }
        }
    });

    // 初回描画
    renderPage();
});

