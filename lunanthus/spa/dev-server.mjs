import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const port = Number(process.argv[2] || process.env.PORT || 4173);
const rootDir = process.cwd();

/** @type {Record<string, string>} */
const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
    ".woff2": "font/woff2"
};

const STATIC_EXT_PATTERN = /\.(json|txt|xml|js|mjs|css|png|jpe?g|gif|webp|svg|ico|woff2?)$/i;

const server = http.createServer((req, res) => {
    const rawPath = decodeURIComponent((req.url || "/").split("?")[0]);
    const safeRelPath = rawPath.replace(/^\/+/, "");
    const candidate = path.resolve(rootDir, safeRelPath);

    // パストラバーサル防止
    if (!candidate.startsWith(rootDir)) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
    }

    let targetFile = candidate;
    if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
        const indexInDir = path.join(targetFile, "index.html");
        if (fs.existsSync(indexInDir)) {
            targetFile = indexInDir;
        }
    }

    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
        // /.well-known/ や静的ファイル拡張子は SPA フォールバックしない
        if (rawPath.startsWith("/.well-known/") || STATIC_EXT_PATTERN.test(rawPath)) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Not Found");
            return;
        }
        targetFile = path.join(rootDir, "index.html");
    }

    const ext = path.extname(targetFile).toLowerCase();
    res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": "no-cache"
    });
    fs.createReadStream(targetFile).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
    console.log(`Lunanthus dev server running at http://localhost:${port}/`);
});
