import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a second dev server run side by side without sharing the .next cache.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
