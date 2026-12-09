import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "export",
  serverExternalPackages: ["@mathjax/src", "@mathjax/mathjax-newcm-font"],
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
  },
  experimental: {
    optimizePackageImports: ["@base-ui/react"],
  },
}

export default nextConfig
