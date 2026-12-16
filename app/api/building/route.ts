import { NextResponse } from "next/server";
import { geocode } from "@/lib/server/kakao";
import { buildingDetail } from "@/lib/server/building";
import { isMock, mockBuilding } from "@/lib/server/mock";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const address = sp.get("address")?.trim();
  const dong = sp.get("dong") ?? "-";
  const ho = sp.get("ho") ?? "";
  if (!address || !ho) return NextResponse.json({ error: "주소와 호를 선택하세요." }, { status: 400 });
  if (isMock()) return NextResponse.json(mockBuilding(address, ho));
  try {
    const geo = await geocode(address);
    return NextResponse.json(await buildingDetail(geo, dong, ho));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
