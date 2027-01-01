import type { NextConfig } from "next";

const laravelApiUrl = (process.env.LARAVEL_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
  },
  experimental: {
    // Allow large file uploads (e.g. 20MB–200MB PDFs/ZIPs) through Next.js 16 proxy without 10MB truncation.
    proxyClientMaxBodySize: "200mb",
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
