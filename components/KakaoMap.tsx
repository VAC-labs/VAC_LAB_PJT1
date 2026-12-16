"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    kakao: any;
  }
}

type Pt = { x: number; y: number; parcel?: [number, number][][] | null } | null;
const KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
const DEFAULT = { x: 126.997153, y: 37.483122 }; // 서울 서초구 방배동 908-28
const BASE_LEVEL = 3; // 축척 50m

let loader: Promise<void> | null = null;
function loadSdk() {
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    if (window.kakao?.maps) return window.kakao.maps.load(() => resolve());
    const s = document.createElement("script");
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KEY}&autoload=false`;
    s.async = true;
    s.onload = () => window.kakao.maps.load(() => resolve());
    s.onerror = () => {
      loader = null;
      reject(new Error("카카오맵을 불러오지 못했습니다. JavaScript 키와 등록 도메인을 확인하세요."));
    };
    document.head.appendChild(s);
  });
  return loader;
}

function pin(label: string, kind: "subject" | "case") {
  const el = document.createElement("div");
  el.className = `map-pin ${kind}`;
  el.textContent = label;
  return el;
}

export default function KakaoMap({ subject, compare }: { subject: Pt; compare: Pt }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const overlays = useRef<any[]>([]);
  const [mode, setMode] = useState<"normal" | "sky" | "cadastral">("normal");
  const [error, setError] = useState<string | null>(KEY ? null : "NEXT_PUBLIC_KAKAO_JS_KEY 가 설정되지 않아 지도를 표시할 수 없습니다.");

  useEffect(() => {
    if (!KEY || !box.current) return;
    let alive = true;
    loadSdk()
      .then(() => {
        if (!alive || !box.current || map.current) return;
        const k = window.kakao.maps;
        map.current = new k.Map(box.current, { center: new k.LatLng(DEFAULT.y, DEFAULT.x), level: BASE_LEVEL });
        map.current.addControl(new k.ZoomControl(), k.ControlPosition.BOTTOMRIGHT);
        draw();
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const k = window.kakao?.maps;
    if (!k || !map.current) return;
    overlays.current.forEach((o) => o.setMap(null));
    overlays.current = [];
    const bounds = new k.LatLngBounds();
    const add = (p: Pt, label: string, kind: "subject" | "case") => {
      if (!p) return;
      const pos = new k.LatLng(p.y, p.x);
      // 지적선(필지 경계)
      for (const ring of p.parcel ?? []) {
        const path = ring.map(([x, y]) => new k.LatLng(y, x));
        const color = kind === "subject" ? "#e5383b" : "#1f6feb";
        const poly = new k.Polygon({ path, strokeWeight: 3, strokeColor: color, strokeOpacity: 0.95, fillColor: color, fillOpacity: 0.08 });
        poly.setMap(map.current);
        overlays.current.push(poly);
        path.forEach((ll: any) => bounds.extend(ll));
      }
      const o = new k.CustomOverlay({ position: pos, content: pin(label, kind), yAnchor: 1.25, zIndex: kind === "subject" ? 3 : 2 });
      o.setMap(map.current);
      overlays.current.push(o);
      bounds.extend(pos);
    };
    add(subject, "본건", "subject");
    add(compare, "사례", "case");
    if (!subject && !compare) return;
    // 기본 50m 축척을 유지하고, 두 필지가 한 화면에 안 들어올 때만 축소
    map.current.setBounds(bounds, 80, 80, 80, 80);
    if (map.current.getLevel() < BASE_LEVEL) {
      const c = map.current.getCenter();
      map.current.setLevel(BASE_LEVEL);
      map.current.setCenter(c);
    }
  }

  useEffect(() => {
    const onRelayout = () => {
      if (!map.current) return;
      map.current.relayout();
      draw();
    };
    window.addEventListener("vac:relayout", onRelayout);
    return () => window.removeEventListener("vac:relayout", onRelayout);
  });

  useEffect(draw, [subject?.x, subject?.y, compare?.x, compare?.y, subject?.parcel, compare?.parcel]); // eslint-disable-line react-hooks/exhaustive-deps

  // 일반 = 지도, 위성 = 위성+라벨, 지적 = 지도+지적편집도
  useEffect(() => {
    const k = window.kakao?.maps;
    if (!k || !map.current) return;
    map.current.setMapTypeId(mode === "sky" ? k.MapTypeId.HYBRID : k.MapTypeId.ROADMAP);
    if (mode === "cadastral") map.current.addOverlayMapTypeId(k.MapTypeId.USE_DISTRICT);
    else map.current.removeOverlayMapTypeId(k.MapTypeId.USE_DISTRICT);
  }, [mode]);

  return (
    <div className="map-wrap">
      <div ref={box} className="map" />
      {error ? (
        <div className="map-empty">
          <div className="map-empty-title">지도</div>
          <p>{error}</p>
        </div>
      ) : (
        <div className="map-seg" role="group" aria-label="지도 종류">
          {([["normal", "일반"], ["sky", "위성"], ["cadastral", "지적"]] as const).map(([v, label]) => (
            <button key={v} className={mode === v ? "on" : ""} aria-pressed={mode === v} onClick={() => setMode(v)}>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
