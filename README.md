This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:4020](http://localhost:4020) with your browser to see the result.

## 카메라관리

`/cameras`에서 `device-lover-api`의 `GET /api/v1/admin/cameras`를 호출해 카메라 목록과 주요 사양을 조회합니다. 모델 검색, 시리즈 필터, 페이지당 개수와 페이지 이동을 지원합니다. 서버 렌더링은 `API_BASE_URL`(기본 `http://127.0.0.1:4040`), 브라우저는 `NEXT_PUBLIC_API_BASE_URL`(기본 `http://localhost:4040`)로 API를 직접 호출합니다. BFF는 없으며, 세션은 API가 심는 httpOnly 쿠키입니다. 서버 렌더링 요청이 API의 IP별 요청 수 제한에 걸리지 않도록 서버 전용 `INTERNAL_API_KEY`를 API와 같은 값으로 설정합니다. 운영 `next build`는 `NEXT_PUBLIC_API_BASE_URL`·`NEXT_PUBLIC_FO_BASE_URL`이, `next start`는 `API_BASE_URL`·`INTERNAL_API_KEY`·`BO_PUBLIC_URL`(사용자가 여는 BO 주소, 세션 갱신 후 돌아올 곳)이 없으면 실패합니다(로컬에서 운영 빌드만 확인할 때는 `SKIP_DEPLOY_ENV_CHECK=1`). 배포 절차는 `device-lover-api/docs/deployment.md`를 봅니다. API의 `ADMIN_ALLOWED_ORIGINS`에 BO 출처를 넣고, 로컬에서는 쿠키가 공유되도록 BO를 API와 같은 호스트명(`http://localhost:4020`)으로 엽니다.

API의 `0005_create_cameras.sql`, `0006_seed_canon_cameras.sql` migration을 적용하면 캐논 EOS 5D 계열 6종(5DS·5DS R 포함), 6D 계열 2종, 10D~90D 9종이 표시됩니다. 각 행에서 Canon 공식 사양 출처를 열 수 있습니다. 출시월은 일본 출시 기준이고, 무게는 배터리와 메모리 카드를 제외한 본체 기준입니다.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
