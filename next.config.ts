import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // One address for the live site: send the project's vercel.app address to pinpointtoronto.ca.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "pinpoint-toronto.vercel.app" }],
        destination: "https://pinpointtoronto.ca/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
