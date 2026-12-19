import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
// In dev, API calls go to /__api/* and are proxied to API_PROXY (no CORS needed).
const API_PROXY = process.env.API_PROXY || "https://clauseguard-969690481662.asia-south1.run.app";

const nextConfig: NextConfig = {
  // Static export: the FastAPI service serves web/out from app/static.
  ...(isDev ? {} : { output: "export" as const }),
  trailingSlash: true,
  devIndicators: false,
  agentRules: false,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(isDev
    ? {
        experimental: { proxyTimeout: 120_000, agentUpgrade: false }, // answers can take 40 s
        async rewrites() {
          return [{ source: "/__api/:path*", destination: `${API_PROXY}/:path*` }];
        },
      }
    : {}),
};

export default nextConfig;
