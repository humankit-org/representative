// Removes sourcemap files from the production output before deployment.
//
// Cloudflare Workers rejects uploads whose encoded sourcemaps exceed 60 MiB.
// Next/Turbopack sourcemaps are disabled in next.config.ts; this is a safety
// net for adapters that still copy maps into .open-next or .next/standalone.

import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";

const ROOTS = [".next/server", ".next/static", ".next/standalone", ".open-next"];
let removed = 0;

async function walk(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(path);
    } else if (entry.isFile() && entry.name.endsWith(".map")) {
      await rm(path, { force: true });
      removed += 1;
    }
  }
}

for (const root of ROOTS) await walk(root);
console.log(`Removed ${removed} sourcemap file(s) from the production output.`);
