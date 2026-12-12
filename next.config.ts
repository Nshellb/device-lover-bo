import type { NextConfig } from "next";

import { NO_INDEX_HEADER, NO_INDEX_VALUE } from "./lib/robots";

const nextConfig: NextConfig = {
  // 응답에 X-Powered-By: Next.js를 싣지 않는다.
  poweredByHeader: false,
  // proxy matcher에서 빠지는 정적 파일·이미지까지 포함해 모든 경로에 noindex.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: NO_INDEX_HEADER, value: NO_INDEX_VALUE }],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.samsung.com",
        pathname: "/sec/smartphones/**",
      },
      {
        protocol: "https",
        hostname: "cdsassets.apple.com",
        pathname: "/live/7WUAS350/images/tech-specs/**",
      },
    ],
  },
};

export default nextConfig;
