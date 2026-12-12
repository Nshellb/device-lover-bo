import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";

import { NO_INDEX_HEADER, NO_INDEX_VALUE } from "./lib/robots";

// 운영 빌드·실행에서 빠지면 오류 없이 localhost를 가리키게 되는 값들. 시작 단계에서 바로 실패시킨다.
// (코드의 `?? "http://localhost:4040"` 기본값은 `next dev`용.) 로컬에서 운영 빌드만 확인할 때는
// SKIP_DEPLOY_ENV_CHECK=1. 자세한 값은 device-lover-api/docs/deployment.md.
const MIN_INTERNAL_KEY_BYTES = 32;

function requireUrl(name: string, problems: string[]) {
  const value = process.env[name]?.trim();
  if (!value) {
    problems.push(`${name} is not set`);
    return;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") problems.push(`${name} must be an http(s) URL`);
  } catch {
    problems.push(`${name} is not a valid URL`);
  }
}

function checkDeployEnv(phase: string) {
  if (process.env.SKIP_DEPLOY_ENV_CHECK === "1") return;
  const problems: string[] = [];
  if (phase === PHASE_PRODUCTION_BUILD) {
    // 브라우저 번들에 빌드 시점 값으로 박힌다.
    requireUrl("NEXT_PUBLIC_API_BASE_URL", problems);
    requireUrl("NEXT_PUBLIC_FO_BASE_URL", problems); // FO 이미지 미리보기 주소
  }
  if (phase === PHASE_PRODUCTION_SERVER) {
    // 서버 렌더링이 실행 시점에 읽는다.
    requireUrl("API_BASE_URL", problems);
    // 세션 갱신 후 돌아올 주소(proxy.ts). 빠지면 15분 뒤 화면 이동에서 API가 400을 준다.
    requireUrl("BO_PUBLIC_URL", problems);
    const key = process.env.INTERNAL_API_KEY?.trim() ?? "";
    if (Buffer.byteLength(key) < MIN_INTERNAL_KEY_BYTES) {
      problems.push(`INTERNAL_API_KEY must be set (at least ${MIN_INTERNAL_KEY_BYTES} bytes, same as the API)`);
    }
  }
  if (problems.length > 0) {
    throw new Error(`Missing deployment settings:\n- ${problems.join("\n- ")}`);
  }
  // 롤링 배포 중 구·새 버전이 섞이면 화면 이동 대신 새로고침하게 한다(Next가 env를 직접 읽음).
  // 서버 한 대를 통째로 바꾸는 배포에서는 없어도 되므로 경고만.
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.NEXT_DEPLOYMENT_ID?.trim()) {
    console.warn("NEXT_DEPLOYMENT_ID is not set; version skew protection is off (set it to the git SHA)");
  }
}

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

export default function config(phase: string): NextConfig {
  checkDeployEnv(phase);
  return nextConfig;
}
