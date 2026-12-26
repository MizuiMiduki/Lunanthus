/**
 * パス末尾のスラッシュを正規化する（"/" 以外）
 *
 * @param {string} pathname
 * @returns {string}
 */
export function normalizePath(pathname) {
    if (!pathname || pathname === "/") {
        return "/";
    }
    return pathname.replace(/\/+$/, "") || "/";
}

/**
 * 動的ルートパターン（例: /posts/:id）を実パスにマッチしパラメータを抽出する
 *
 * @param {string} routePath
 * @param {string} actualPath
 * @returns {Record<string, string> | null}
 */
export function matchRoutePattern(routePath, actualPath) {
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
}

/**
 * パスに一致するルートと 404 ルートを解決する（完全一致優先、次に :param 動的ルート）
 *
 * @template {{ path: string }} T
 * @param {T[]} routes
 * @param {string} pathname
 * @returns {{ matchedRoute: T | undefined; notFoundRoute: T | undefined; params: Record<string, string> }}
 */
export function resolveRoutes(routes, pathname) {
    const normalized = normalizePath(pathname);
    const notFoundRoute = routes.find((r) => r.path === "*");

    const exactMatch = routes.find(
        (r) => r.path !== "*" && normalizePath(r.path) === normalized
    );
    if (exactMatch) {
        return { matchedRoute: exactMatch, notFoundRoute, params: {} };
    }

    for (const candidate of routes) {
        if (candidate.path === "*" || !candidate.path.includes(":")) {
            continue;
        }
        const params = matchRoutePattern(candidate.path, normalized);
        if (params) {
            return { matchedRoute: candidate, notFoundRoute, params };
        }
    }

    return { matchedRoute: undefined, notFoundRoute, params: {} };
}

/**
 * 文字列またはロケール別オブジェクトからテキストを解決する
 *
 * @param {string | Record<string, string> | null | undefined} value
 * @param {string} locale
 * @returns {string | null}
 */
export function resolveLocalizedText(value, locale) {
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
}

/**
 * アセット URL にバージョンベースのキャッシュバスターを付与する
 *
 * @param {string} assetPath
 * @param {string} version
 * @returns {string}
 */
export function appendVersionQuery(assetPath, version) {
    const sep = assetPath.includes("?") ? "&" : "?";
    return `${assetPath}${sep}v=${encodeURIComponent(version)}`;
}
