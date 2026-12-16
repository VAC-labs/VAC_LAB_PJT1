const VW = "https://api.vworld.kr/ned/data";

async function call(path: string, params: Record<string, string>) {
  const key = process.env.VWORLD_KEY;
  if (!key) throw new Error("VWORLD_KEY 환경변수가 없습니다.");
  const q = new URLSearchParams({
    key,
    domain: process.env.VWORLD_DOMAIN || "",
    format: "json",
    numOfRows: "100",
    pageNo: "1",
    ...params,
  });
  const res = await fetch(`${VW}/${path}?${q}`, { next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`브이월드 ${path} 실패 (${res.status})`);
  return res.json();
}

function fields(json: any, root: string): any[] {
  const f = json?.[root]?.field;
  if (!f) return [];
  return Array.isArray(f) ? f : [f];
}

function latest<T extends { stdrYear?: string }>(rows: T[]): T | null {
  if (!rows.length) return null;
  return [...rows].sort((a, b) => Number(b.stdrYear || 0) - Number(a.stdrYear || 0))[0];
}

/** 토지특성 (도로접면, 형상, 지형높이, 이용상황, 면적, 용도지역, 공시지가) */
export async function landCharacteristics(pnu: string) {
  const json = await call("getLandCharacteristics", { pnu });
  const row = latest(fields(json, "landCharacteristicss"));
  if (!row) return null;
  return {
    stdrYear: row.stdrYear as string,
    roadSide: (row.roadSideCodeNm as string) || null,
    shape: (row.tpgrphFrmCodeNm as string) || null,
    height: (row.tpgrphHgCodeNm as string) || null,
    useSit: (row.ladUseSittnNm as string) || null,
    area: row.lndpclAr ? Number(row.lndpclAr) : null,
    zone: (row.prposArea1Nm as string) || null,
    price: row.pblntfPclnd ? Number(row.pblntfPclnd) : null,
  };
}

/** 토지이용계획 */
export async function landUses(pnu: string) {
  const json = await call("getLandUseAttr", { pnu });
  const rows = fields(json, "landUses");
  const seen = new Set<string>();
  const out: { name: string; relation: string }[] = [];
  for (const r of rows) {
    const name = r.prposAreaDstrcCodeNm as string;
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, relation: (r.cnflcAtNm as string) || "" });
  }
  return out;
}

/** 개별공시지가 (최신 연도) */
export async function landPrice(pnu: string) {
  const json = await call("getIndvdLandPriceAttr", { pnu });
  const row = latest(fields(json, "indvdLandPrices"));
  if (!row) return null;
  return { value: Number(row.pblntfPclnd), year: String(row.stdrYear) };
}

/** 연속지적도 필지 경계 (EPSG:4326) */
export async function parcelGeometry(pnu: string): Promise<[number, number][][] | null> {
  const key = process.env.VWORLD_KEY;
  if (!key) throw new Error("VWORLD_KEY 환경변수가 없습니다.");
  const q = new URLSearchParams({
    service: "data",
    version: "2.0",
    request: "GetFeature",
    data: "LP_PA_CBND_BUBUN",
    key,
    domain: process.env.VWORLD_DOMAIN || "",
    attrFilter: `pnu:=:${pnu}`,
    geometry: "true",
    attribute: "false",
    format: "json",
    crs: "EPSG:4326",
    size: "1",
  });
  const res = await fetch(`https://api.vworld.kr/req/data?${q}`, { next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`브이월드 지적도 실패 (${res.status})`);
  const json = await res.json();
  const geom = json?.response?.result?.featureCollection?.features?.[0]?.geometry;
  if (!geom) return null;
  const polys: number[][][][] = geom.type === "MultiPolygon" ? geom.coordinates : geom.type === "Polygon" ? [geom.coordinates] : [];
  // 각 폴리곤의 외곽 링만 사용
  return polys.map((p) => p[0].map(([x, y]) => [x, y] as [number, number]));
}

/**
 * 공동주택가격 (공시가격) — 동·호 단위
 * 동/호 표기가 "101동"/"101" 등으로 다를 수 있어 몇 가지 형태로 시도
 */
export async function apartPrice(pnu: string, dong: string, ho: string) {
  const strip = (v: string, suffix: string) => v.replace(new RegExp(`${suffix}$`), "");
  const dongs = dong === "-" ? [""] : [dong, strip(dong, "동")];
  const hos = [ho, strip(ho, "호")];
  const thisYear = new Date().getFullYear();
  for (const stdrYear of [String(thisYear), String(thisYear - 1)]) {
    for (const d of dongs) {
      for (const h of hos) {
        const params: Record<string, string> = { pnu, stdrYear, hoNm: h };
        if (d) params.dongNm = d;
        const json = await call("getApartHousingPriceAttr", params);
        const rows = fields(json, "apartHousingPrices");
        const row = rows.find((r) => String(r.hoNm ?? "").replace(/호$/, "") === strip(h, "호")) ?? rows[0];
        const value = Number(row?.pblntfPc);
        if (row && value > 0) return { value, year: String(row.stdrYear ?? stdrYear) };
      }
    }
  }
  return null;
}
