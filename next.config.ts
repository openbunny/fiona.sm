import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "export",
  agentRules: false,
  poweredByHeader: false,
  compress: true,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  reactCompiler: true,
  compiler: {
    removeConsole: {
      exclude: ["error"],
    },
  },
  images: {
    unoptimized: true,
    remotePatterns: [],
  },
  experimental: {
    optimizePackageImports: ["@base-ui/react"],
    serverActions: {
      allowedOrigins: ["fiona.sm", "www.fiona.sm"],
      bodySizeLimit: "8kb",
    },
  },
}

export default nextConfig
