/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { cpus: 2 },
  // Keep Auth.js cookies on the configured origin when middleware redirects.
  skipMiddlewareUrlNormalize: true,
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  output: process.env.JOURNAL_LOCAL_MODE === "true" ? undefined : "standalone",
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }];
  },
};

export default nextConfig;
