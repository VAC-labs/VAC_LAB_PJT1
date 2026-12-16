import { NextResponse } from "next/server";
import { geocode } from "@/lib/server/kakao";
import { dongList, hoList } from "@/lib/server/building";
import { isMock, mockUnits } from "@/lib/server/mock";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const address = sp.get("address")?.trim();
  const dong = sp.get("dong");
  if (!address) return NextResponse.json({ error: "주소를 입력하세요." }, { status: 400 });
  if (isMock()) return NextResponse.json(mockUnits());
  try {
    const geo = await geocode(address);
    // dong 이 있으면 그 동의 호 목록, 없으면 동 목록만
    if (dong) return NextResponse.json({ address: geo.jibunAddress, dongs: [{ dong, hos: await hoList(geo, dong) }] });
    return NextResponse.json({ address: geo.jibunAddress, dongs: (await dongList(geo)).map((d) => ({ dong: d, hos: [] })) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
