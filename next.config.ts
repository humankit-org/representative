import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  productionBrowserSourceMaps: false,
  experimental: {
    turbopackSourceMaps: false,
    serverSourceMaps: false,
  },
};

export default config;
