export type PropertyType = "land" | "unit";

export interface LandInfo {
  demo?: boolean;
  address: string;
  /** 전체 지번 주소 */
  jibunAddress?: string;
  x: number; // 경도
  y: number; // 위도
  pnu: string;
  bcode: string; // 법정동코드 10자리
  mountain: boolean;
  bun: string;
  ji: string;
  /** 브이월드 원본 도로접면 (예: 중로각지) */
  roadRaw: string | null;
  /** 비준표 라벨 (예: 중로각지, 세로(가)) */
  roadKey: string | null;
  /** 맹지, 세로, 소로, 중로, 광대로 */
  roadGrade: string | null;
  /** 각지 / 한면 */
  roadSide: string | null;
  shapeRaw: string | null;
  /** 가장형, 정방형, 세장형, 사다리형, 부정형, 자루형 */
  shape: string | null;
  shapeKey: string | null; // 비준표 라벨
  height: string | null; // 저지, 평지, 완경사, 급경사, 고지
  useSit: string | null; // 토지이용상황 (원본)
  useSitKey: string | null; // 비준표 라벨
  area: number | null;
  zone: string | null; // 용도지역
  landUses: { name: string; relation: string }[];
  price: { value: number; year: string } | null;
  subway: { name: string; distance: number } | null;
  /** 필지 경계 (경도,위도) 링 목록 */
  parcel: [number, number][][] | null;
  errors?: string[];
}

export interface UnitList {
  demo?: boolean;
  /** 전체 지번 주소 */
  address?: string;
  dongs: { dong: string; hos: string[] }[];
}

export interface BuildingInfo {
  demo?: boolean;
  structure: string | null;
  purpose: string | null;
  approvalDate: string | null; // YYYY-MM-DD
  households: number | null;
  parking: number | null;
  elevators: number | null;
  floor: string | null;
  totalFloors: number | null;
  exclusiveArea: number | null;
  /** 공동주택가격 (공시가격) */
  aptPrice?: { value: number; year: string } | null;
  errors?: string[];
}

export interface BijunSide {
  roadKey: string | null;
  shapeKey: string | null;
  height: string | null;
  useSitKey: string | null;
  landUseIsCommercial?: boolean;
}

export interface BijunResult {
  year: string | null;
  giyuk: string | null;
  road: number | null;
  shape: number | null;
  height: number | null;
  useSit: number | null;
  /** 접면(각지/한면) = 도로접면 배율 ÷ 가로(도로 등급) 배율 */
  side: number | null;
  /** 가로조건 = 같은 접면 기준 도로 등급 배율 (같은 등급이면 1.00) */
  street: number | null;
  /** 획지조건 = 형상 × 접면 × 고저 */
  lot: number | null;
  /** 환경조건 = 토지이용상황 */
  env: number | null;
  error?: string;
}
