/**
 * routes.js の配列から動的ルート（:param）の paths 展開を含めた静的対象ルート一覧を返す
 *
 * @param {any[]} routes
 * @param {(route: any) => boolean} [filterFn]
 * @returns {any[]}
 */
export function expandRoutes(routes, filterFn) {
    /** @type {any[]} */
    const expanded = [];

    for (const route of routes) {
        if (!route || typeof route.path !== "string" || route.path === "*" || route.redirect) {
            continue;
        }
        if (filterFn && !filterFn(route)) {
            continue;
        }

        if (route.path.includes(":")) {
            if (Array.isArray(route.paths)) {
                for (const subPath of route.paths) {
                    if (typeof subPath === "string" && subPath.startsWith("/")) {
                        expanded.push({ ...route, path: subPath });
                    }
                }
            }
            continue;
        }

        expanded.push(route);
    }

    return expanded;
}
