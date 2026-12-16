/**
 * 한국부동산원 토지가격비준표 열람 서비스 (https://sct.reb.or.kr) 실시간 조회
 * - 공식 API가 아니라 열람 화면이 사용하는 요청을 그대로 호출합니다.
 * - 사이트 구조가 바뀌면 이 파일만 수정하면 됩니다.
 * - 비준표 행 = 비교 기준(사례), 열 = 대상(본건), 값 = 본건/사례 가격배율
 */
const BASE = "https://sct.reb.or.kr";

export const ATTR = {
  useSit: "11", // 토지이용상황
  height: "13", // 고저
  shapeResidential: "14", // 형상(주거.공업) — 그 외 용도지역에서는 "형상"
  shapeCommercial: "15", // 형상(상업.주상)
  road: "17", // 도로접면
} as const;

async function post(path: string, params: Record<string, string>) {
  const res = await fetch(BASE + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "User-Agent": "Mozilla/5.0 (compatible; VAC-LAB/1.0)",
      Referer: BASE + "/reading/landReading.do",
    },
    body: new URLSearchParams(params),
    next: { revalidate: 60 * 60 * 24 * 7 },
  });
  if (!res.ok) throw new Error(`비준표 사이트 응답 오류 (${res.status})`);
  return res.text();
}

const strip = (s: string) =>
  s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();

function parseList(xml: string): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  for (const m of xml.matchAll(/<map[^>]*>([\s\S]*?)<\/map>/g)) {
    const obj: Record<string, string> = {};
    for (const f of m[1].matchAll(/<([A-Z0-9_]+)>([\s\S]*?)<\/\1>/g)) obj[f[1]] = strip(f[2]);
    out.push(obj);
  }
  return out;
}

export interface Matrix {
  cols: string[];
  rows: Record<string, number[]>;
}

function parseMatrix(html: string): Matrix | null {
  const start = html.indexOf('class="table03_excel"');
  if (start < 0) return null;
  const table = html.slice(start, html.indexOf("</table>", start));
  const head = table.match(/<tr class="header">([\s\S]*?)<\/tr>/);
  if (!head) return null;
  const cols = [...head[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => strip(m[1])).slice(1);
  const rows: Record<string, number[]> = {};
  for (const r of table.matchAll(/<tr class="row"[^>]*>([\s\S]*?)<\/tr>/g)) {
    const th = r[1].match(/<th[^>]*>([\s\S]*?)<\/th>/);
    if (!th) continue;
    const vals = [...r[1].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map((m) => {
      const attr = m[1].match(/val="([^"]*)"/);
      const v = Number(attr ? attr[1] : strip(m[2]));
      return Number.isFinite(v) ? v : NaN;
    });
    rows[strip(th[1])] = vals;
  }
  return cols.length ? { cols, rows } : null;
}

/** 본건 법정동코드 + 용도지역으로 비준표 지역모델 결정 */
export async function resolveModel(bcode: string, zone: string | null) {
  const sido = bcode.slice(0, 2);
  const sgg = bcode.slice(2, 5);
  const umd = bcode.slice(5, 10);
  const thisYear = new Date().getFullYear();

  for (const year of [String(thisYear), String(thisYear - 1)]) {
    const umds = parseList(await post("/reading/selectLandUmd.do", { year, sido, sgg }));
    const u = umds.find((x) => x.UMD_CD === umd);
    if (!u) continue;
    const giyuks = parseList(await post("/reading/selectLandGiyuk.do", { year, sido, sgg, umd }));
    const g = pickGiyuk(giyuks, zone);
    if (!g) return { year, sido, sgg, umd, regionGbn: u.REGION_GBN, giyuk: null, giyukName: null };
    return { year, sido, sgg, umd, regionGbn: u.REGION_GBN, giyuk: g.GIYUK_CD, giyukName: g.GIYUK_NM };
  }
  return null;
}

function pickGiyuk(list: Record<string, string>[], zone: string | null) {
  if (!list.length) return null;
  if (!zone) return list[0];
  const z = zone.replace(/\s/g, "");
  const special = ["준주거", "준공업"].find((k) => z.includes(k));
  if (special) {
    const hit = list.find((g) => g.GIYUK_NM.includes(special));
    if (hit) return hit;
  }
  // 예: 제2종일반주거지역 → "주거지역", 일반상업지역 → "상업지역", 자연녹지지역 → "자연녹지지역"
  const candidates = list
    .filter((g) => z.endsWith(g.GIYUK_NM) || z.includes(g.GIYUK_NM.replace("지역", "")))
    .filter((g) => special || !/준주거|준공업/.test(g.GIYUK_NM))
    .sort((a, b) => b.GIYUK_NM.length - a.GIYUK_NM.length);
  return candidates[0] || null;
}

export async function getMatrix(
  model: { year: string; sido: string; sgg: string; umd: string; regionGbn: string; giyuk: string },
  attr: string
) {
  const html = await post("/reading/landReading.do", { ...model, attr, fullData: "yes" });
  return parseMatrix(html);
}

/** 비준표에서 사례(행) → 본건(열) 배율 */
export function lookup(m: Matrix | null, caseKey: string | null, subjectKey: string | null) {
  if (!m || !caseKey || !subjectKey) return null;
  const row = m.rows[caseKey];
  const col = m.cols.indexOf(subjectKey);
  if (!row || col < 0) return null;
  const v = row[col];
  return Number.isFinite(v) && v > 0 ? v : null;
}
