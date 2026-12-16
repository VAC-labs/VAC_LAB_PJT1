/**
 * 로고 클릭 시 열리는 사이트 메뉴.
 * href 를 채우면 링크가 활성화됩니다. 비워 두면 "준비 중"으로 표시됩니다.
 * current: true 는 지금 이 사이트입니다.
 */
export interface MenuItem {
  category: "부동산" | "토지" | "건물";
  title: string;
  href: string;
  current?: boolean;
}

export const MENU: MenuItem[] = [
  { category: "부동산", title: "권리분석", href: "" },
  { category: "부동산", title: "실거래가 분석", href: "" },
  { category: "부동산", title: "가치형성요인 비교", href: "/", current: true },
  { category: "토지", title: "지적 개황도", href: "" },
  { category: "토지", title: "상세 위치도", href: "" },
  { category: "건물", title: "재조달원가 분석", href: "" },
  { category: "건물", title: "제시외건물 분석", href: "" },
];

export const COMPANY = "밸류맵감정평가법인";
/** 메뉴 드로워 부제 */
export const BRAND = "VAC lab.";
/** 상단 바 우측 문구 */
export const HEADER_NOTE = "데이터로 가치를 읽는 새로운 시작 © 2026 밸류맵감정평가법인 All rights reserved";
