import type { NextConfig } from "next";

const config: NextConfig = {
  productionBrowserSourceMaps: false,
  experimental: {
    turbopackSourceMaps: false,
    serverSourceMaps: false,
  },
};

export default config;
