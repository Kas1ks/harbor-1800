import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  allowedDevOrigins: ["172.16.0.2", "192.168.0.120"],
};

export default nextConfig;
