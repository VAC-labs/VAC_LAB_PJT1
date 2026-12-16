import type { BijunResult, BuildingInfo, LandInfo, UnitList } from "../types";
import { normalizeRoad, normalizeShape, normalizeUseSit } from "../normalize";

export const isMock = () => process.env.MOCK === "1";

export function mockLand(address: string): LandInfo {
  const isCase = address.includes("테헤란");
  const roadRaw = isCase ? "광대로한면" : "중로각지";
  const shapeRaw = isCase ? "가로장방" : "사다리형";
  const useSit = isCase ? "업무용" : "상업용";
  const r = normalizeRoad(roadRaw);
  const s = normalizeShape(shapeRaw);
  return {
    demo: true,
    address,
    jibunAddress: isCase ? "서울특별시 강남구 삼성동 159-8" : "서울특별시 강남구 삼성동 159",
    x: isCase ? 127.0586 : 127.0589,
    y: isCase ? 37.5085 : 37.5124,
    pnu: isCase ? "1168010500100160000" : "1168010500101590000",
    bcode: "1168010500",
    mountain: false,
    bun: isCase ? "16" : "159",
    ji: "0",
    roadRaw,
    roadKey: r.key,
    roadGrade: r.grade,
    roadSide: r.side,
    shapeRaw,
    shape: s.label,
    shapeKey: s.key,
    height: "평지",
    useSit,
    useSitKey: normalizeUseSit(useSit),
    area: isCase ? 12890.4 : 54158.3,
    zone: "일반상업지역",
    landUses: [
      { name: "일반상업지역", relation: "포함" },
      { name: "지구단위계획구역", relation: "포함" },
      { name: "대공방어협조구역", relation: "포함" },
      { name: "과밀억제권역", relation: "포함" },
      ...(isCase ? [] : [{ name: "중로2류(폭 15M~20M)", relation: "접합" }]),
    ],
    price: { value: isCase ? 47_800_000 : 52_300_000, year: "2026" },
    subway: isCase ? { name: "삼성역 2호선", distance: 120 } : { name: "삼성역 2호선", distance: 610 },
    parcel: null,
  };
}

export function mockUnits(): UnitList {
  return {
    demo: true,
    dongs: [
      { dong: "101동", hos: ["101호", "102호", "201호", "202호", "1501호"] },
      { dong: "102동", hos: ["101호", "301호", "1203호"] },
    ],
  };
}

export function mockBuilding(address: string, ho: string): BuildingInfo {
  const isCase = address.includes("테헤란");
  return {
    demo: true,
    structure: "철근콘크리트구조",
    purpose: isCase ? "업무시설" : "공동주택",
    approvalDate: isCase ? "2004-11-30" : "2009-06-15",
    households: isCase ? 220 : 448,
    parking: isCase ? 310 : 612,
    elevators: isCase ? 8 : 12,
    floor: `${parseInt(ho, 10) >= 1000 ? Math.floor(parseInt(ho, 10) / 100) : Math.floor(parseInt(ho, 10) / 100) || 1}층`,
    totalFloors: isCase ? 20 : 25,
    exclusiveArea: isCase ? 84.97 : 114.82,
    aptPrice: { value: isCase ? 1_320_000_000 : 1_874_000_000, year: "2026" },
  };
}

export function mockBijun(): BijunResult {
  return {
    year: "2026",
    giyuk: "상업지역",
    road: 0.95,
    side: 1.15,
    shape: 0.98,
    height: 1.0,
    useSit: 1.0,
    street: 0.95,
    lot: 0.98,
    env: 1.0,
  };
}
