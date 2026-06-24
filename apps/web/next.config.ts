import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@peak-detective/db", "@peak-detective/market-baselines"],
};

export default nextConfig;
