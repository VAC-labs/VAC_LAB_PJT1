"use client";

import { useEffect } from "react";
import Logo from "./Logo";
import { BRAND, COMPANY, MENU } from "@/lib/menu";

export default function MenuDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={`drawer-root ${open ? "open" : ""}`} aria-hidden={!open}>
      <div className="drawer-backdrop" onClick={onClose} />
      <nav className="drawer" aria-label="사이트 메뉴">
        <div className="drawer-head">
          <Logo size={30} />
          <div>
            <div className="drawer-company">{COMPANY}</div>
            <div className="drawer-sub">{BRAND}</div>
          </div>
          <button className="drawer-close" onClick={onClose} aria-label="메뉴 닫기">
            ×
          </button>
        </div>
        <ol className="drawer-list">
          {MENU.map((m, i) => {
            const body = (
              <>
                <span className="drawer-num">{i + 1}</span>
                <span className={`drawer-tag tag-${m.category}`}>{m.category}</span>
                <span className="drawer-title">{m.title}</span>
                {m.current ? (
                  <span className="drawer-badge">현재</span>
                ) : !m.href ? (
                  <span className="drawer-soon">준비 중</span>
                ) : (
                  <span className="drawer-arrow">↗</span>
                )}
              </>
            );
            return (
              <li key={m.title}>
                {m.current ? (
                  <a className="drawer-item current" href={m.href || "/"} onClick={onClose}>
                    {body}
                  </a>
                ) : m.href ? (
                  <a className="drawer-item" href={m.href} target="_blank" rel="noopener noreferrer">
                    {body}
                  </a>
                ) : (
                  <span className="drawer-item disabled">{body}</span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
