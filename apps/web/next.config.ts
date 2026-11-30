import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@figotomasyon/creative-schema"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
