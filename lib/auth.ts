/**
 * 사이트 접속 비밀번호 (4자리).
 * Vercel 환경변수 SITE_PASSWORD 로 바꿀 수 있고, 없으면 기본값을 씁니다.
 */
export const SITE_PASSWORD = process.env.SITE_PASSWORD || "3658";
export const AUTH_COOKIE = "vac_auth";

/** 쿠키에 넣을 토큰 = SHA-256(비밀번호 + 비밀키). 비밀번호가 바뀌면 기존 쿠키는 자동 무효 */
export async function authToken() {
  const secret = process.env.AUTH_SECRET || "vac-lab-pjt1";
  const data = new TextEncoder().encode(`${SITE_PASSWORD}:${secret}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
