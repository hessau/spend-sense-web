import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@spendsense/design-tokens",
    "@spendsense/financial-components"
  ]
};

export default nextConfig;
