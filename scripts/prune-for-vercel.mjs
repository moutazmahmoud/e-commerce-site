/**
 * Vercel functions are capped at 250 MB. transformers.js ships ONNX Runtime
 * for every platform plus browser builds (~300 MB), but the assistant only
 * needs the Node build and the Linux x64 runtime. This deletes the rest from
 * node_modules before the build traces the function. It only runs on Vercel.
 */
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

if (!process.env.VERCEL) process.exit(0);

const NM = join(process.cwd(), "node_modules");
let removed = 0;
const rm = (path) => {
  if (existsSync(path)) {
    rmSync(path, { recursive: true, force: true });
    removed += 1;
  }
};

// Native runtimes for other platforms.
const napi = join(NM, "onnxruntime-node/bin/napi-v3");
for (const platform of ["darwin", "win32"]) rm(join(napi, platform));
rm(join(napi, "linux/arm64"));

// Browser runtime: the Node build of transformers.js never imports it.
rm(join(NM, "onnxruntime-web/dist"));

// Browser bundles, wasm and source maps of transformers.js; keep the Node entry points.
const dist = join(NM, "@huggingface/transformers/dist");
if (existsSync(dist)) {
  for (const file of readdirSync(dist)) {
    if (!/^transformers\.node\.(mjs|cjs)$/.test(file)) rm(join(dist, file));
  }
}

console.log(`prune-for-vercel: removed ${removed} unused runtime folders/files`);
