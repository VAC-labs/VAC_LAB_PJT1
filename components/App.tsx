"use client";

import { useCallback, useMemo, useState } from "react";
import Logo from "./Logo";
import MenuDrawer from "./MenuDrawer";
import KakaoMap from "./KakaoMap";
import { COMPANY } from "@/lib/menu";
import { rowSentence, totalSentence } from "@/lib/normalize";
import type { BijunResult, BuildingInfo, LandInfo, PropertyType, UnitList } from "@/lib/types";

type Cell = string | string[] | null;
interface Item {
  key: string;
  label?: string;
  s: Cell;
  c: Cell;
  manual?: boolean;
}
interface Group {
  id: string;
  title: string;
  sentenceLabel: string;
  items: Item[];
  bijun?: { value: number | null; note?: string };
  tall?: boolean;
}

const fmtNum = (n: number | null | undefined, unit = "") =>
  n === null || n === undefined ? null : `${n.toLocaleString("ko-KR")}${unit}`;
const fmtDist = (s: LandInfo["subway"]): Cell => (s ? [s.name, `직선 ${s.distance.toLocaleString("ko-KR")}m`] : null);
const fmtPrice = (p: LandInfo["price"]): Cell => (p ? [`${p.value.toLocaleString("ko-KR")}원/㎡`, `${p.year}년 기준`] : null);

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(json.error || `요청 실패 (${res.status})`);
  return json as T;
}

export default function App() {
  const [type, setType] = useState<PropertyType>("land");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sAddr, setSAddr] = useState("서울특별시 강남구 영동대로 513");
  const [cAddr, setCAddr] = useState("서울특별시 강남구 테헤란로 521");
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
  const [loading, setLoading] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  const loadUnits = useCallback(async (side: "s" | "c", address: string) => {
    if (!address.trim()) return null;
    try {
      const u = await getJson<UnitList>(`/api/building/units?address=${encodeURIComponent(address)}`);
      const first = u.dongs[0];
      if (side === "s") {
        setSUnits(u);
        setSDong(first?.dong ?? "");
        setSHo(first?.hos[0] ?? "");
      } else {
        setCUnits(u);
        setCDong(first?.dong ?? "");
        setCHo(first?.hos[0] ?? "");
      }
      return u;
    } catch (e) {
      setNotices((n) => [...n, `${side === "s" ? "본건" : "사례"} 동·호 목록: ${(e as Error).message}`]);
      return null;
    }
  }, []);

  function changeType(t: PropertyType) {
    setType(t);
    setRatios({});
    setTouched({});
    setOverrides({});
    if (t === "unit") {
      if (!sUnits) loadUnits("s", sAddr);
      if (!cUnits) loadUnits("c", cAddr);
    }
  }

  async function search() {
    setLoading(true);
    setNotices([]);
    setOverrides({});
    const errs: string[] = [];
    try {
      const [s, c] = await Promise.all([
        getJson<LandInfo>(`/api/land?address=${encodeURIComponent(sAddr)}`).catch((e) => {
          errs.push(`본건: ${e.message}`);
          return null;
        }),
        getJson<LandInfo>(`/api/land?address=${encodeURIComponent(cAddr)}`).catch((e) => {
          errs.push(`사례: ${e.message}`);
          return null;
        }),
      ]);
      setSLand(s);
      setCLand(c);
      s?.errors?.forEach((m) => errs.push(`본건: ${m}`));
      c?.errors?.forEach((m) => errs.push(`사례: ${m}`));

      if (type === "unit") {
        const fetchB = async (addr: string, dong: string, ho: string, who: string) => {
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
        // 비준표 값이 있으면 사용자가 손대지 않은 비율 칸에 기본값으로 채움
        if (b) {
          setRatios((r) => {
            const next = { ...r };
            const fill: [string, number | null][] = [
              ["street", b.street],
              ["env", b.env],
              ["lot", b.lot],
            ];
            for (const [id, v] of fill) if (v !== null && !touched[id]) next[id] = v.toFixed(2);
            return next;
          });
        }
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
      const lot = (l: LandInfo | null): Cell =>
        l ? [`형상  ${l.shape ?? "-"}`, `접면  ${l.roadSide ?? "-"}`, `고저  ${l.height ?? "-"}`] : null;
      const admin = (l: LandInfo | null): Cell =>
        l
          ? [
              ...(l.zone ? [l.zone] : []),
              ...l.landUses.filter((u) => u.name !== l.zone).map((u) => (u.relation ? `${u.name} (${u.relation})` : u.name)),
            ]
          : null;
      const lotNote =
        bijun && (bijun.shape !== null || bijun.height !== null)
          ? `형상 ${bijun.shape?.toFixed(2) ?? "-"} × 고저 ${bijun.height?.toFixed(2) ?? "-"}`
          : undefined;
      return [
        { id: "street", title: "가로조건", sentenceLabel: "가로조건", items: [{ key: "road", s: s?.roadGrade ?? null, c: c?.roadGrade ?? null }], bijun: { value: bijun?.street ?? null, note: s?.roadKey && c?.roadKey ? `${c.roadKey} → ${s.roadKey}` : undefined } },
        { id: "access", title: "접근조건", sentenceLabel: "접근조건", items: [{ key: "subway", s: fmtDist(s?.subway ?? null), c: fmtDist(c?.subway ?? null) }] },
        { id: "env", title: "환경조건", sentenceLabel: "환경조건", items: [{ key: "useSit", s: s?.useSit ?? null, c: c?.useSit ?? null }], bijun: { value: bijun?.env ?? null, note: s?.useSitKey && c?.useSitKey ? `${c.useSitKey} → ${s.useSitKey}` : undefined } },
        { id: "lot", title: "획지조건", sentenceLabel: "획지조건", items: [{ key: "lot", s: lot(s), c: lot(c) }], bijun: { value: bijun?.lot ?? null, note: lotNote } },
        { id: "admin", title: "행정조건", sentenceLabel: "행정조건", items: [{ key: "admin", s: admin(s), c: admin(c) }], tall: true },
        { id: "etc", title: "기타조건", sentenceLabel: "기타조건", items: [{ key: "price", s: fmtPrice(s?.price ?? null), c: fmtPrice(c?.price ?? null) }] },
      ];
    }
    const sb = sBld;
    const cb = cBld;
    return [
      {
        id: "ext", title: "외부요인", sentenceLabel: "외부요인",
        items: [
          { key: "price", label: "공시지가", s: fmtPrice(s?.price ?? null), c: fmtPrice(c?.price ?? null) },
          { key: "road", label: "접면도로", s: s?.roadKey ?? null, c: c?.roadKey ?? null },
          { key: "access", label: "접근성", s: fmtDist(s?.subway ?? null), c: fmtDist(c?.subway ?? null) },
        ],
      },
      {
        id: "bld", title: "건물요인", sentenceLabel: "건물요인",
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
        id: "ind", title: "개별요인", sentenceLabel: "개별요인",
        items: [
          { key: "floor", label: "층수", s: sb?.floor ? `${sb.floor}${sb.totalFloors ? ` / ${sb.totalFloors}층` : ""}` : null, c: cb?.floor ? `${cb.floor}${cb.totalFloors ? ` / ${cb.totalFloors}층` : ""}` : null },
          { key: "area", label: "전유면적(㎡)", s: fmtNum(sb?.exclusiveArea), c: fmtNum(cb?.exclusiveArea) },
          { key: "aspect", label: "향", s: null, c: null, manual: true },
        ],
      },
    ];
  }, [type, sLand, cLand, sBld, cBld, bijun]);

  const ratioOf = (id: string) => {
    const v = parseFloat(ratios[id] ?? "1");
    return Number.isFinite(v) && v > 0 ? v : 1;
  };
  const total = groups.reduce((p, g) => p * ratioOf(g.id), 1);
  const showBijun = type === "land";
  const isDemo = sLand?.demo || cLand?.demo;

  function copy(id: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((v) => (v === id ? null : v)), 1200);
  }

  function renderCell(item: Item, side: "s" | "c") {
    const v = side === "s" ? item.s : item.c;
    const key = `${item.key}:${side}`;
    if (Array.isArray(v)) {
      return (
        <div className={`cell-box list ${v.length <= 3 && !item.key.startsWith("admin") ? "center" : ""}`}>
          {v.length ? v.map((t) => <div key={t}>{t}</div>) : <span className="muted">-</span>}
        </div>
      );
    }
    return (
      <input
        className="cell-box"
        value={overrides[key] ?? v ?? ""}
        placeholder={item.manual ? "직접 입력" : ""}
        onChange={(e) => setOverrides((o) => ({ ...o, [key]: e.target.value }))}
      />
    );
  }

  const unitSelect = (units: UnitList | null, dong: string, ho: string, setDong: (v: string) => void, setHo: (v: string) => void) => {
    const hos = units?.dongs.find((d) => d.dong === dong)?.hos ?? [];
    return (
      <>
        <select className="sel small" value={dong} onChange={(e) => { setDong(e.target.value); setHo(units?.dongs.find((d) => d.dong === e.target.value)?.hos[0] ?? ""); }}>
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

  return (
    <div className="app">
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />

      <header className="topbar">
        <button className="logo-btn" onClick={() => setMenuOpen(true)} aria-label="사이트 메뉴 열기">
          <Logo />
        </button>
        <div className="divider" />
        <h1>부동산 가치형성요인 비교</h1>
        <div className="company">{COMPANY}</div>
      </header>

      <div className="searchbar">
        <select className="sel type" value={type} onChange={(e) => changeType(e.target.value as PropertyType)}>
          <option value="land">토지</option>
          <option value="unit">구분건물</option>
        </select>
        <label className="lbl"><i className="dot red" />본건</label>
        <input
          className="addr"
          value={sAddr}
          onChange={(e) => setSAddr(e.target.value)}
          onBlur={() => type === "unit" && loadUnits("s", sAddr)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        {type === "unit" && unitSelect(sUnits, sDong, sHo, setSDong, setSHo)}
        <label className="lbl"><i className="dot blue" />사례</label>
        <input
          className="addr"
          value={cAddr}
          onChange={(e) => setCAddr(e.target.value)}
          onBlur={() => type === "unit" && loadUnits("c", cAddr)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        {type === "unit" && unitSelect(cUnits, cDong, cHo, setCDong, setCHo)}
        <button className="btn-primary" onClick={search} disabled={loading}>
          {loading ? "조회 중…" : "위치 조회"}
        </button>
        <button className="btn-pdf" onClick={() => window.print()}>
          <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true">
            <path d="M3 1h8l5 5v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z" fill="#fff" stroke="#c0392b" strokeWidth="1.4" />
            <rect x="0.5" y="10" width="12" height="6" rx="1" fill="#e03131" />
            <text x="6.5" y="14.8" fontSize="4.6" fontWeight="700" fill="#fff" textAnchor="middle">PDF</text>
          </svg>
          PDF 내보내기
        </button>
      </div>

      <main className="body">
        <section className="left">
          <div className="section-head">
            <h2>{type === "land" ? "토지" : "구분건물"} 가치형성요인 비교</h2>
            <p className="source">
              {type === "land"
                ? "토지특성·토지이용계획·공시지가: 국토교통부 브이월드 · 지하철역 거리: 카카오 로컬 기준 직선거리"
                : "건물정보: 국토교통부 건축물대장 · 공시지가·접면도로: 국토교통부 브이월드 · 접근성: 카카오 로컬 기준 직선거리"}
              {showBijun && bijun?.year && bijun.giyuk && ` · 비준표: 한국부동산원 ${bijun.year}년 ${bijun.giyuk}`}
              {isDemo && <span className="demo">데모 데이터</span>}
            </p>
            {notices.length > 0 && (
              <ul className="notices">
                {notices.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </div>

          <div className="card table-card">
            <table className={`cmp ${type}`}>
              <colgroup>
                {type === "unit" ? (<><col className="c-group" /><col className="c-item" /></>) : <col className="c-item-land" />}
                <col className="c-val" />
                <col className="c-val" />
                <col className="c-ratio" />
                {showBijun && <col className="c-bijun" />}
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th colSpan={type === "unit" ? 2 : 1}>비교항목</th>
                  <th><i className="dot red" />본건</th>
                  <th><i className="dot blue" />사례</th>
                  <th className="ratio-h">{type === "unit" ? <>본건/사례<br />비교치</> : "본건/사례"}</th>
                  {showBijun && <th>비준표</th>}
                  <th>비교문구</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => {
                  const r = ratioOf(g.id);
                  const sentence = rowSentence(g.sentenceLabel, r);
                  return g.items.map((item, i) => (
                    <tr key={`${g.id}-${item.key}`} className={`${i === 0 ? "g-first" : ""} ${g.tall ? "tall" : ""}`}>
                      {type === "unit" ? (
                        <>
                          {i === 0 && <th className="g-title" rowSpan={g.items.length}>{g.title}</th>}
                          <th className="i-title">{item.label}</th>
                        </>
                      ) : (
                        <th className="i-title land">{g.title}</th>
                      )}
                      <td className="val">{renderCell(item, "s")}</td>
                      <td className="val">{renderCell(item, "c")}</td>
                      {i === 0 && (
                        <td className="ratio" rowSpan={g.items.length}>
                          <input
                            className="ratio-input"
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
                      {showBijun && i === 0 && (
                        <td className="bijun" rowSpan={g.items.length}>
                          {g.bijun?.value != null ? (
                            <button
                              className="bijun-val"
                              title="클릭하면 본건/사례 비율에 적용"
                              onClick={() => {
                                setRatios((x) => ({ ...x, [g.id]: g.bijun!.value!.toFixed(2) }));
                                setTouched((t) => ({ ...t, [g.id]: false }));
                              }}
                            >
                              <strong>{g.bijun.value.toFixed(2)}</strong>
                              {g.bijun.note && <span>{g.bijun.note}</span>}
                            </button>
                          ) : null}
                        </td>
                      )}
                      {i === 0 && (
                        <td className="sentence" rowSpan={g.items.length}>
                          <div className="sentence-box">
                            <span>{sentence}</span>
                            <button className="copy" onClick={() => copy(g.id, sentence)} aria-label="문구 복사">
                              {copied === g.id ? "✓" : (
                                <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">
                                  <rect x="3.5" y="3.5" width="8" height="8" rx="1.3" fill="none" stroke="currentColor" strokeWidth="1.2" />
                                  <path d="M9 2.2V2a1 1 0 0 0-1-1H2a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.3" fill="none" stroke="currentColor" strokeWidth="1.2" />
                                </svg>
                              )}
                            </button>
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
            <div className="total-label">개별요인 비교치</div>
            <div className="total-right">
              <span>{totalSentence(total)}</span>
              <strong>{total.toFixed(3)}</strong>
            </div>
          </div>
        </section>

        <section className="right">
          <KakaoMap subject={sLand ? { x: sLand.x, y: sLand.y } : null} compare={cLand ? { x: cLand.x, y: cLand.y } : null} />
        </section>
      </main>
    </div>
  );
}
