import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  images: { unoptimized: true },
  async headers() {
    return [{
      source: "/:directory(images|textures)/:asset*",
      headers: [
        { key: "Cache-Control", value: "public, max-age=86400" },
        { key: "Vercel-CDN-Cache-Control", value: "public, s-maxage=604800, stale-while-revalidate=86400" },
      ],
    }];
  },
};

export default nextConfig;
