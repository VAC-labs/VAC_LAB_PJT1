import type { Geo } from "./kakao";

const HUB = "https://apis.data.go.kr/1613000/BldRgstHubService";

async function call(op: string, geo: Geo, extra: Record<string, string> = {}) {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) throw new Error("DATA_GO_KR_KEY 환경변수가 없습니다.");
  const q = new URLSearchParams({
    serviceKey: key,
    sigunguCd: geo.bcode.slice(0, 5),
    bjdongCd: geo.bcode.slice(5, 10),
    platGbCd: geo.mountain ? "1" : "0",
    bun: geo.bun.padStart(4, "0"),
    ji: geo.ji.padStart(4, "0"),
    _type: "json",
    numOfRows: "100",
    pageNo: "1",
    ...extra,
  });
  let res: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    res = await fetch(`${HUB}/${op}?${q}`, { next: { revalidate: 86400 } });
    if (res.status !== 429) break;
    await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
  }
  if (!res || !res.ok) throw new Error(`건축물대장 ${op} 실패 (${res?.status})`);
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`건축물대장 응답 오류: ${text.slice(0, 120)}`);
  }
  const body = json?.response?.body;
  const items = body?.items?.item;
  const list = !items ? [] : Array.isArray(items) ? items : [items];
  return { list, total: Number(body?.totalCount || list.length) };
}

/** 한 페이지 최대 100건 → 나머지 페이지를 4개씩 병렬 조회 (최대 200페이지) */
async function callAll(op: string, geo: Geo, extra: Record<string, string> = {}) {
  const first = await call(op, geo, extra);
  const all = [...first.list];
  const pages = Math.min(Math.ceil(first.total / 100), 200);
  for (let start = 2; start <= pages; start += 4) {
    const batch = [];
    for (let p = start; p < start + 4 && p <= pages; p++) batch.push(call(op, geo, { ...extra, pageNo: String(p) }));
    for (const res of await Promise.all(batch)) all.push(...res.list);
  }
  return all;
}

const clean = (s: unknown) => String(s ?? "").trim();

const sortKo = (a: string, b: string) => a.localeCompare(b, "ko", { numeric: true });

/** 동 목록 (표제부 기준). 동 구분이 없으면 "-" */
export async function dongList(geo: Geo) {
  const titles = await callAll("getBrTitleInfo", geo);
  const dongs = new Set<string>();
  for (const t of titles) {
    if (clean(t.mainAtchGbCdNm) === "부속건축물") continue;
    dongs.add(clean(t.dongNm) || "-");
  }
  // 동 이름이 있는 건물이 있으면 동 없는 표제부(상가·관리동 등)는 뒤로
  return [...dongs].sort((a, b) => (a === "-" ? 1 : b === "-" ? -1 : sortKo(a, b)));
}

/** 선택한 동의 호 목록 (전유부) */
export async function hoList(geo: Geo, dong: string) {
  const d = dong === "-" ? "" : dong;
  const rows = await callAll("getBrExposInfo", geo, d ? { dongNm: d } : {});
  const hos = new Set<string>();
  for (const r of rows) {
    if (d && clean(r.dongNm) !== d) continue;
    const ho = clean(r.hoNm);
    if (ho) hos.add(ho);
  }
  return [...hos].sort(sortKo);
}

/** 표제부 + 전유공용면적 → 건물요인·개별요인 */
export async function buildingDetail(geo: Geo, dong: string, ho: string) {
  const [titles, recaps] = await Promise.all([
    callAll("getBrTitleInfo", geo),
    callAll("getBrRecapTitleInfo", geo).catch(() => []),
  ]);
  const recap = recaps[0];
  const d = dong === "-" ? "" : dong;
  const title =
    titles.find((t) => clean(t.dongNm) === d) ||
    titles.find((t) => d && clean(t.dongNm).replace(/동$/, "") === d.replace(/동$/, "")) ||
    titles.find((t) => clean(t.mainAtchGbCdNm) === "주건축물") ||
    titles[0];

  const areas = await callAll("getBrExposPubuseAreaInfo", geo, { ...(d ? { dongNm: d } : {}), hoNm: ho });
  const mine = areas.filter((a) => clean(a.hoNm) === ho && (!d || clean(a.dongNm) === d));
  const excl = mine.filter((a) => clean(a.exposPubuseGbCdNm).includes("전유"));
  const exclusiveArea = excl.reduce((s, a) => s + Number(a.area || 0), 0) || null;
  const floorRow = excl[0] || mine[0];

  const num = (v: unknown) => (v === undefined || v === null || v === "" ? 0 : Number(v));
  const pk = (t: any) => num(t.indrMechUtcnt) + num(t.indrAutoUtcnt) + num(t.oudrMechUtcnt) + num(t.oudrAutoUtcnt);
  // 단지 전체 규모는 총괄표제부 우선, 없으면 동 표제부
  const parking = (recap && (num(recap.totPkngCnt) || pk(recap))) || (title ? pk(title) : null) || null;
  const elevators = title ? num(title.rideUseElvtCnt) + num(title.emgenUseElvtCnt) : null;
  const apr = clean(title?.useAprDay);

  let floor: string | null = null;
  if (floorRow) {
    const n = clean(floorRow.flrNo);
    const under = clean(floorRow.flrGbCdNm).includes("지하");
    floor = n ? `${under ? "B" : ""}${n}층` : clean(floorRow.flrNoNm) || null;
  }

  return {
    structure: clean(title?.strctCdNm) || null,
    purpose: clean(title?.mainPurpsCdNm) || null,
    approvalDate: apr.length === 8 ? `${apr.slice(0, 4)}-${apr.slice(4, 6)}-${apr.slice(6, 8)}` : apr || null,
    households: (recap && num(recap.hhldCnt)) || (title ? num(title.hhldCnt) || num(title.hoCnt) || null : null),
    parking,
    elevators,
    floor,
    totalFloors: title ? num(title.grndFlrCnt) || null : null,
    exclusiveArea: exclusiveArea ? Math.round(exclusiveArea * 100) / 100 : null,
  };
}
