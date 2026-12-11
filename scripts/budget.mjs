// Spec: page weight under 150 KB, fonts excluded.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../public/", import.meta.url).pathname;
let total = 0;
for (const f of readdirSync(root)) {
  const p = join(root, f);
  if (statSync(p).isFile() && /\.(html|css|js|svg)$/.test(f) && f !== "404.html") total += statSync(p).size;
}
const kb = total / 1024;
console.log(`Page weight without fonts: ${kb.toFixed(1)} KB (limit 150 KB)`);
if (kb > 150) process.exit(1);
