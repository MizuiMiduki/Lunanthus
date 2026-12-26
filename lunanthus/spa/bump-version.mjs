import fs from "node:fs";
import path from "node:path";

const nextVersion = process.argv[2] || "";
if (!nextVersion || !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(nextVersion)) {
    console.error("Usage: node lunanthus/spa/bump-version.mjs <SEMVER>");
    console.error("Example: npm run version:bump -- 1.8.0");
    process.exit(1);
}

const rootDir = process.cwd();

const updateJsonVersion = (relPath) => {
    const absPath = path.resolve(rootDir, relPath);
    if (!fs.existsSync(absPath)) {
        return;
    }
    const data = JSON.parse(fs.readFileSync(absPath, "utf-8"));
    data.version = nextVersion;
    fs.writeFileSync(absPath, `${JSON.stringify(data, null, 4)}\n`, "utf-8");
    console.log(`Updated ${relPath} -> ${nextVersion}`);
};

const updateText = (relPath, pattern, replacer) => {
    const absPath = path.resolve(rootDir, relPath);
    if (!fs.existsSync(absPath)) {
        return;
    }
    const content = fs.readFileSync(absPath, "utf-8");
    const updated = content.replace(pattern, replacer);
    fs.writeFileSync(absPath, updated, "utf-8");
    console.log(`Updated ${relPath} -> ${nextVersion}`);
};

updateJsonVersion("lunanthus/about/lunanthus_about.json");
updateJsonVersion("lunanthus/pwa/manifest.json");
updateText(
    "lunanthus/router.js",
    /const LUNANTHUS_VERSION = "[^"]+";/,
    `const LUNANTHUS_VERSION = "${nextVersion}";`
);
updateText(
    "index.html",
    /(<meta\s+name=["']generator["']\s+content=["']Lunanthus\s+)[^"']+(['"][^>]*>)/i,
    `$1${nextVersion}$2`
);
