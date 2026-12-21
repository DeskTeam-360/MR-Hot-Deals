import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a second dev server run side by side without sharing the .next cache.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Camera for the merchant QR scanner; Loom's recorder (an iframe from loom.com) needs camera + mic.
        { key: "Permissions-Policy", value: 'camera=(self "https://www.loom.com"), geolocation=(self), microphone=(self "https://www.loom.com"), display-capture=(self "https://www.loom.com")' },
      ],
    }];
  },
};

export default nextConfig;
