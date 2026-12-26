/**
 * 指定 URL へ SPA 遷移する
 *
 * @param {string} url
 * @param {{ replace?: boolean }} [options]
 */
export function navigateTo(url, options = {}) {
    if (options.replace) {
        history.replaceState({}, "", url);
    } else {
        history.pushState({}, "", url);
    }
    window.dispatchEvent(new Event("popstate"));
}

/**
 * 現在の動的ルートパラメータ（例: /posts/:id の id）を取得する
 *
 * @returns {Record<string, string>}
 */
export function getParams() {
    if (typeof window === "undefined") {
        return {};
    }
    const lunanthus =
        /** @type {Window & typeof globalThis & { Lunanthus?: { params?: Record<string, string> } }} */ (
            window
        ).Lunanthus;
    return lunanthus && lunanthus.params ? { ...lunanthus.params } : {};
}

/**
 * 現在の URL クエリパラメータをオブジェクトとして取得する
 *
 * @param {string} [search]
 * @returns {Record<string, string>}
 */
export function getQueryParams(search) {
    const raw =
        search !== undefined
            ? search
            : typeof location !== "undefined"
                ? location.search
                : "";
    /** @type {Record<string, string>} */
    const result = {};
    const params = new URLSearchParams(raw);
    params.forEach((value, key) => {
        result[key] = value;
    });
    return result;
}

/**
 * URL クエリパラメータを更新する（null / undefined / "" は削除）
 *
 * @param {Record<string, string | number | boolean | null | undefined>} updates
 * @param {{ replace?: boolean; navigate?: boolean }} [options]
 * @returns {string}
 */
export function setQueryParams(updates, options = {}) {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === undefined || value === "") {
            url.searchParams.delete(key);
        } else {
            url.searchParams.set(key, String(value));
        }
    }

    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    if (options.replace !== false) {
        history.replaceState(history.state, "", nextUrl);
    } else {
        history.pushState(history.state, "", nextUrl);
    }

    if (options.navigate) {
        window.dispatchEvent(new Event("popstate"));
    }
    return nextUrl;
}

/**
 * ページ遷移完了イベント（lunanthus:navigated）を購読する
 *
 * @param {(detail: { path: string; route: unknown; isNotFound: boolean; params?: Record<string, string> }) => void} handler
 * @returns {() => void}
 */
export function onNavigated(handler) {
    /** @param {Event} event */
    const listener = (event) => {
        handler(/** @type {CustomEvent} */ (event).detail);
    };
    window.addEventListener("lunanthus:navigated", listener);
    return () => window.removeEventListener("lunanthus:navigated", listener);
}

/**
 * ロケール変更イベント（lunanthus:locale-changed）を購読する
 *
 * @param {(detail: { locale: string; previousLocale: string }) => void} handler
 * @returns {() => void}
 */
export function onLocaleChanged(handler) {
    /** @param {Event} event */
    const listener = (event) => {
        handler(/** @type {CustomEvent} */ (event).detail);
    };
    window.addEventListener("lunanthus:locale-changed", listener);
    return () => window.removeEventListener("lunanthus:locale-changed", listener);
}
