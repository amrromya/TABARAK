import { useEffect, useRef, useState } from "react";

const MIN_DISPLAY_MS = 2800;
const FADE_MS = 350;
const MAX_WAIT_MS = 6000;

export function SplashScreen({
  onFinish,
  ready = true,
}: {
  onFinish: () => void;
  /** يبدأ التلاشى فقط بعد اكتمال التهيئة (فحص الترخيص) */
  ready?: boolean;
}) {
  const [leaving, setLeaving] = useState(false);
  const startRef = useRef(Date.now());

  // التلاشى بعد اكتمال المدة الدنيا + كون التهيئة جاهزة (مع حد أقصى أمان 6 ثوانٍ)
  useEffect(() => {
    if (leaving) return;
    if (!ready) {
      const safety = setTimeout(() => setLeaving(true), MAX_WAIT_MS);
      return () => clearTimeout(safety);
    }
    const wait = Math.max(0, MIN_DISPLAY_MS - (Date.now() - startRef.current));
    const t = setTimeout(() => setLeaving(true), wait);
    return () => clearTimeout(t);
  }, [ready, leaving]);

  // إتمام الانتقال بعد انتهاء التلاشى
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(onFinish, FADE_MS);
    return () => clearTimeout(t);
  }, [leaving, onFinish]);

  return (
    <div className={`splash${leaving ? " leaving" : ""}`}>
      <div className="splash-orb splash-orb-1" />
      <div className="splash-orb splash-orb-2" />
      <div className="splash-grid" />
      <div className="splash-inner">
        <div className="splash-logo-wrap">
          <div className="splash-logo-ring" />
          <div className="splash-logo">
            <img src="/app.png" alt="تبارك" className="splash-logo-img" />
          </div>
        </div>
        <h1 className="splash-title">تبارك</h1>
        <p className="splash-sub">نظام الحسابات والمبيعات المتكامل</p>
        <div className="splash-progress">
          <div className="splash-progress-bar" />
        </div>
        <p className="splash-status">جاري التهيئة…</p>
      </div>
    </div>
  );
}
