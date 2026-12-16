import { NextResponse } from "next/server";
import { ATTR, getMatrix, lookup, resolveModel } from "@/lib/server/reb";
import { isMock, mockBijun } from "@/lib/server/mock";
import type { BijunResult, BijunSide } from "@/lib/types";
import { roadBaseKey } from "@/lib/normalize";

export const dynamic = "force-dynamic";

interface Body {
  bcode: string; // 본건 법정동코드
  zone: string | null; // 본건 용도지역
  subject: BijunSide;
  case: BijunSide;
}

const round = (v: number) => Math.round(v * 100) / 100;

export async function POST(req: Request) {
  const body = (await req.json()) as Body;
  if (isMock()) return NextResponse.json(mockBijun());

  const empty: BijunResult = {
    year: null, giyuk: null, road: null, shape: null, height: null, useSit: null,
    side: null, street: null, lot: null, env: null,
  };
  try {
    const model = await resolveModel(body.bcode, body.zone);
    if (!model) return NextResponse.json({ ...empty, error: "해당 지역의 비준표를 찾을 수 없습니다." });
    if (!model.giyuk)
      return NextResponse.json({ ...empty, year: model.year, error: `용도지역(${body.zone ?? "-"})에 맞는 비준표가 없습니다.` });

    const m = { year: model.year, sido: model.sido, sgg: model.sgg, umd: model.umd, regionGbn: model.regionGbn, giyuk: model.giyuk };
    // 주거·준주거·공업·준공업(1,2,5,6)은 형상 표가 둘: 상업·주상 이용이면 15, 아니면 14
    const twoShapes = ["1", "2", "5", "6"].includes(model.giyuk);
    const commercial = body.subject.useSitKey === "상업업무" || body.subject.useSitKey === "주상복합";
    const shapeAttr = twoShapes && commercial ? ATTR.shapeCommercial : ATTR.shapeResidential;

    const [road, shape, height, useSit] = await Promise.all([
      getMatrix(m, ATTR.road),
      getMatrix(m, shapeAttr),
      getMatrix(m, ATTR.height),
      getMatrix(m, ATTR.useSit),
    ]);

    const r = lookup(road, body.case.roadKey, body.subject.roadKey);
    // 가로조건: 같은 '한면' 기준으로 도로 등급만 비교 → 같은 등급이면 1.00
    const street = lookup(road, roadBaseKey(body.case.roadKey), roadBaseKey(body.subject.roadKey));
    // 접면(각지/한면): 전체 도로접면 배율에서 등급 차이를 뺀 나머지
    const side = r !== null && street ? round(r / street) : null;
    const s = lookup(shape, body.case.shapeKey, body.subject.shapeKey);
    const h = lookup(height, body.case.height, body.subject.height);
    const u = lookup(useSit, body.case.useSitKey, body.subject.useSitKey);

    const result: BijunResult = {
      year: model.year,
      giyuk: model.giyukName,
      road: r,
      shape: s,
      height: h,
      useSit: u,
      side,
      street,
      lot: s !== null || h !== null || side !== null ? round((s ?? 1) * (side ?? 1) * (h ?? 1)) : null,
      env: u,
    };
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ ...empty, error: (e as Error).message });
  }
}
