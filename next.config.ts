import type { NextConfig } from "next";

const laravelApiUrl = (process.env.LARAVEL_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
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
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/uploads/:path*",
          destination: `${laravelApiUrl}/uploads/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
