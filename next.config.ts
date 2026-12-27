import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // NOTE: create-next-app turned on `cacheComponents` and `partialPrefetching` by default.
  // We removed them on purpose: the simpler classic model (static pages, plus `dynamic = "force-dynamic"`
  // for database-backed pages) is easier to reason about and to explain. See README > Decisions.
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
