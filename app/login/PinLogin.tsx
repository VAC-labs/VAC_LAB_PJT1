"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";

const LEN = 4;

export default function PinLogin({ next }: { next: string }) {
  const [digits, setDigits] = useState<string[]>(Array(LEN).fill(""));
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  // 처음, 그리고 틀려서 칸이 비워지면 첫 칸으로 (입력칸이 다시 활성화된 뒤)
  const empty = digits.every((d) => !d);
  useEffect(() => {
    if (!busy && empty) refs.current[0]?.focus();
  }, [busy, empty]);

  async function submit(pin: string) {
    if (busy || pin.length !== LEN) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, remember }),
      });
      if (res.ok) {
        window.location.replace(next);
        return;
      }
      const j = await res.json().catch(() => ({}));
      setError(j.error || "비밀번호가 올바르지 않습니다.");
      setShake(true);
      setTimeout(() => setShake(false), 450);
      setDigits(Array(LEN).fill(""));
    } catch {
      setError("연결에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  function setAt(i: number, v: string) {
    const only = v.replace(/\D/g, "");
    if (!only) {
      const d = [...digits];
      d[i] = "";
      setDigits(d);
      return;
    }
    // 여러 자리를 붙여넣은 경우까지 처리
    const d = [...digits];
    let k = i;
    for (const ch of only) {
      if (k >= LEN) break;
      d[k++] = ch;
    }
    setDigits(d);
    setError("");
    if (k < LEN) refs.current[k]?.focus();
    const pin = d.join("");
    if (pin.length === LEN) submit(pin);
  }

  function onKey(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      refs.current[i - 1]?.focus();
      const d = [...digits];
      d[i - 1] = "";
      setDigits(d);
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < LEN - 1) refs.current[i + 1]?.focus();
    else if (e.key === "Enter") submit(digits.join(""));
  }

  return (
    <div className="login">
      <div className="login-box">
        <img className="login-logo" src="/vm-logo-white.png" alt="밸류맵감정평가법인" />
        <h1 className="login-title">VAAS</h1>
        <p className="login-sub">Valuemap Appraisal Assistance System</p>

        <form
          className="login-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit(digits.join(""));
          }}
        >
          <div className={`pin ${shake ? "shake" : ""}`} role="group" aria-label="비밀번호 4자리">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                className="pin-box"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={LEN}
                value={d}
                aria-label={`${i + 1}번째 자리`}
                disabled={busy}
                onChange={(e) => setAt(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e)}
                onFocus={(e) => e.target.select()}
              />
            ))}
          </div>
          <button className="login-btn" type="submit" disabled={busy || digits.join("").length !== LEN}>
            {busy ? "확인 중…" : "입장"}
          </button>
          <label className="login-remember">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            로그인 상태 유지
          </label>
          <p className="login-error" role="alert">{error}</p>
        </form>
      </div>
    </div>
  );
}
