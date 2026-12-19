// Copies the static export (web/out) into the FastAPI static folder (app/static).
// The original single-file console is kept as app/static/legacy.html.
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(web, "out");
const target = resolve(web, "..", "app", "static");

if (!existsSync(join(out, "index.html"))) {
  console.error("web/out/index.html not found. Run `npm run build` first.");
  process.exit(1);
}

const index = join(target, "index.html");
const legacy = join(target, "legacy.html");
if (existsSync(index) && !existsSync(legacy) && !readFileSync(index, "utf8").includes("/_next/")) {
  renameSync(index, legacy);
  console.log("Kept the previous console as app/static/legacy.html");
}

for (const name of existsSync(target) ? readdirSync(target) : []) {
  if (name !== "legacy.html") rmSync(join(target, name), { recursive: true, force: true });
}
cpSync(out, target, { recursive: true });
console.log(`Copied ${out} -> ${target}`);
