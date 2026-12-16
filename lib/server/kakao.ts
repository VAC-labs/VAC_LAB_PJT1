const KAKAO = "https://dapi.kakao.com/v2/local";

function headers() {
  const key = process.env.KAKAO_REST_KEY;
  if (!key) throw new Error("KAKAO_REST_KEY 환경변수가 없습니다.");
  return { Authorization: `KakaoAK ${key}` };
}

export interface Geo {
  address: string;
  x: number;
  y: number;
  bcode: string;
  mountain: boolean;
  bun: string;
  ji: string;
}

/** 도로명/지번 주소 → 좌표 + 법정동코드 + 지번 */
export async function geocode(query: string): Promise<Geo> {
  const res = await fetch(`${KAKAO}/search/address.json?analyze_type=similar&query=${encodeURIComponent(query)}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`카카오 주소검색 실패 (${res.status}) ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const doc = json.documents?.[0];
  if (!doc) throw new Error(`주소를 찾을 수 없습니다: ${query}`);
  const a = doc.address; // 지번 주소 정보
  if (!a?.b_code) throw new Error(`지번 정보를 찾을 수 없습니다: ${query}`);
  return {
    address: doc.road_address?.address_name || a.address_name,
    x: Number(doc.x),
    y: Number(doc.y),
    bcode: a.b_code,
    mountain: a.mountain_yn === "Y",
    bun: a.main_address_no || "0",
    ji: a.sub_address_no || "0",
  };
}

/** 가장 가까운 지하철역 (직선거리, m) */
export async function nearestSubway(x: number, y: number) {
  const res = await fetch(
    `${KAKAO}/search/category.json?category_group_code=SW8&x=${x}&y=${y}&radius=20000&sort=distance&size=1`,
    { headers: headers(), next: { revalidate: 86400 } }
  );
  if (!res.ok) throw new Error(`카카오 지하철역 검색 실패 (${res.status}) ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const doc = json.documents?.[0];
  if (!doc) return null;
  // "삼성역 2호선" → 역명과 노선 그대로 사용
  return { name: doc.place_name as string, distance: Number(doc.distance) };
}
