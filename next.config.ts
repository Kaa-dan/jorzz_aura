import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Every width is resized on its first request, which is slow, so keep the
    // list short. Uploads are at most 2000px (see ImageUploader).
    deviceSizes: [640, 750, 1200, 1920],
    imageSizes: [48, 96, 256, 384],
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
