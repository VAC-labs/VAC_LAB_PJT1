import type { Metadata } from "next";
import PinLogin from "./PinLogin";

export const metadata: Metadata = { title: "VAC lab. | 밸류맵감정평가법인" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // 같은 사이트 안의 경로로만 돌아가게
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return <PinLogin next={safeNext} />;
}
