import type { NextConfig } from "next";

const repo = "znamena";
const pages = process.env.GITHUB_PAGES === "true";
const webview = process.env.WEBVIEW_EXPORT === "true";
const basePath = webview ? "/assets" : pages ? `/${repo}` : "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
