// Runs after `next build`.
//
// Locally this only strips sourcemaps. In Cloudflare Workers Builds it also
// generates the OpenNext Worker bundle, so a build command of `npm run build`
// produces `.open-next/worker.js`. When OpenNext itself invokes `npm run build`
// (it sets NEXT_PRIVATE_STANDALONE), skip the extra bundle to avoid doing it
// twice; the adapter will generate it immediately afterwards.

import { spawnSync } from "node:child_process";

await import("./strip-sourcemaps.mjs");

const isWorkersBuild = process.env.WORKERS_CI === "1";
const isOpenNextBuild = process.env.NEXT_PRIVATE_STANDALONE === "true";

if (isWorkersBuild && !isOpenNextBuild) {
  console.log("Workers Builds: generating the OpenNext Worker bundle...");
  const result = spawnSync(
    "npx",
    ["opennextjs-cloudflare", "build", "--skipNextBuild"],
    {
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    },
  );
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);

  // The bundle is generated after the initial strip; remove any maps it added.
  spawnSync(process.execPath, ["scripts/strip-sourcemaps.mjs"], {
    stdio: "inherit",
  });
}
