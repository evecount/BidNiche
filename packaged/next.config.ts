import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["pdfkit", "stripe", "pg", "@libsql/client"],
  poweredByHeader: false,
};

export default nextConfig;
