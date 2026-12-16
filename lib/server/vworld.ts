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
