import { useState, useEffect, useRef } from "react";
import { listPrinters } from "../utils/directPrint";
import { api } from "../api";
import { buildPageCss, getPaperSpec, resolvePrinter, type DocType } from "../utils/printSystem";

const PAPER_SIZES = [
  { value: "58mm", label: "حراري 58mm", width: 58, height: 200 },
  { value: "80mm", label: "حراري 80mm", width: 80, height: 250 },
  { value: "A5", label: "A5", width: 148, height: 210 },
  { value: "A4", label: "A4", width: 210, height: 297 },
];

const PRINTER_KEY = "tabarak_print_printer";
const VIRTUAL_PATTERNS = [/pdf/i, /xps/i, /onenote/i, /fax/i, /anydesk/i, /teamviewer/i, /remote desktop/i];
const THERMAL_PATTERNS = [/xp-/i, /xprinter/i, /pos\b/i, /80mm/i, /58mm/i, /thermal/i, /tsc/i, /zebra/i, /rongta/i, /goojprt/i, /jolimark/i, /srp-?/i, /tpp/i, /printer.*80/i];

export function isVirtualPrinter(name: string): boolean {
  const n = (name || "").trim();
  if (!n) return false;
  return VIRTUAL_PATTERNS.some((r) => r.test(n));
}
function pickPhysicalPrinter(list: string[]): string {
  const physical = list.filter((p) => !isVirtualPrinter(p));
  if (physical.length === 0) return "";
  return physical.find((p) => THERMAL_PATTERNS.some((r) => r.test(p))) || physical[0];
}

interface PrintPreviewProps {
  html: string;
  title?: string;
  onClose: () => void;
  onPrint?: (printer: string, copies: number, html: string) => void;
  paperSize?: string;
  onPaperSizeChange?: (newPaperSize: string) => void;
  docType?: DocType;
}

export default function PrintPreview({ html, title, onClose, onPrint, paperSize: initialPaperSize, onPaperSizeChange, docType }: PrintPreviewProps) {
  const [printers, setPrinters] = useState<string[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState("");
  const [copies, setCopies] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [paperSize, setPaperSize] = useState(initialPaperSize || "80mm");
  const [exporting, setExporting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printDone, setPrintDone] = useState("");
  const [printError, setPrintError] = useState("");
  const [defaultPrinter, setDefaultPrinter] = useState("");
  const [currentHtml, setCurrentHtml] = useState(html);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const list = await listPrinters();
        setPrinters(list);
        let def = "";
        try { def = (await api.getDefaultPrinter()) || ""; } catch { def = ""; }
        setDefaultPrinter(def);
        const saved = localStorage.getItem(PRINTER_KEY);
        if (saved !== null && (saved === "" || (list.includes(saved) && !isVirtualPrinter(saved)))) { setSelectedPrinter(saved); return; }
        if (docType) {
          const configured = resolvePrinter(docType);
          if (configured && list.includes(configured) && !isVirtualPrinter(configured)) { setSelectedPrinter(configured); return; }
        }
        if (def && !isVirtualPrinter(def)) { setSelectedPrinter(""); return; }
        setSelectedPrinter(pickPhysicalPrinter(list));
      } catch { /* ignore */ }
    })();
  }, [docType]);

  const paperInfo = PAPER_SIZES.find((p) => p.value === paperSize) || PAPER_SIZES[1];
  const isThermal = paperSize === "58mm" || paperSize === "80mm";

  useEffect(() => { setCurrentHtml(html); }, [html]);
  useEffect(() => {
    if (iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) { doc.open(); doc.write(currentHtml); doc.close(); }
    }
  }, [currentHtml]);

  const handlePaperSizeChange = (newSize: string) => { setPaperSize(newSize); onPaperSizeChange?.(newSize); };

  const measureContentHeightMm = (): number | null => {
    try {
      const body = iframeRef.current?.contentDocument?.body;
      if (!body || !body.scrollHeight) return null;
      const hMm = body.scrollHeight * (25.4 / 96);
      if (!isFinite(hMm) || hMm <= 0) return null;
      return Math.ceil(hMm) + 6;
    } catch { return null; }
  };

  const getOutputHtml = (): string => {
    const spec = getPaperSpec(paperSize);
    if (!spec) return currentHtml;
    const css = buildPageCss(paperSize, { heightMm: spec.thermal ? (measureContentHeightMm() ?? undefined) : (spec.heightMm ?? undefined) });
    if (!css) return currentHtml;
    const tag = `<style id="tabarak-page-css">${css}</style>`;
    return currentHtml.includes("</head>") ? currentHtml.replace("</head>", `${tag}</head>`) : currentHtml + tag;
  };

  const handlePrint = async () => {
    if (printing) return;
    setPrintError(""); setPrintDone("");
    const outputHtml = getOutputHtml();
    if (onPrint) { onPrint(selectedPrinter, copies, outputHtml); return; }

    // Fast path for A4/A5 when using default printer: browser print dialog (instant)
    if (!isThermal && !selectedPrinter) {
      const w = window.open("", "_blank");
      if (w) {
        w.document.open();
        w.document.write(outputHtml);
        w.document.close();
        setTimeout(() => { w.focus(); w.print(); }, 250);
        setPrintDone("تم فتح نافذة طباعة النظام");
        window.setTimeout(() => setPrintDone(""), 2500);
        return;
      }
    }

    setPrinting(true);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("print_html_direct", { htmlContent: outputHtml, printerName: selectedPrinter || "", copies });
      setPrintDone(`تم إرسال الطباعة${selectedPrinter ? ` إلى "${selectedPrinter}"` : ""}`);
      window.setTimeout(() => setPrintDone(""), 3500);
    } catch (e) { setPrintError(String(e)); }
    finally { setPrinting(false); }
  };

  const handleExportPdf = async () => {
    if (exporting) return;
    setPrintError(""); setExporting(true);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const { save } = await import("@tauri-apps/plugin-dialog");
      const savePath = await save({ defaultPath: `${title || "invoice"}.pdf`, filters: [{ name: "PDF", extensions: ["pdf"] }] });
      if (!savePath) return;
      await invoke("export_pdf_direct", { htmlContent: getOutputHtml(), title: title || "invoice", savePath });
      setPrintDone("تم حفظ ملف PDF");
      window.setTimeout(() => setPrintDone(""), 2500);
    } catch (e) { setPrintError(String(e)); }
    finally { setExporting(false); }
  };

  const mmToPx = 3.7795;
  const displayScale = zoom / 100;
  const containerWidthPx = paperInfo.width * mmToPx * displayScale;
  const pill = (bg: string, color: string, border: string): React.CSSProperties => ({ background: bg, color, border: `1px solid ${border}`, padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700 });

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(15,23,42,0.55)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ background: "#f8fafc", borderRadius: 18, width: "min(1400px, 96vw)", height: "94vh", display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 25px 80px rgba(0,0,0,0.35)", border: "1px solid #e2e8f0" }}>
        <div style={{ padding: "14px 20px", background: "linear-gradient(180deg,#ffffff,#f8fafc)", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "#fff", display: "grid", placeItems: "center", fontSize: 18 }}>🖨️</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#0f172a" }}>{title || "معاينة الطباعة"}</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>مراجعة الفاتورة قبل الطباعة أو الحفظ</div>
            </div>
            <span style={pill(isThermal ? "#fffbeb" : "#eff6ff", isThermal ? "#92400e" : "#1d4ed8", isThermal ? "#fde68a" : "#bfdbfe")}>{paperInfo.label} • {paperInfo.width}×{paperInfo.height}mm</span>
          </div>
          <button onClick={onClose} style={{ width: 36, height: 36, borderRadius: 10, border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer", fontSize: 18, color: "#475569" }}>×</button>
        </div>

        <div style={{ padding: "12px 20px", borderBottom: "1px solid #e2e8f0", display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10, background: "#fff" }}>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "#475569" }}>
            <span>الطابعة</span>
            <select value={selectedPrinter} onChange={(e) => { setSelectedPrinter(e.target.value); try { localStorage.setItem(PRINTER_KEY, e.target.value); } catch {} }} style={{ padding: "9px 10px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 12, background: "#fff" }}>
              <option value="">الطابعة الافتراضية</option>
              {printers.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "#475569" }}>
            <span>مقاس الورق</span>
            <select value={paperSize} onChange={(e) => handlePaperSizeChange(e.target.value)} style={{ padding: "9px 10px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 12, background: "#fff" }}>
              {PAPER_SIZES.map((ps) => <option key={ps.value} value={ps.value}>{ps.label}</option>)}
            </select>
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 12, color: "#475569" }}>
            <span>عدد النسخ</span>
            <input type="number" min={1} max={99} value={copies} onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))} style={{ padding: "9px 10px", borderRadius: 10, border: "1px solid #cbd5e1", fontSize: 12, background: "#fff" }} />
          </label>
          <div style={{ display: "grid", gap: 4, fontSize: 12, color: "#475569" }}>
            <span>التكبير</span>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button onClick={() => setZoom(Math.max(25, zoom - 25))} style={{ width: 36, height: 36, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>-</button>
              <div style={{ flex: 1, textAlign: "center", padding: "8px 0", borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", fontWeight: 700, color: "#0f172a" }}>{zoom}%</div>
              <button onClick={() => setZoom(Math.min(300, zoom + 25))} style={{ width: 36, height: 36, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>+</button>
            </div>
          </div>
        </div>

        {isVirtualPrinter(selectedPrinter || defaultPrinter) && (
          <div style={{ margin: "10px 20px 0", padding: "10px 12px", borderRadius: 10, background: "#fffbeb", border: "1px solid #fde68a", color: "#92400e", fontSize: 12, fontWeight: 600 }}>
            تحذير: الطابعة المحددة/الافتراضية تبدو طابعة افتراضية (مثل PDF). اختر طابعة فعلية للطباعة المباشرة.
          </div>
        )}

        <div style={{ flex: 1, overflow: "auto", background: "linear-gradient(180deg,#cbd5e1,#94a3b8)", padding: 28, display: "flex", justifyContent: "center", alignItems: "flex-start" }}>
          <div style={{ background: "#fff", boxShadow: "0 12px 40px rgba(15,23,42,0.25)", borderRadius: isThermal ? 6 : 8, overflow: "hidden", width: containerWidthPx, minWidth: containerWidthPx, flexShrink: 0 }}>
            <iframe ref={iframeRef} title="print-preview" style={{ width: paperInfo.width + "mm", height: paperInfo.height + "mm", border: "none", display: "block", background: "#fff" }} sandbox="allow-same-origin" />
          </div>
        </div>

        <div style={{ padding: "12px 20px", borderTop: "1px solid #e2e8f0", display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center", background: "#fff", flexWrap: "wrap" }}>
          <div style={{ minHeight: 24, fontSize: 12, fontWeight: 700 }}>
            {printError && <span style={{ color: "#b91c1c", background: "#fef2f2", border: "1px solid #fecaca", padding: "6px 10px", borderRadius: 8, display: "inline-block" }}>خطأ: {printError}</span>}
            {!printError && printDone && <span style={{ color: "#166534", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "6px 10px", borderRadius: 8, display: "inline-block" }}>{printDone}</span>}
            {!printError && !printDone && <span style={{ color: "#64748b", fontWeight: 500 }}>تأكد من المقاس والطابعة ثم اضغط طباعة.</span>}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: "auto" }}>
            <button onClick={onClose} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#334155" }}>إغلاق</button>
            <button onClick={handleExportPdf} disabled={exporting || printing} style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #bfdbfe", background: exporting ? "#eff6ff" : "#fff", cursor: exporting || printing ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 700, color: "#1d4ed8" }}>{exporting ? "جاري الحفظ..." : "حفظ PDF"}</button>
            <button onClick={handlePrint} disabled={printing || exporting} style={{ padding: "10px 22px", borderRadius: 10, border: "none", background: printing || exporting ? "#94a3b8" : "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "#fff", cursor: printing || exporting ? "wait" : "pointer", fontSize: 13, fontWeight: 800, boxShadow: "0 8px 18px rgba(37,99,235,0.25)" }}>{printing ? "جاري إرسال الطباعة..." : "طباعة الآن"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
