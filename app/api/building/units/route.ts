import { NextResponse } from "next/server";
import { geocode } from "@/lib/server/kakao";
import { unitList } from "@/lib/server/building";
import { isMock, mockUnits } from "@/lib/server/mock";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address")?.trim();
  if (!address) return NextResponse.json({ error: "주소를 입력하세요." }, { status: 400 });
  if (isMock()) return NextResponse.json(mockUnits());
  try {
    const geo = await geocode(address);
    return NextResponse.json({ dongs: await unitList(geo) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
