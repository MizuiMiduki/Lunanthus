/**
 * @typedef {{
 *   title?: string | Record<string, string> | null;
 *   path: string;
 *   file: string;
 *   script?: string;
 *   style?: string | null;
 * }} LunanthusRoute
 */

const LUNANTHUS_VERSION = "1.6.0";

/** @type {string | null} */
const currentScriptSrc =
    typeof document !== "undefined" && document.currentScript instanceof HTMLScriptElement
        ? document.currentScript.src
        : null;

/**
 * Wappalyzer 等がフレームワークとバージョンを検出できるようメタ情報を公開する
 */
const exposeLunanthusMetadata = () => {
    if (typeof window !== "undefined" && !Object.prototype.hasOwnProperty.call(window, "Lunanthus")) {
        Object.defineProperty(window, "Lunanthus", {
            value: Object.freeze({
                name: "Lunanthus",
                version: LUNANTHUS_VERSION
            }),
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

$(async function () {
    const routesUrl = resolveLunanthusUrl("./routes.js", "/lunanthus/routes.js");
    /** @type {{ default: LunanthusRoute[] }} */
    const routes = await import(routesUrl);
    const $app = $("#app");

    /** @type {{ getLocale: () => string; applyTranslations: (root?: ParentNode) => void } | null} */
    let i18nModule = null;
    try {
        const i18nUrl = resolveLunanthusUrl("./spa/i18n.js", "/lunanthus/spa/i18n.js");
        i18nModule = await import(i18nUrl);
    } catch (error) {
        // i18n モジュール未配置環境では従来通り動作
    }

    /** @type {string | null} */
    let cachedAppName = null;
    let currentRenderId = 0;

    /**
     * 現在のロケールを取得する
     *
     * @returns {string}
     */
    const getCurrentLocale = () => {
        if (i18nModule) {
            return i18nModule.getLocale();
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
     * 文字列またはロケール別オブジェクトからタイトルを解決する
     *
     * @param {string | Record<string, string> | null | undefined} title
     * @param {string} locale
     * @returns {string | null}
     */
    const resolveLocalizedTitle = (title, locale) => {
        if (typeof title === "string") {
            return title;
        }
        if (title && typeof title === "object") {
            const baseLocale = locale.split(/[-_]/)[0];
            if (typeof title[locale] === "string") {
                return title[locale];
            }
            if (typeof title[baseLocale] === "string") {
                return title[baseLocale];
            }
            const firstValue = Object.values(title).find((val) => typeof val === "string");
            return firstValue ?? null;
        }
        return null;
    };

    /**
     * Date を YYYYMMDDHHmmss 形式にフォーマットする
     *
     * @param {Date} date
     * @returns {string}
     */
    const formatTimestamp = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        const hours = String(date.getHours()).padStart(2, "0");
        const minutes = String(date.getMinutes()).padStart(2, "0");
        const seconds = String(date.getSeconds()).padStart(2, "0");
        return `${year}${month}${day}${hours}${minutes}${seconds}`;
    };

    /**
     * Last-Modified を取得する関数
     *
     * @param {string} file
     * @returns {Promise<string>}
     */
    const getLastModifiedDate = async (file) => {
        try {
            const response = await fetch(file, { method: "HEAD" });
            const lastModified = response.headers.get("Last-Modified");

            if (lastModified) {
                return formatTimestamp(new Date(lastModified));
            }
        } catch (error) {
            // エラー時は現在時刻を返す
        }

        return formatTimestamp(new Date());
    };

    /**
     * manifest.json からアプリ名を取得する（初回取得後はキャッシュ）
     *
     * @returns {Promise<string>}
     */
    const getAppName = async () => {
        if (cachedAppName !== null) {
            return cachedAppName;
        }

        try {
            const manifestUrl = resolveLunanthusUrl("./pwa/manifest.json", "/lunanthus/pwa/manifest.json");
            const manifest = await fetch(manifestUrl);
            const manifestData = await manifest.json();
            if (typeof manifestData.name === "string") {
                const appName = manifestData.name;
                cachedAppName = appName;
                return appName;
            }
        } catch (error) {
            // 取得失敗時は空文字にフォールバック
        }

        return "";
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
     * スクリプトの動的読み込み（type="module" 対応）
     *
     * @param {string | undefined} scriptPath
     */
    const updatePageScript = (scriptPath) => {
        $("script[type='module']").remove();

        if (!scriptPath) {
            return;
        }

        const $script = $("<script>").attr({
            src: `${scriptPath}?t=${Date.now()}`,
            type: "module",
            charset: "UTF-8"
        });
        $("body").append($script);
    };

    /**
     * スタイルシートの動的読み込み（title="Style" で識別）
     *
     * @param {string | null | undefined} stylePath
     */
    const updatePageStyle = (stylePath) => {
        $("link[rel='stylesheet'][title='Style']").remove();

        if (stylePath === null) {
            // 明示的にスタイルシートが無い場合は何もしない
            return;
        }

        if (stylePath) {
            const $style = $("<link>").attr({
                rel: "stylesheet",
                href: `${stylePath}?t=${Date.now()}`,
                type: "text/css",
                title: "Style"
            });
            $("head").append($style);
        } else {
            // route.style が無い場合はすべてのstylesheetを削除
            $("link[rel='stylesheet']").remove();
        }
    };

    const renderPage = async () => {
        const renderId = ++currentRenderId;
        window.scrollTo(0, 0);

        const path = location.pathname;
        const matchedRoute = routes.default.find(r => r.path === path);
        const notFoundRoute = routes.default.find(r => r.path === "*");
        const route = matchedRoute ?? notFoundRoute;
        const isNotFound = !matchedRoute;
        const appName = await getAppName();

        if (renderId !== currentRenderId) {
            return;
        }

        if (!route) {
            updatePageTitle("404 Not Found", appName);
            $app.html("<h1>404<br>Not Found</h1>");
            window.dispatchEvent(
                new CustomEvent("lunanthus:navigated", {
                    detail: { path, route: null, isNotFound: true }
                })
            );
            return;
        }

        const resolvedTitle = resolveLocalizedTitle(route.title, getCurrentLocale());
        updatePageTitle(resolvedTitle, appName);

        const lastModifiedDate = await getLastModifiedDate(route.file);
        const html = await fetch(`${route.file}?t=${lastModifiedDate}`).then(res => res.text());

        if (renderId !== currentRenderId) {
            return;
        }

        $app.html(html);
        if (i18nModule && $app[0]) {
            i18nModule.applyTranslations($app[0]);
        }
        updatePageScript(route.script);
        updatePageStyle(route.style);

        window.dispatchEvent(
            new CustomEvent("lunanthus:navigated", {
                detail: { path, route, isNotFound }
            })
        );
    };

    // ロケール変更時に現在のルートタイトルを再反映
    window.addEventListener("lunanthus:locale-changed", async () => {
        const path = location.pathname;
        const route = routes.default.find(r => r.path === path) ?? routes.default.find(r => r.path === "*");
        if (!route) {
            return;
        }
        const appName = await getAppName();
        const resolvedTitle = resolveLocalizedTitle(route.title, getCurrentLocale());
        updatePageTitle(resolvedTitle, appName);
    });

    // popstate（ブラウザの戻る・進む）で再描画
    $(window).on("popstate", renderPage);

    // 内部リンクのクリックをインターセプト（SPA風ナビゲーション）
    $("body").on("click", "a", function (event) {
        const $target = $(this);
        const href = $target.attr("href");

        if (href && $target.prop("origin") === location.origin) {
            const pathname = new URL(href, location.origin).pathname;

            if (routes.default.some(r => r.path === pathname)) {
                event.preventDefault();
                history.pushState(null, "", pathname);
                renderPage();
            }
        }
    });

    // 初回描画
    renderPage();
});

