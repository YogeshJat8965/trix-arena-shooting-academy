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
