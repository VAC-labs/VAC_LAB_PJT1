"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Logo from "./Logo";
import MenuDrawer from "./MenuDrawer";
import KakaoMap from "./KakaoMap";
import { HEADER_NOTE } from "@/lib/menu";
import { roadBaseKey, totalSentence, verdict } from "@/lib/normalize";
import type { BijunResult, BuildingInfo, LandInfo, PropertyType, UnitList } from "@/lib/types";

type Cell = string | string[] | null;
interface Item {
  key: string;
  label?: string;
  s: Cell;
  c: Cell;
  manual?: boolean;
  /** 목록을 집합으로 비교 (행정조건) */
  setCompare?: boolean;
  bijun?: { value: number | null; note?: string };
  /** 차이가 있어도 강조하지 않음 */
  noHighlight?: boolean;
  /** 한 칸에 여러 상자로 나눠 보여줄 세부 항목 (획지조건: 형상·접면·고저) */
  parts?: Item[];
}
interface Group {
  id: string;
  title: string;
  items: Item[];
  /** 요약 문구 괄호 안에 값 대신 항목명을 쓸지 */
  summaryByLabel?: boolean;
  /** 요약 문구에 괄호를 붙이지 않음 */
  noSummaryDetail?: boolean;
  tall?: boolean;
}

const fmtNum = (n: number | null | undefined, unit = "") =>
  n === null || n === undefined ? null : `${n.toLocaleString("ko-KR")}${unit}`;
const fmtDist = (s: LandInfo["subway"]): Cell => (s ? [`${s.distance.toLocaleString("ko-KR")}m`, `(${s.name})`] : null);
const fmtPrice = (p: LandInfo["price"]): Cell => (p ? [`${p.value.toLocaleString("ko-KR")}원/㎡`, `(${p.year}년)`] : null);
const fmtApt = (p?: { value: number; year: string } | null): Cell =>
  p ? [`${p.value.toLocaleString("ko-KR")}원`, `(${p.year}년)`] : null;
const pair = (a?: string | null, b?: string | null) => (a && b ? `(${a}/${b})` : undefined);

const norm = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, "").trim();
const lines = (v: Cell) => (v === null ? [] : Array.isArray(v) ? v : [v]);

const PRINT_W = 718; // A4 세로 여백 10mm 기준 본문 폭(px)
const PRINT_MAP_H = 420;

function preparePrintMap() {
  const el = document.querySelector<HTMLElement>(".map-wrap");
  if (!el) return;
  const { width, height } = el.getBoundingClientRect();
  if (!width || !height) return;
  const scale = PRINT_W / width;
  const offset = Math.max(0, (height * scale - PRINT_MAP_H) / 2);
  const root = document.documentElement.style;
  root.setProperty("--map-w", `${width}px`);
  root.setProperty("--map-h", `${height}px`);
  root.setProperty("--map-scale", String(scale));
  root.setProperty("--map-shift", `${-offset}px`);
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(json.error || `요청 실패 (${res.status})`);
  return json as T;
}

export default function App() {
  const [type, setType] = useState<PropertyType>("land");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sAddr, setSAddr] = useState("");
  const [cAddr, setCAddr] = useState("");
  /** 동 목록을 마지막으로 불러온 주소 (같은 주소면 다시 부르지 않음) */
  const unitsAddr = useRef<{ s: string; c: string }>({ s: "", c: "" });
  const [sUnits, setSUnits] = useState<UnitList | null>(null);
  const [cUnits, setCUnits] = useState<UnitList | null>(null);
  const [sDong, setSDong] = useState("");
  const [sHo, setSHo] = useState("");
  const [cDong, setCDong] = useState("");
  const [cHo, setCHo] = useState("");
  const [sLand, setSLand] = useState<LandInfo | null>(null);
  const [cLand, setCLand] = useState<LandInfo | null>(null);
  const [sBld, setSBld] = useState<BuildingInfo | null>(null);
  const [cBld, setCBld] = useState<BuildingInfo | null>(null);
  const [bijun, setBijun] = useState<BijunResult | null>(null);
  const [ratios, setRatios] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [summaryEdit, setSummaryEdit] = useState<{ base: string; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  /** 선택한 동의 호 목록 */
  const loadHos = useCallback(async (side: "s" | "c", address: string, dong: string) => {
    const setUnits = side === "s" ? setSUnits : setCUnits;
    const setHo = side === "s" ? setSHo : setCHo;
    setHo("");
    if (!dong) return;
    try {
      const u = await getJson<UnitList>(
        `/api/building/units?address=${encodeURIComponent(address)}&dong=${encodeURIComponent(dong)}`
      );
      const hos = u.dongs.find((d) => d.dong === dong)?.hos ?? [];
      setUnits((prev) => (prev ? { ...prev, dongs: prev.dongs.map((d) => (d.dong === dong ? { ...d, hos } : d)) } : prev));
      setHo(hos[0] ?? "");
    } catch (e) {
      setNotices((n) => [...n, `${side === "s" ? "본건" : "사례"} 호 목록: ${(e as Error).message}`]);
    }
  }, []);

  /** 동 목록 → 첫 동의 호 목록 */
  const loadUnits = useCallback(
    async (side: "s" | "c", address: string) => {
      const addr = address.trim();
      if (!addr || unitsAddr.current[side] === addr) return null;
      unitsAddr.current[side] = addr;
      const who = side === "s" ? "본건" : "사례";
      try {
        const u = await getJson<UnitList>(`/api/building/units?address=${encodeURIComponent(addr)}`);
        if (u.address) {
          (side === "s" ? setSAddr : setCAddr)(u.address);
          unitsAddr.current[side] = u.address;
        }
        if (!u.dongs.length) {
          setNotices((n) => [...n, `${who}: 구분건물(집합건물) 정보가 없는 주소입니다.`]);
        }
        const first = u.dongs[0]?.dong ?? "";
        (side === "s" ? setSUnits : setCUnits)(u);
        (side === "s" ? setSDong : setCDong)(first);
        await loadHos(side, u.address || address, first);
        return u;
      } catch (e) {
        unitsAddr.current[side] = "";
        setNotices((n) => [...n, `${who} 동 목록: ${(e as Error).message}`]);
        return null;
      }
    },
    [loadHos]
  );

  /** 토지/구분건물 전환: 주소와 조회 결과를 모두 초기화 */
  function changeType(t: PropertyType) {
    setType(t);
    setRatios({});
    setTouched({});
    setOverrides({});
    setSummaryEdit(null);
    setSAddr("");
    setCAddr("");
    setSUnits(null);
    setCUnits(null);
    setSDong("");
    setSHo("");
    setCDong("");
    setCHo("");
    unitsAddr.current = { s: "", c: "" };
    setSLand(null);
    setCLand(null);
    setSBld(null);
    setCBld(null);
    setBijun(null);
    setNotices([]);
  }

  async function search() {
    // 본건·사례 중 하나만 입력해도 조회 (입력한 쪽만)
    const hasS = !!sAddr.trim();
    const hasC = !!cAddr.trim();
    if (!hasS && !hasC) {
      setNotices(["주소를 입력하세요."]);
      return;
    }
    setLoading(true);
    setNotices([]);
    setOverrides({});
    const errs: string[] = [];
    try {
      const [s, c] = await Promise.all([
        hasS
          ? getJson<LandInfo>(`/api/land?address=${encodeURIComponent(sAddr)}`).catch((e) => {
              errs.push(`본건: ${e.message}`);
              return null;
            })
          : null,
        hasC
          ? getJson<LandInfo>(`/api/land?address=${encodeURIComponent(cAddr)}`).catch((e) => {
              errs.push(`사례: ${e.message}`);
              return null;
            })
          : null,
      ]);
      setSLand(s);
      setCLand(c);
      // 인식된 주소는 전체 지번 주소로 바꿔 넣음
      if (s?.jibunAddress) setSAddr(s.jibunAddress);
      if (c?.jibunAddress) setCAddr(c.jibunAddress);
      s?.errors?.forEach((m) => errs.push(`본건: ${m}`));
      c?.errors?.forEach((m) => errs.push(`사례: ${m}`));

      if (type === "unit") {
        const fetchB = async (addr: string, dong: string, ho: string, who: string) => {
          if (!addr.trim()) return null;
          if (!ho) {
            errs.push(`${who}: 동·호를 선택하세요.`);
            return null;
          }
          return getJson<BuildingInfo>(
            `/api/building?address=${encodeURIComponent(addr)}&dong=${encodeURIComponent(dong)}&ho=${encodeURIComponent(ho)}`
          ).catch((e) => {
            errs.push(`${who} 건축물대장: ${e.message}`);
            return null;
          });
        };
        const [sb, cb] = await Promise.all([fetchB(sAddr, sDong, sHo, "본건"), fetchB(cAddr, cDong, cHo, "사례")]);
        sb?.errors?.forEach((m) => errs.push(`본건: ${m}`));
        cb?.errors?.forEach((m) => errs.push(`사례: ${m}`));
        setSBld(sb);
        setCBld(cb);
        setBijun(null);
      } else if (s && c) {
        const b = await getJson<BijunResult>("/api/bijun", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bcode: s.bcode,
            zone: s.zone,
            subject: { roadKey: s.roadKey, shapeKey: s.shapeKey, height: s.height, useSitKey: s.useSitKey },
            case: { roadKey: c.roadKey, shapeKey: c.shapeKey, height: c.height, useSitKey: c.useSitKey },
          }),
        }).catch((e) => {
          errs.push(`비준표: ${e.message}`);
          return null;
        });
        if (b?.error) errs.push(`비준표: ${b.error}`);
        setBijun(b);
      } else {
        // 한쪽만 조회한 경우 비준표는 비교할 대상이 없음
        setBijun(null);
      }
    } finally {
      setNotices(errs);
      setLoading(false);
    }
  }

  const groups: Group[] = useMemo(() => {
    const s = sLand;
    const c = cLand;
    if (type === "land") {
      const admin = (l: LandInfo | null): Cell =>
        l
          ? [
              ...(l.zone ? [l.zone] : []),
              ...l.landUses.filter((u) => u.name !== l.zone).map((u) => (u.relation ? `${u.name} (${u.relation})` : u.name)),
            ]
          : null;
      return [
        {
          id: "street", title: "가로조건",
          items: [{ key: "road", s: s?.roadGrade ?? null, c: c?.roadGrade ?? null,
            bijun: { value: bijun?.street ?? null, note: pair(roadBaseKey(s?.roadKey ?? null), roadBaseKey(c?.roadKey ?? null)) } }],
        },
        { id: "access", title: "접근조건", items: [{ key: "subway", s: fmtDist(s?.subway ?? null), c: fmtDist(c?.subway ?? null) }] },
        {
          id: "env", title: "환경조건",
          items: [{ key: "useSit", s: s?.useSit ?? null, c: c?.useSit ?? null,
            bijun: { value: bijun?.env ?? null, note: pair(s?.useSitKey, c?.useSitKey) } }],
        },
        {
          id: "lot", title: "획지조건",
          items: [{
            key: "lot", s: null, c: null,
            parts: [
              { key: "shape", s: s?.shape ?? null, c: c?.shape ?? null, bijun: { value: bijun?.shape ?? null, note: pair(s?.shapeKey, c?.shapeKey) } },
              { key: "side", s: s?.roadSide ?? null, c: c?.roadSide ?? null, bijun: { value: bijun?.side ?? null, note: pair(s?.roadKey, c?.roadKey) } },
              { key: "height", s: s?.height ?? null, c: c?.height ?? null, bijun: { value: bijun?.height ?? null, note: pair(s?.height, c?.height) } },
            ],
          }],
        },
        { id: "admin", title: "행정조건", items: [{ key: "admin", s: admin(s), c: admin(c), setCompare: true }], tall: true, noSummaryDetail: true },
        { id: "etc", title: "기타조건", items: [{ key: "price", s: fmtPrice(s?.price ?? null), c: fmtPrice(c?.price ?? null), noHighlight: true }] },
      ];
    }
    const sb = sBld;
    const cb = cBld;
    const floor = (b: BuildingInfo | null) => (b?.floor ? `${b.floor}${b.totalFloors ? ` / ${b.totalFloors}층` : ""}` : null);
    return [
      {
        id: "ext", title: "외부요인", summaryByLabel: true,
        items: [
          { key: "price", label: "공시지가", s: fmtPrice(s?.price ?? null), c: fmtPrice(c?.price ?? null) },
          { key: "road", label: "접면도로", s: s?.roadKey ?? null, c: c?.roadKey ?? null },
          { key: "access", label: "접근성", s: fmtDist(s?.subway ?? null), c: fmtDist(c?.subway ?? null) },
        ],
      },
      {
        id: "bld", title: "건물요인", summaryByLabel: true,
        items: [
          { key: "structure", label: "구조", s: sb?.structure ?? null, c: cb?.structure ?? null },
          { key: "purpose", label: "용도", s: sb?.purpose ?? null, c: cb?.purpose ?? null },
          { key: "approval", label: "사용승인일", s: sb?.approvalDate ?? null, c: cb?.approvalDate ?? null },
          { key: "households", label: "세대수", s: fmtNum(sb?.households, "세대"), c: fmtNum(cb?.households, "세대") },
          { key: "parking", label: "주차대수", s: fmtNum(sb?.parking, "대"), c: fmtNum(cb?.parking, "대") },
          { key: "elevator", label: "E/V", s: fmtNum(sb?.elevators, "대"), c: fmtNum(cb?.elevators, "대") },
        ],
      },
      {
        id: "ind", title: "개별요인", summaryByLabel: true,
        items: [
          { key: "floor", label: "층수", s: floor(sb), c: floor(cb) },
          { key: "area", label: "전유면적", s: fmtNum(sb?.exclusiveArea, "㎡"), c: fmtNum(cb?.exclusiveArea, "㎡") },
          { key: "aptPrice", label: "공동주택가격", s: fmtApt(sb?.aptPrice), c: fmtApt(cb?.aptPrice) },
        ],
      },
    ];
  }, [type, sLand, cLand, sBld, cBld, bijun]);

  /** 사용자가 고친 값까지 반영한 표시값 */
  const shown = useCallback(
    (item: Item, side: "s" | "c"): Cell => {
      const v = side === "s" ? item.s : item.c;
      if (Array.isArray(v)) return v;
      const o = overrides[`${item.key}:${side}`];
      return o !== undefined ? o : v;
    },
    [overrides]
  );

  /** 본건·사례 차이: 줄 단위 true = 다름 */
  const diffOf = useCallback(
    (item: Item): { s: boolean[]; c: boolean[]; any: boolean } => {
      if (item.parts) {
        const any = item.parts.some((p) => diffOf(p).any);
        return { s: [any], c: [any], any };
      }
      const s = lines(shown(item, "s"));
      const c = lines(shown(item, "c"));
      const none = { s: s.map(() => false), c: c.map(() => false), any: false };
      if (!s.length || !c.length || item.noHighlight) return none;
      // 비준표 배율이 1.00이면 차이로 보지 않음
      if (item.bijun?.value != null && Math.abs(item.bijun.value - 1) < 0.005) return none;
      if (item.setCompare) {
        const sSet = new Set(s.map((t) => norm(t)));
        const cSet = new Set(c.map((t) => norm(t)));
        const sd = s.map((t) => !cSet.has(norm(t)));
        const cd = c.map((t) => !sSet.has(norm(t)));
        return { s: sd, c: cd, any: sd.some(Boolean) || cd.some(Boolean) };
      }
      // 여러 줄 값(거리·공시지가 등)은 하나라도 다르면 칸 전체를 강조
      const any = s.length !== c.length || s.some((t, i) => norm(t) !== norm(c[i]));
      return { s: s.map(() => any), c: c.map(() => any), any };
    },
    [shown]
  );

  const ratioOf = (id: string) => {
    const v = parseFloat(ratios[id] ?? "1");
    return Number.isFinite(v) && v > 0 ? v : 1;
  };
  const total = groups.reduce((p, g) => p * ratioOf(g.id), 1);
  const showBijun = type === "land";
  const isDemo = sLand?.demo || cLand?.demo;

  // 브라우저 메뉴(Ctrl+P)로 인쇄할 때도 같은 처리
  useEffect(() => {
    window.addEventListener("beforeprint", preparePrintMap);
    return () => window.removeEventListener("beforeprint", preparePrintMap);
  }, []);

  /** 우세·열세 항목만 모은 비교문구 */
  const summary = useMemo(() => {
    const sup: string[] = [];
    const inf: string[] = [];
    for (const g of groups) {
      const v = verdict(ratioOf(g.id));
      if (v === "대등") continue;
      const changed = g.items.flatMap((it) => it.parts ?? [it]).filter((it) => diffOf(it).any);
      let detail = "";
      if (!g.noSummaryDetail && changed.length) {
        if (g.summaryByLabel) detail = `(${changed.map((it) => it.label).join("·")})`;
        else {
          const first = (it: Item, side: "s" | "c") => (lines(shown(it, side))[0] ?? "").replace("/㎡", "");
          const sv = changed.map((it) => first(it, "s")).filter(Boolean).join("·");
          const cv = changed.map((it) => first(it, "c")).filter(Boolean).join("·");
          if (sv && cv) detail = `(${sv}/${cv})`;
        }
      }
      (v === "우세" ? sup : inf).push(`${g.title}${detail}`);
    }
    if (!sup.length && !inf.length) return "본건은 사례와 제반 조건이 대등합니다.";
    const part = (arr: string[], word: string) => `${arr.join(", ")}에서 ${word}`;
    if (sup.length && inf.length) return `본건은 사례 대비 ${part(sup, "우세하고")}, ${part(inf, "열세합니다")}.`;
    return `본건은 사례 대비 ${sup.length ? part(sup, "우세합니다") : part(inf, "열세합니다")}.`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups, ratios, diffOf, shown]);

  const summaryText = summaryEdit && summaryEdit.base === summary ? summaryEdit.text : summary;

  /** A4 세로: 지도 크기를 인쇄용으로 맞춘 뒤 타일이 그려지면 인쇄 */
  /**
   * PDF: 화면의 지도를 다시 그리지 않고 그대로 축소해 넣음 (축척·중심 동일).
   * 인쇄 폭(718px)에 맞게 줄이고, 높이가 넘치면 위아래를 같은 만큼 잘라 가운데를 유지.
   */
  function exportPdf() {
    preparePrintMap();
    window.print();
  }

  function copySummary() {
    navigator.clipboard?.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  function renderCell(item: Item, side: "s" | "c"): React.ReactNode {
    if (item.parts) return <div className="multi">{item.parts.map((p) => <div key={p.key}>{renderCell(p, side)}</div>)}</div>;
    const v = side === "s" ? item.s : item.c;
    const d = diffOf(item);
    const flags = side === "s" ? d.s : d.c;
    if (Array.isArray(v)) {
      if (item.setCompare) {
        return (
          <div className="cell-box list inline">
            {v.length
              ? v.map((t, i) => (
                  <span key={t + i}>
                    <span className={flags[i] ? "diff" : ""}>{t}</span>
                    {i < v.length - 1 ? ", " : ""}
                  </span>
                ))
              : <span className="muted">-</span>}
          </div>
        );
      }
      return (
        <div className={`cell-box list center ${flags.some(Boolean) ? "diff" : ""}`}>
          {v.length ? v.map((t, i) => <div key={t + i}>{t}</div>) : <span className="muted">-</span>}
        </div>
      );
    }
    const key = `${item.key}:${side}`;
    return (
      <input
        className={`cell-box ${flags[0] ? "diff" : ""}`}
        value={overrides[key] ?? v ?? ""}
        placeholder={item.manual ? "직접 입력" : ""}
        onChange={(e) => setOverrides((o) => ({ ...o, [key]: e.target.value }))}
      />
    );
  }

  const unitSelect = (side: "s" | "c") => {
    const units = side === "s" ? sUnits : cUnits;
    const dong = side === "s" ? sDong : cDong;
    const ho = side === "s" ? sHo : cHo;
    const setDong = side === "s" ? setSDong : setCDong;
    const setHo = side === "s" ? setSHo : setCHo;
    const hos = units?.dongs.find((d) => d.dong === dong)?.hos ?? [];
    return (
      <>
        <select className="sel small" value={dong} onChange={(e) => { setDong(e.target.value); loadHos(side, side === "s" ? sAddr : cAddr, e.target.value); }}>
          <option value="">동</option>
          {units?.dongs.map((d) => <option key={d.dong} value={d.dong}>{d.dong === "-" ? "(동 없음)" : d.dong}</option>)}
        </select>
        <select className="sel small" value={ho} onChange={(e) => setHo(e.target.value)}>
          <option value="">호</option>
          {hos.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
      </>
    );
  };

  // 동/호 선택상자는 구분건물이고 동 목록이 있을 때만 → 그만큼 검색줄이 오른쪽으로 늘어남
  const showS = type === "unit" && !!sUnits?.dongs.length;
  const showC = type === "unit" && !!cUnits?.dongs.length;

  return (
    <div className="app">
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />

      <header className="topbar">
        <button className="logo-btn" onClick={() => setMenuOpen(true)} aria-label="사이트 메뉴 열기">
          <Logo />
        </button>
        <div className="divider" />
        <h1>부동산 가치형성요인 비교</h1>
        <div className="company">{HEADER_NOTE}</div>
      </header>

      <div className="searchbar">
        <div className="search-main" style={{ width: `calc(100% + ${(Number(showS) + Number(showC)) * 184}px)` }}>
        <select className="sel type" value={type} onChange={(e) => changeType(e.target.value as PropertyType)}>
          <option value="land">토지</option>
          <option value="unit">구분건물</option>
        </select>
        <label className="lbl"><i className="dot red" />본건</label>
        <input
          className="addr"
          title={sAddr}
          value={sAddr}
          placeholder="주소를 입력하세요."
          onChange={(e) => {
            setSAddr(e.target.value);
            if (sUnits) { setSUnits(null); setSDong(""); setSHo(""); unitsAddr.current.s = ""; }
          }}
          onBlur={() => type === "unit" && loadUnits("s", sAddr)}
          onKeyDown={(e) => e.key === "Enter" && (type === "unit" ? loadUnits("s", sAddr) : search())}
        />
        {showS && unitSelect("s")}
        <label className="lbl"><i className="dot blue" />사례</label>
        <input
          className="addr"
          title={cAddr}
          value={cAddr}
          placeholder="주소를 입력하세요."
          onChange={(e) => {
            setCAddr(e.target.value);
            if (cUnits) { setCUnits(null); setCDong(""); setCHo(""); unitsAddr.current.c = ""; }
          }}
          onBlur={() => type === "unit" && loadUnits("c", cAddr)}
          onKeyDown={(e) => e.key === "Enter" && (type === "unit" ? loadUnits("c", cAddr) : search())}
        />
        {showC && unitSelect("c")}
        <button className="btn-primary" onClick={search} disabled={loading}>
          {loading ? "조회 중…" : "위치 조회"}
        </button>
        </div>
        <div className="search-side">
        <button className="btn-pdf" onClick={exportPdf}>
          <svg width="16" height="18" viewBox="0 0 18 20" aria-hidden="true">
            <path d="M3 1h8l5 5v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z" fill="#fff" stroke="#c0392b" strokeWidth="1.4" />
            <rect x="0.5" y="10" width="12" height="6" rx="1" fill="#e03131" />
            <text x="6.5" y="14.8" fontSize="4.6" fontWeight="700" fill="#fff" textAnchor="middle">PDF</text>
          </svg>
          PDF 내보내기
        </button>
        </div>
      </div>

      <main className="body">
        <section className="left">
          <div className="section-head">
            {isDemo && <span className="demo">데모 데이터</span>}
            {notices.length > 0 && (
              <ul className="notices">
                {notices.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </div>

          <div className="card table-card">
            <table className={`cmp ${type}`}>
              <colgroup>
                <col className="c-group" />
                <col className="c-item" />
                <col className="c-val" />
                <col className="c-val" />
                <col className="c-ratio" />
                {showBijun && <col className="c-bijun" />}
              </colgroup>
              <thead>
                <tr>
                  <th colSpan={2}>비교항목</th>
                  <th><i className="dot red" />본건</th>
                  <th><i className="dot blue" />사례</th>
                  <th className="ratio-h">본건/사례</th>
                  {showBijun && <th>비준표</th>}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const single = g.items.length === 1 && !g.items[0].label;
                  const groupDiff = g.items.some((it) => diffOf(it).any);
                  return g.items.map((item, i) => (
                    <tr key={`${g.id}-${item.key}`} className={`${i === 0 ? "g-first" : ""} ${g.tall ? "tall" : ""}`}>
                      {single ? (
                        <th className="g-title" colSpan={2}>{g.title}</th>
                      ) : (
                        <>
                          {i === 0 && <th className="g-title" rowSpan={g.items.length}>{g.title}</th>}
                          <th className="i-title">{item.label}</th>
                        </>
                      )}
                      <td className="val">{renderCell(item, "s")}</td>
                      <td className="val">{renderCell(item, "c")}</td>
                      {i === 0 && (
                        <td className="ratio" rowSpan={g.items.length}>
                          <input
                            className={`ratio-input ${groupDiff && !touched[g.id] ? "pending" : ""}`}
                            inputMode="decimal"
                            value={ratios[g.id] ?? "1.00"}
                            onChange={(e) => {
                              setRatios((x) => ({ ...x, [g.id]: e.target.value }));
                              setTouched((t) => ({ ...t, [g.id]: true }));
                            }}
                            onBlur={(e) => {
                              const v = parseFloat(e.target.value);
                              setRatios((x) => ({ ...x, [g.id]: Number.isFinite(v) && v > 0 ? v.toFixed(2) : "1.00" }));
                            }}
                          />
                        </td>
                      )}
                      {showBijun && (
                        <td className="bijun">
                          <div className={item.parts ? "bijun-multi" : ""}>
                            {(item.parts ?? [item]).map((p) =>
                              p.bijun?.value != null && Math.abs(p.bijun.value - 1) >= 0.005 ? (
                                <div className="bijun-val" key={p.key}>
                                  <strong>{p.bijun.value.toFixed(2)}</strong>
                                  {p.bijun.note && <span>{p.bijun.note}</span>}
                                </div>
                              ) : (
                                <div key={p.key} />
                              )
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>

          <div className="card total">
            <div className="total-row">
              <div className="total-label">개별요인 비교치</div>
              <div className="total-right">
                <span>{totalSentence(total)}</span>
                <strong className={`total-num v-${verdict(total)}`}>{total.toFixed(3)}</strong>
              </div>
            </div>
            <div className="summary">
              <textarea
                className="summary-text"
                rows={2}
                value={summaryText}
                onChange={(e) => setSummaryEdit({ base: summary, text: e.target.value })}
              />
              <button className="copy summary-copy" onClick={copySummary} aria-label="비교문구 복사" title="복사">
                {copied ? "✓" : (
                  <svg width="14" height="14" viewBox="0 0 13 13" aria-hidden="true">
                    <rect x="3.5" y="3.5" width="8" height="8" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.2" />
                    <path d="M9 2.2V2a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.3" fill="none" stroke="currentColor" strokeWidth="1.2" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <footer className="source">
            <div className="source-title">자료 출처</div>
            {type === "land" ? (
              <ul>
                <li>토지특성·토지이용계획·개별공시지가·지적도: 국토교통부 브이월드</li>
                <li>지하철역 거리: 카카오 로컬 기준 직선거리</li>
                <li>
                  비준표: 한국부동산원 토지가격비준표
                  {bijun?.year && bijun.giyuk ? ` (${bijun.year}년, ${bijun.giyuk})` : ""}
                </li>
              </ul>
            ) : (
              <ul>
                <li>건물정보: 국토교통부 건축물대장</li>
                <li>공시지가·접면도로: 국토교통부 브이월드</li>
                <li>접근성: 카카오 로컬 기준 직선거리</li>
              </ul>
            )}
          </footer>
        </section>

        <section className="right">
          <KakaoMap
            subject={sLand ? { x: sLand.x, y: sLand.y, parcel: sLand.parcel } : null}
            compare={cLand ? { x: cLand.x, y: cLand.y, parcel: cLand.parcel } : null}
          />
        </section>
      </main>
    </div>
  );
}
