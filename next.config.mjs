/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        // 공통 메뉴: 다른 사이트에서도 불러갈 수 있게 허용, 1분 캐시
        source: "/menu.json",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=60, s-maxage=60, stale-while-revalidate=600" },
        ],
      },
      {
        source: "/logo.png",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
    ];
  },
};

export default nextConfig;
