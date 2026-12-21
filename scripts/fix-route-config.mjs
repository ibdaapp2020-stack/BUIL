import fs from "node:fs";
import path from "node:path";

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.name === "route.ts") files.push(full);
  }
  return files;
}

for (const file of walk("src/app")) {
  let text = fs.readFileSync(file, "utf8");
  text = text.replace(/export const dynamic = "force-dynamic";\r?\n/g, "");
  text = text.replace(/export const runtime = "nodejs";\r?\n/g, "");
  text = text.replace(/export const maxDuration = 300;\r?\n/g, "");
  fs.writeFileSync(file, text);
}

console.log("route segment config updated");
