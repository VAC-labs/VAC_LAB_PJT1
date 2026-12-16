import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "부동산 가치형성요인 비교 | 밸류맵감정평가법인",
  description: "본건과 사례의 가로·접근·환경·획지·행정·기타조건 비교",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
