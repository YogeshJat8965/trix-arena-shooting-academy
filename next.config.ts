import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // hide the "N" dev badge while reviewing; compile/runtime errors still show
  devIndicators: false,
  // loaded at runtime from node_modules (WASM / native bits), not bundled
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // demo deploys run PGlite on the server: ship its WASM files and the migrations
  outputFileTracingIncludes: {
    "/api/**/*": ["./drizzle/**/*", "./node_modules/@electric-sql/pglite/dist/**/*"],
  },
  partialPrefetching: true,
  // Security headers on every page and API response (HSTS comes from Netlify). Razorpay
  // Checkout frames *its* page inside ours, which these don't affect; they stop other
  // sites framing ours (clickjacking), trim the referrer, and switch off device APIs.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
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
