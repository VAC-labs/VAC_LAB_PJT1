# 부동산 가치형성요인 비교 (VAC_LAB_PJT1)

본건과 사례의 가치형성요인을 비교하고 개별요인 비교치를 계산하는 Next.js 웹앱입니다.

- **토지**: 가로·접근·환경·획지·행정·기타조건 + 한국부동산원 토지가격비준표 배율
- **구분건물**: 외부요인(공시지가·접면도로·접근성) / 건물요인(구조·용도·사용승인일·세대수·주차대수·E/V) / 개별요인(층수·전유면적·향)
- 카카오맵에 본건(빨강)·사례(파랑) 표시, 지적도 토글
- 비교문구 자동 생성·복사, PDF 내보내기(브라우저 인쇄 → PDF로 저장)
- 로고 클릭 시 사이트 메뉴 드로워 (`lib/menu.ts`에서 링크 수정)

## 데이터 출처

| 항목 | 출처 |
|---|---|
| 주소 → 좌표·지번 | 카카오 로컬 API |
| 가장 가까운 지하철역 | 카카오 로컬 API (직선거리) |
| 도로접면·형상·고저·토지이용상황·용도지역 | 브이월드 토지특성 |
| 토지이용계획 | 브이월드 토지이용계획 |
| 개별공시지가 | 브이월드 개별공시지가 |
| 구조·용도·사용승인일·세대수·주차·E/V·층·전유면적 | 공공데이터포털 건축HUB 건축물대장 |
| 비준표 배율 | 한국부동산원 비준표 열람(sct.reb.or.kr) 실시간 조회 |

비준표는 본건 법정동·용도지역의 지역비준표에서 `사례(행) → 본건(열)` 값을 읽습니다.
가로조건 = 도로접면, 획지조건 = 형상 × 고저, 환경조건 = 토지이용상황.
공식 API가 아니므로 사이트 구조가 바뀌면 `lib/server/reb.ts`를 수정해야 합니다.

## 환경변수

`.env.example`을 참고해 Vercel 프로젝트의 Environment Variables에 등록합니다.

| 이름 | 설명 |
|---|---|
| `NEXT_PUBLIC_KAKAO_JS_KEY` | 카카오 JavaScript 키 (플랫폼 > Web에 배포 도메인 등록) |
| `KAKAO_REST_KEY` | 카카오 REST API 키 |
| `VWORLD_KEY` | 브이월드 인증키 |
| `VWORLD_DOMAIN` | 브이월드 키 발급 시 등록한 도메인 |
| `DATA_GO_KR_KEY` | 공공데이터포털 인증키(Decoding) — 건축물대장 |
| `MOCK` | `1`이면 키 없이 데모 데이터 사용 |

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 키 입력
npm run dev
```

## 배포

Vercel에서 GitHub 저장소를 Import → 환경변수 입력 → Deploy.
서버 함수는 `vercel.json`에서 서울 리전(`icn1`)으로 고정되어 있습니다(국내 공공 API 접속 안정성).

## 공통 메뉴 (다른 사이트에서 재사용)

로고를 누르면 열리는 메뉴는 **`public/menu.json` 한 파일**에서 관리합니다.
배포 후 주소: `https://vac-lab-pjt-1.vercel.app/menu.json` (CORS 허용, 1분 캐시)

- 메뉴를 고치려면 이 파일만 수정해 `main`에 푸시하면 됩니다. 이 파일을 불러가는 모든 사이트에 약 1분 안에 반영됩니다.
- 지금 사이트 주소(호스트)와 같으면 "현재", 나머지는 화살표(→)로 표시되고 같은 창에서 열립니다. `href`가 비어 있으면 눌러도 이동하지 않습니다.
- 로고 이미지도 `https://vac-lab-pjt-1.vercel.app/logo.png`로 공유됩니다.

```json
{
  "company": "밸류맵감정평가법인",
  "brand": "VAC lab.",
  "logo": "https://vac-lab-pjt-1.vercel.app/logo.png",
  "items": [{ "category": "부동산", "title": "권리분석", "href": "https://..." }]
}
```

### 새 사이트에서 쓰는 법 (Next.js / React)

1. 이 저장소의 `components/MenuDrawer.tsx`, `lib/menu.ts`, `app/globals.css`의 `/* ── 메뉴 드로워 ── */` 부분을 복사합니다.
2. `lib/menu.ts`의 `MENU_URL`을 절대 주소로 바꿉니다.
   ```ts
   export const MENU_URL = "https://vac-lab-pjt-1.vercel.app/menu.json";
   ```
3. 새 사이트 주소를 `menu.json`의 해당 항목 `href`에 넣고 푸시합니다. 그러면 새 사이트에서는 그 항목이 "현재"로 표시됩니다.

## 로그인 (VAC lab 공통)

비밀번호 화면은 별도 사이트 **VAC_LAB_LOGIN**(https://github.com/VAC-labs/VAC_LAB_LOGIN)에서 처리합니다.
- `middleware.ts`: 로그인 쿠키가 없으면 로그인 사이트로 보냄, `/api/*`는 401
- `app/api/auth/callback/route.ts`: 로그인 사이트가 준 입장권을 확인해 쿠키 저장
- `lib/sso.ts`: 로그인 사이트 공개키로 입장권 서명 확인. 로그인 사이트 주소는 `LOGIN_URL` 환경변수, 없으면 `public/menu.json`의 `"login"`
