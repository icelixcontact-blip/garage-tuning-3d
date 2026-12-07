import { execFileSync } from "node:child_process";
import { readdirSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const srcDir = existsSync("models-src") ? "models-src" : "public/models";
const outDir = "public/models";
mkdirSync(outDir, { recursive: true });

for (const file of readdirSync(srcDir)) {
  if (!file.endsWith(".glb")) continue;
  const input = join(srcDir, file);
  const output = join(outDir, file);
  console.log(`[FleetStudio] Optimizing ${input} -> ${output}`);
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    [
      "--yes",
      "@gltf-transform/cli",
      "optimize",
      input,
      output,
      "--compress",
      "draco",
      "--texture-compress",
      "webp",
      "--texture-size",
      "1024",
      "--simplify",
      "false",
      "--palette",
      "false",
      "--join",
      "false",
    ],
    { stdio: "inherit" }
  );
}