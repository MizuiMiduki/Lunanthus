const STORAGE_KEY = "lunanthus:locale";

/** @type {Record<string, Record<string, unknown>>} */
const dictionaries = {};

let currentLocale = "";
let fallbackLocale = "ja";

/**
 * 2つの辞書オブジェクトを深くマージする
 *
 * @param {Record<string, unknown>} target
 * @param {Record<string, unknown>} source
 * @returns {Record<string, unknown>}
 */
function mergeObjects(target, source) {
    /** @type {Record<string, unknown>} */
    const result = { ...target };

    for (const [key, value] of Object.entries(source)) {
        const existing = result[key];
        if (
            value &&
            typeof value === "object" &&
            !Array.isArray(value) &&
            existing &&
            typeof existing === "object" &&
            !Array.isArray(existing)
        ) {
            result[key] = mergeObjects(
                /** @type {Record<string, unknown>} */ (existing),
                /** @type {Record<string, unknown>} */ (value)
            );
        } else {
            result[key] = value;
        }
    }

    return result;
}

/**
 * ロケール文字列を登録済み辞書に合わせて正規化する
 *
 * @param {string | null | undefined} locale
 * @returns {string}
 */
function normalizeLocale(locale) {
    if (!locale) {
        return "";
    }

    const trimmed = locale.trim();
    if (!trimmed) {
        return "";
    }

    if (dictionaries[trimmed]) {
        return trimmed;
    }

    const base = trimmed.split(/[-_]/)[0].toLowerCase();
    return dictionaries[base] ? base : trimmed.toLowerCase();
}

/**
 * 初期ロケールを localStorage / html[lang] / navigator.language から判定する
 *
 * @returns {string}
 */
function detectInitialLocale() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const normalizedSaved = normalizeLocale(saved);
        if (normalizedSaved) {
            return normalizedSaved;
        }
    } catch (error) {
        // ストレージ無効環境は無視
    }

    if (typeof document !== "undefined") {
        const htmlLang = normalizeLocale(document.documentElement.lang);
        if (htmlLang) {
            return htmlLang;
        }
    }

    if (typeof navigator !== "undefined") {
        const browserLang = normalizeLocale(navigator.language);
        if (browserLang) {
            return browserLang;
        }
    }

    return fallbackLocale;
}

/**
 * 辞書からドット区切りキーの値を取得する
 *
 * @param {Record<string, unknown> | undefined} dict
 * @param {string} key
 * @returns {string | null}
 */
function lookupKey(dict, key) {
    if (!dict) {
        return null;
    }

    /** @type {unknown} */
    let current = dict;
    for (const part of key.split(".")) {
        if (!current || typeof current !== "object" || !(part in current)) {
            return null;
        }
        current = /** @type {Record<string, unknown>} */ (current)[part];
    }

    return typeof current === "string" ? current : null;
}

/**
 * 現在のロケールを取得する
 *
 * @returns {string}
 */
export function getLocale() {
    if (!currentLocale) {
        currentLocale = detectInitialLocale();
    }
    return currentLocale;
}

/**
 * フォールバックロケールを設定する
 *
 * @param {string} locale
 */
export function setFallbackLocale(locale) {
    const normalized = normalizeLocale(locale);
    if (normalized) {
        fallbackLocale = normalized;
    }
}

/**
 * 翻訳辞書を登録する
 *
 * @param {string | Record<string, Record<string, unknown>>} localeOrMap
 * @param {Record<string, unknown>} [messages]
 */
export function registerMessages(localeOrMap, messages) {
    if (typeof localeOrMap === "string") {
        if (!messages) {
            return;
        }
        const key = localeOrMap.trim();
        dictionaries[key] = mergeObjects(dictionaries[key] ?? {}, messages);
    } else if (localeOrMap && typeof localeOrMap === "object") {
        for (const [locale, dict] of Object.entries(localeOrMap)) {
            if (dict && typeof dict === "object") {
                dictionaries[locale] = mergeObjects(dictionaries[locale] ?? {}, dict);
            }
        }
    }

    const active = getLocale();
    if (typeof document !== "undefined" && active) {
        document.documentElement.lang = active;
    }
    applyTranslations();
}

/**
 * キーに対応する翻訳文字列を返す
 *
 * @param {string} key
 * @param {Record<string, string | number> | string} [paramsOrFallback]
 * @returns {string}
 */
export function t(key, paramsOrFallback) {
    const locale = getLocale();
    const baseLocale = locale.split(/[-_]/)[0];
    const template =
        lookupKey(dictionaries[locale], key) ??
        lookupKey(dictionaries[baseLocale], key) ??
        lookupKey(dictionaries[fallbackLocale], key);

    if (template === null) {
        return typeof paramsOrFallback === "string" ? paramsOrFallback : key;
    }

    if (paramsOrFallback && typeof paramsOrFallback === "object") {
        return template.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (match, name) => {
            return name in paramsOrFallback ? String(paramsOrFallback[name]) : match;
        });
    }

    return template;
}

/**
 * DOM 内の data-i18n / data-i18n-attr 属性に翻訳を適用する
 *
 * @param {ParentNode} [root]
 */
export function applyTranslations(root) {
    const targetRoot = root ?? (typeof document !== "undefined" ? document : null);
    if (!targetRoot || Object.keys(dictionaries).length === 0) {
        return;
    }

    targetRoot.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        if (!key) {
            return;
        }
        el.textContent = t(key, el.textContent ?? "");
    });

    targetRoot.querySelectorAll("[data-i18n-attr]").forEach((el) => {
        const spec = el.getAttribute("data-i18n-attr");
        if (!spec) {
            return;
        }

        for (const pair of spec.split(",")) {
            const colonIndex = pair.indexOf(":");
            if (colonIndex === -1) {
                continue;
            }
            const attr = pair.slice(0, colonIndex).trim();
            const key = pair.slice(colonIndex + 1).trim();
            if (attr && key) {
                el.setAttribute(attr, t(key, el.getAttribute(attr) ?? ""));
            }
        }
    });
}

/**
 * ロケールを切り替えて DOM を再翻訳し、イベントを発火する
 *
 * @param {string} locale
 */
export function setLocale(locale) {
    const previousLocale = getLocale();
    const nextLocale = normalizeLocale(locale) || fallbackLocale;
    currentLocale = nextLocale;

    try {
        localStorage.setItem(STORAGE_KEY, nextLocale);
    } catch (error) {
        // ストレージ無効環境は無視
    }

    if (typeof document !== "undefined") {
        document.documentElement.lang = nextLocale;
    }

    applyTranslations();

    if (typeof window !== "undefined") {
        window.dispatchEvent(
            new CustomEvent("lunanthus:locale-changed", {
                detail: { locale: nextLocale, previousLocale }
            })
        );
    }
}
