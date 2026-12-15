import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents disabled for predictable SSG/ISR behavior and simpler data loading.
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
