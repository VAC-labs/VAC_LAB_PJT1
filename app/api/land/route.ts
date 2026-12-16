import { NextResponse } from "next/server";
import { geocode, nearestSubway } from "@/lib/server/kakao";
import { landCharacteristics, landPrice, landUses, parcelGeometry } from "@/lib/server/vworld";
import { isMock, mockLand } from "@/lib/server/mock";
import { makePnu, normalizeHeight, normalizeRoad, normalizeShape, normalizeUseSit } from "@/lib/normalize";
import type { LandInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

async function settle<T>(p: Promise<T>, errors: string[]): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    errors.push((e as Error).message);
    return null;
  }
}

export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address")?.trim();
  if (!address) return NextResponse.json({ error: "주소를 입력하세요." }, { status: 400 });
  if (isMock()) return NextResponse.json(mockLand(address));

  try {
    const geo = await geocode(address);
    const pnu = makePnu(geo.bcode, geo.mountain, geo.bun, geo.ji);
    const errors: string[] = [];

    const [chr, uses, price, subway, parcel] = await Promise.all([
      settle(landCharacteristics(pnu), errors),
      settle(landUses(pnu), errors),
      settle(landPrice(pnu), errors),
      settle(nearestSubway(geo.x, geo.y), errors),
      settle(parcelGeometry(pnu), errors),
    ]);

    const road = normalizeRoad(chr?.roadSide);
    const shape = normalizeShape(chr?.shape);
    const data: LandInfo = {
      address: geo.address,
      jibunAddress: geo.jibunAddress,
      x: geo.x,
      y: geo.y,
      pnu,
      bcode: geo.bcode,
      mountain: geo.mountain,
      bun: geo.bun,
      ji: geo.ji,
      roadRaw: chr?.roadSide ?? null,
      roadKey: road.key,
      roadGrade: road.grade,
      roadSide: road.side,
      shapeRaw: chr?.shape ?? null,
      shape: shape.label,
      shapeKey: shape.key,
      height: normalizeHeight(chr?.height),
      useSit: chr?.useSit ?? null,
      useSitKey: normalizeUseSit(chr?.useSit),
      area: chr?.area ?? null,
      zone: chr?.zone ?? null,
      landUses: uses ?? [],
      price: price ?? (chr?.price ? { value: chr.price, year: chr.stdrYear } : null),
      subway: subway ?? null,
      parcel: parcel ?? null,
      errors: errors.length ? errors : undefined,
    };
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
