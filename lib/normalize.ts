/** 브이월드 도로접면 → 비준표 라벨 / 등급 / 각지·한면 */
export function normalizeRoad(raw: string | null | undefined) {
  if (!raw) return { key: null, grade: null, side: null };
  const s = raw.replace(/\s/g, "");
  if (s.includes("맹지")) return { key: "맹지", grade: "맹지", side: "-" };

  if (s.startsWith("광대")) {
    if (s.includes("한면")) return { key: "광대한면", grade: "광대로", side: "한면" };
    if (s.includes("세각") || /-(세로|소로)/.test(s))
      return { key: "광대세각", grade: "광대로", side: "각지" };
    return { key: "광대소각", grade: "광대로", side: "각지" };
  }
  if (s.startsWith("중로")) {
    const corner = s.includes("각");
    return { key: corner ? "중로각지" : "중로한면", grade: "중로", side: corner ? "각지" : "한면" };
  }
  if (s.startsWith("소로")) {
    const corner = s.includes("각");
    return { key: corner ? "소로각지" : "소로한면", grade: "소로", side: corner ? "각지" : "한면" };
  }
  if (s.startsWith("세")) {
    const corner = s.startsWith("세각") || s.includes("각지");
    const kind = s.includes("불") ? "불" : "가";
    return {
      key: corner ? `세각(${kind})` : `세로(${kind})`,
      grade: "세로",
      side: corner ? "각지" : "한면",
    };
  }
  return { key: null, grade: raw, side: null };
}

/** 브이월드 형상 → 표시 분류 / 비준표 라벨 */
export function normalizeShape(raw: string | null | undefined) {
  if (!raw) return { label: null, key: null };
  const s = raw.replace(/\s/g, "");
  if (s.includes("정방")) return { label: "정방형", key: "정방형" };
  if (s.includes("가로장방") || s.includes("가장")) return { label: "가장형", key: "가장형" };
  if (s.includes("세로장방") || s.includes("세장")) return { label: "세장형", key: "세장형" };
  if (s.includes("사다리")) return { label: "사다리형", key: "사다리" };
  if (s.includes("자루")) return { label: "자루형", key: "자루형" };
  if (s.includes("삼각") || s.includes("부정")) return { label: "부정형", key: "부정형" };
  return { label: raw, key: null };
}

/** 브이월드 지형높이 → 고저 */
export function normalizeHeight(raw: string | null | undefined) {
  if (!raw) return null;
  for (const k of ["저지", "평지", "완경사", "급경사", "고지"]) if (raw.includes(k)) return k;
  return raw;
}

/** 브이월드 토지이용상황 → 비준표 라벨 */
export function normalizeUseSit(raw: string | null | undefined) {
  if (!raw) return null;
  const s = raw.replace(/\s/g, "");
  if (s.startsWith("주상")) return "주상복합";
  if (/^(상업|업무)/.test(s)) return "상업업무";
  if (/^(단독|연립|다세대|아파트|주거)/.test(s)) return "주거용";
  if (s.startsWith("공업")) return "공업용";
  if (s.includes("태양광")) return "태양광";
  if (s.startsWith("전")) return s.includes("창고") ? "전창고" : s.includes("축사") ? "전축사" : "전";
  if (s.startsWith("답")) return s.includes("창고") ? "답창고" : s.includes("축사") ? "답축사" : "답";
  if (s.startsWith("임야") || s.includes("토지임야") || s.includes("자연림")) return "임야";
  if (s.includes("특수")) return "특수필지";
  if (s.includes("공공") || s.includes("도로") || s.includes("하천")) return "공공용지";
  return "기타";
}

/** PNU 19자리 */
export function makePnu(bcode: string, mountain: boolean, bun: string | number, ji: string | number) {
  return (
    bcode +
    (mountain ? "2" : "1") +
    String(bun || 0).padStart(4, "0") +
    String(ji || 0).padStart(4, "0")
  );
}

export function verdict(ratio: number) {
  const r = Math.round(ratio * 1000) / 1000;
  if (r > 1) return "우세";
  if (r < 1) return "열세";
  return "대등";
}

export function rowSentence(label: string, ratio: number) {
  const v = verdict(ratio);
  const tail = v === "대등" ? "대등합니다" : v === "우세" ? "우세합니다" : "열세합니다";
  return `본건은 사례 대비 ${label}에서 ${tail}.`;
}

export function totalSentence(ratio: number) {
  const v = verdict(ratio);
  if (v === "대등") return "본건이 사례와 대등합니다.";
  return `본건이 사례 대비 ${v}합니다.`;
}

/** 도로접면 비준표 라벨 → 같은 등급의 '한면' 라벨 (가로조건 비교용) */
export function roadBaseKey(key: string | null) {
  if (!key) return null;
  if (key.startsWith("광대")) return "광대한면";
  if (key.startsWith("중로")) return "중로한면";
  if (key.startsWith("소로")) return "소로한면";
  const m = key.match(/^세[로각]\((가|불)\)$/);
  if (m) return `세로(${m[1]})`;
  return key; // 맹지
}
