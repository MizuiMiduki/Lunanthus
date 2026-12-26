if (typeof window !== "undefined") {
    // index.html から <script src="..."> で直接読み込まれた場合でも Service Worker として登録する
    if ("serviceWorker" in navigator) {
        const swUrl =
            document.currentScript instanceof HTMLScriptElement && document.currentScript.src
                ? document.currentScript.src
                : "/lunanthus/pwa/sw.js";
        const hadController = Boolean(navigator.serviceWorker.controller);
        let updateNotified = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (!hadController || updateNotified) {
                return;
            }
            updateNotified = true;
            window.dispatchEvent(new CustomEvent("lunanthus:sw-updated"));
        });
        const registerSw = () => {
            navigator.serviceWorker.register(swUrl).catch((error) => {
                console.error("Service Worker registration failed:", error);
            });
        };
        if (document.readyState === "complete") {
            registerSw();
        } else {
            window.addEventListener("load", registerSw, { once: true });
        }
    }
} else {
    const CACHE_PREFIX = "app-cache-";
    let CURRENT_VERSION = "0.0.0";
    let CACHE_NAME = CACHE_PREFIX + CURRENT_VERSION;

    /**
     * Service Worker の設置場所を基準に manifest.json の URL を解決する
     *
     * @returns {string}
     */
    const getManifestUrl = () => {
        return new URL("./manifest.json", self.location.href).href;
    };

    /**
     * オフライン起動用の基本 App Shell URL 一覧を返す
     *
     * @returns {string[]}
     */
    const getAppShellUrls = () => {
        return [
            new URL("../../", self.location.href).href,
            new URL("../../index.html", self.location.href).href,
            new URL("../router.js", self.location.href).href,
            new URL("../routes.js", self.location.href).href,
            getManifestUrl()
        ];
    };

    /**
     * App Shell を現在のバージョンキャッシュへプリキャッシュする
     *
     * @returns {Promise<void>}
     */
    const precacheAppShell = async () => {
        try {
            const cache = await caches.open(CACHE_NAME);
            await Promise.allSettled(getAppShellUrls().map((url) => cache.add(url)));
        } catch (error) {
            // プリキャッシュ失敗時は通常どおり継続
        }
    };

    /**
     * manifest.json から最新バージョンを取得し、古いバージョンのキャッシュを削除する
     *
     * @returns {Promise<void>}
     */
    const syncCacheVersion = async () => {
        try {
            const res = await fetch(getManifestUrl(), { cache: "no-store" });
            if (!res.ok) {
                return;
            }
            const manifest = await res.json();
            if (typeof manifest.version === "string" && manifest.version) {
                CURRENT_VERSION = manifest.version;
                CACHE_NAME = CACHE_PREFIX + CURRENT_VERSION;
            }
        } catch (error) {
            // 取得失敗時は現在のバージョンを維持
            return;
        }

        const keys = await caches.keys();
        await Promise.all(
            keys
                .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
                .map((key) => caches.delete(key))
        );
    };

    /**
     * Network-First 戦略でリクエストを処理し、取得成功時は現在のバージョンキャッシュへ保存する
     *
     * @param {FetchEvent} event
     * @returns {Promise<Response>}
     */
    const handleFetch = async (event) => {
        const { request } = event;
        const url = new URL(request.url);
        const isCacheableTarget =
            request.method === "GET" &&
            url.origin === self.location.origin &&
            url.href !== getManifestUrl();

        if (!isCacheableTarget) {
            return fetch(request);
        }

        try {
            const networkResponse = await fetch(request);
            if (networkResponse.ok) {
                const responseToCache = networkResponse.clone();
                event.waitUntil(
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache))
                );
            }
            return networkResponse;
        } catch (error) {
            const cachedResponse = await caches.match(request);
            if (cachedResponse) {
                return cachedResponse;
            }
            if (request.mode === "navigate") {
                const shellFallback =
                    (await caches.match(new URL("../../index.html", self.location.href).href)) ||
                    (await caches.match(new URL("../../", self.location.href).href));
                if (shellFallback) {
                    return shellFallback;
                }
            }
            throw error;
        }
    };

    self.addEventListener("install", (/** @type {ExtendableEvent} */ event) => {
        event.waitUntil(
            (async () => {
                await syncCacheVersion();
                await precacheAppShell();
                self.skipWaiting();
            })()
        );
    });

    self.addEventListener("activate", (/** @type {ExtendableEvent} */ event) => {
        event.waitUntil(
            (async () => {
                await clients.claim();
                await syncCacheVersion();
            })()
        );
    });

    self.addEventListener("fetch", (/** @type {FetchEvent} */ event) => {
        if (event.request.mode === "navigate") {
            event.waitUntil(syncCacheVersion());
        }
        event.respondWith(handleFetch(event));
    });
}


