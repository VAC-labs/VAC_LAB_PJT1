import { NextResponse } from "next/server";
import { AUTH_COOKIE, SITE_PASSWORD, authToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { pin, remember } = (await req.json().catch(() => ({}))) as { pin?: string; remember?: boolean };
  if (pin !== SITE_PASSWORD) {
    // 무작위 대입을 느리게
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ error: "비밀번호가 올바르지 않습니다." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, await authToken(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    // 로그인 상태 유지: 30일, 아니면 브라우저를 닫을 때까지
    ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  });
  return res;
}
