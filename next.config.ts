import type { NextConfig } from 'next';

// GitHub Pages serves the site under /<repository>; set NEXT_PUBLIC_BASE_PATH=/<repository> in CI.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const config: NextConfig = {
  output: 'export',
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
};

export default config;
