import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@figotomasyon/creative-schema"],
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          destination: "/studio-core.html",
        },
      ],
    };
  },
};

export default nextConfig;
