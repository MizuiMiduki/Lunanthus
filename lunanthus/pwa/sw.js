let CURRENT_VERSION = "0.0.0";
let CACHE_NAME = "app-cache-" + CURRENT_VERSION;

async function loadVersion() {
    try {
        const res = await fetch("/lunanthus/pwa/manifest.json");
        const manifest = await res.json();
        if (typeof manifest.version === "string" && manifest.version) {
            CURRENT_VERSION = manifest.version;
            CACHE_NAME = "app-cache-" + CURRENT_VERSION;
        }
    } catch (error) {
        // 取得失敗時はデフォルトバージョンを維持
    }
}

self.addEventListener("install", (/** @type {ExtendableEvent} */ event) => {
    event.waitUntil(
        (async () => {
            await loadVersion();
            self.skipWaiting();
        })()
    );
});

self.addEventListener("activate", (/** @type {ExtendableEvent} */ event) => {
    event.waitUntil(
        (async () => {
            await clients.claim();

            const keys = await caches.keys();
            await Promise.all(
                keys
                    .filter((key) => !key.includes(CURRENT_VERSION))
                    .map((key) => caches.delete(key))
            );
        })()
    );
});

self.addEventListener("fetch", (/** @type {FetchEvent} */ event) => {
    event.respondWith(fetch(event.request));
});

