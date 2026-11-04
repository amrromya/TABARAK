import { useState, useEffect, useRef } from "react";
import { listPrinters } from "../utils/directPrint";
import { api } from "../api";
import { buildPageCss, getPaperSpec, resolvePrinter, type DocType } from "../utils/printSystem";

const PAPER_SIZES = [
  { value: "58mm", label: "58mm حرارية", width: 58, height: 200 },
  { value: "80mm", label: "80mm حرارية", width: 80, height: 250 },
  { value: "A5", label: "A5", width: 148, height: 210 },
  { value: "A4", label: "A4", width: 210, height: 297 },
];

const PRINTER_KEY = "tabarak_print_printer";

const VIRTUAL_PATTERNS = [/pdf/i, /xps/i, /onenote/i, /fax/i, /anydesk/i, /teamviewer/i, /remote desktop/i];
const THERMAL_PATTERNS = [/xp-/i, /xprinter/i, /pos\b/i, /80mm/i, /58mm/i, /thermal/i, /tsc/i, /zebra/i, /rongta/i, /goojprt/i, /jolimark/i, /srp-?/i, /tpp/i, /printer.*80/i];

/** طابعات مثل "Microsoft Print to PDF" لا تطبع ورقاً بل تفتح نافذة حفظ ملف. */
export function isVirtualPrinter(name: string): boolean {
  const n = (name || "").trim();
  if (!n) return false;
  return VIRTUAL_PATTERNS.some((r) => r.test(n));
}

/** اختيار طابعة حقيقية (تفضيل الطابعات الحرارية) عند عدم وجود طابعة افتراضية مناسبة. */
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
  /** لاختيار الطابعة الموحدة (resolvePrinter) عند عدم وجود اختيار سابق */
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
        try {
          def = (await api.getDefaultPrinter()) || "";
        } catch {
          def = "";
        }
        setDefaultPrinter(def);

        // احترم اختيار المستخدم السابق إن كان طابعة حقيقية
        const saved = localStorage.getItem(PRINTER_KEY);
        if (saved !== null && (saved === "" || (list.includes(saved) && !isVirtualPrinter(saved)))) {
          setSelectedPrinter(saved);
          return;
        }
        // الطابعة الموحدة للمستند من إعدادات الطباعة (resolvePrinter)
        if (docType) {
          const configured = resolvePrinter(docType);
          if (configured && list.includes(configured) && !isVirtualPrinter(configured)) {
            setSelectedPrinter(configured);
            return;
          }
        }
        if (def && !isVirtualPrinter(def)) {
          setSelectedPrinter(""); // الافتراضية حقيقية → استخدمها
          return;
        }
        // الطابعة الافتراضية افتراضية (PDF مثلاً) → اختر طابعة حقيقية تلقائياً
        setSelectedPrinter(pickPhysicalPrinter(list));
      } catch {
        // تجاهل
      }
    })();
  }, []);

  const paperInfo = PAPER_SIZES.find((p) => p.value === paperSize) || PAPER_SIZES[1];
  const isThermal = paperSize === "58mm" || paperSize === "80mm";

  useEffect(() => {
    setCurrentHtml(html);
  }, [html]);

  useEffect(() => {
    if (iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(currentHtml);
        doc.close();
      }
    }
  }, [currentHtml]);

  const handlePaperSizeChange = (newSize: string) => {
    setPaperSize(newSize);
    if (onPaperSizeChange) {
      onPaperSizeChange(newSize);
    }
  };

  // للورق الحراري نقيس ارتفاع المحتوى الحقيقي ونضبط مقاس الصفحة عليه،
  // حتى لا تكون الصفحة أطول من الورق (يُهدر ورق) ولا أقصر (تُقسم الفاتورة).
  const measureContentHeightMm = (): number | null => {
    try {
      const body = iframeRef.current?.contentDocument?.body;
      if (!body || !body.scrollHeight) return null;
      const hMm = body.scrollHeight * (25.4 / 96);
      if (!isFinite(hMm) || hMm <= 0) return null;
      return Math.ceil(hMm) + 6;
    } catch {
      return null;
    }
  };

  const getOutputHtml = (): string => {
    const spec = getPaperSpec(paperSize);
    if (!spec) return currentHtml;
    const css = buildPageCss(paperSize, {
      heightMm: spec.thermal ? (measureContentHeightMm() ?? undefined) : (spec.heightMm ?? undefined),
    });
    if (!css) return currentHtml;
    const tag = `<style id="tabarak-page-css">${css}</style>`;
    return currentHtml.includes("</head>")
      ? currentHtml.replace("</head>", `${tag}</head>`)
      : currentHtml + tag;
  };

  const handlePrint = async () => {
    setPrintError("");
    setPrintDone("");
    const outputHtml = getOutputHtml();
    if (onPrint) {
      onPrint(selectedPrinter, copies, outputHtml);
      return;
    }
    setPrinting(true);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("print_html_direct", {
        htmlContent: outputHtml,
        printerName: selectedPrinter || "",
        copies,
      });
      setPrintDone(`✅ تمت الطباعة${selectedPrinter ? ` على "${selectedPrinter}"` : ""}`);
      window.setTimeout(() => setPrintDone(""), 4000);
    } catch (e) {
      setPrintError(String(e));
    } finally {
      setPrinting(false);
    }
  };

  const handleExportPdf = async () => {
    setPrintError("");
    setExporting(true);
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const { save } = await import("@tauri-apps/plugin-dialog");
      const defaultName = `${title || "invoice"}.pdf`;
      const savePath = await save({
        defaultPath: defaultName,
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (!savePath) {
        setExporting(false);
        return;
      }
      await invoke("export_pdf_direct", {
        htmlContent: getOutputHtml(),
        title: title || "invoice",
        savePath: savePath,
      });
    } catch (e) {
      setPrintError(String(e));
    } finally {
      setExporting(false);
    }
  };

  const mmToPx = 3.7795;
  const displayScale = zoom / 100;
  const containerWidthPx = paperInfo.width * mmToPx * displayScale;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      background: "rgba(0,0,0,0.6)", display: "flex",
      alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        background: "#fff", borderRadius: 16, width: "95vw", height: "95vh",
        display: "flex", flexDirection: "column", overflow: "hidden",
        boxShadow: "0 25px 60px rgba(0,0,0,0.3)",
      }}>
        {/* Header */}
        <div style={{
          padding: "12px 20px", borderBottom: "1px solid #e2e8f0",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: "#f8fafc",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "#1e293b" }}>
              {title || "معاينة الطباعة"}
            </h3>
            <span style={{
              background: isThermal ? "#fef3c7" : "#e0e7ff",
              color: isThermal ? "#92400e" : "#3730a3",
              padding: "2px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
            }}>
              {paperInfo.label} {paperInfo.width}×{paperInfo.height}mm
            </span>
          </div>
          <button onClick={onClose} style={{
            background: "none", border: "none", fontSize: 22, cursor: "pointer",
            color: "#64748b", padding: 4,
          }}>✕</button>
        </div>

        {/* Toolbar */}
        <div style={{
          padding: "8px 20px", borderBottom: "1px solid #e2e8f0",
          display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
          background: "#f1f5f9",
        }}>
          <label style={{ fontSize: 12, color: "#475569" }}>الطابعة:</label>
          <select
            value={selectedPrinter}
            onChange={(e) => {
              setSelectedPrinter(e.target.value);
              try {
                localStorage.setItem(PRINTER_KEY, e.target.value);
              } catch {
                // ignore
              }
            }}
            style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 12, minWidth: 150 }}
          >
            <option value="">الافتراضية</option>
            {printers.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          {isVirtualPrinter(selectedPrinter || defaultPrinter) && (
            <span style={{
              background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d",
              padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600,
            }}>
              ⚠️ طابعة افتراضية (تحفظ كملف ولا تطبع)
            </span>
          )}

          <label style={{ fontSize: 12, color: "#475569" }}>المقاس:</label>
          <select
            value={paperSize}
            onChange={(e) => handlePaperSizeChange(e.target.value)}
            style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 12, minWidth: 110 }}
          >
            {PAPER_SIZES.map((ps) => (
              <option key={ps.value} value={ps.value}>{ps.label}</option>
            ))}
          </select>

          <label style={{ fontSize: 12, color: "#475569" }}>النسخ:</label>
          <input
            type="number"
            min={1}
            max={99}
            value={copies}
            onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
            style={{ width: 50, padding: "4px 6px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 12, textAlign: "center" }}
          />

          <div style={{ flex: 1 }} />

          <label style={{ fontSize: 12, color: "#475569" }}>التكبير:</label>
          <button
            onClick={() => setZoom(Math.max(25, zoom - 25))}
            style={{ padding: "4px 8px", borderRadius: 4, border: "1px solid #cbd5e1", cursor: "pointer", fontSize: 12, background: "#fff" }}
          >−</button>
          <span style={{ fontSize: 12, color: "#475569", minWidth: 40, textAlign: "center" }}>{zoom}%</span>
          <button
            onClick={() => setZoom(Math.min(300, zoom + 25))}
            style={{ padding: "4px 8px", borderRadius: 4, border: "1px solid #cbd5e1", cursor: "pointer", fontSize: 12, background: "#fff" }}
          >+</button>
        </div>

        {/* Preview Area */}
        <div style={{
          flex: 1, overflow: "auto", background: "#64748b",
          display: "flex", justifyContent: "center", alignItems: "flex-start",
          padding: 24,
        }}>
          <div style={{
            background: "#fff",
            boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
            borderRadius: isThermal ? 2 : 4,
            overflow: "hidden",
            width: containerWidthPx,
            minWidth: containerWidthPx,
            flexShrink: 0,
          }}>
            <iframe
              ref={iframeRef}
              title="print-preview"
              style={{
                width: paperInfo.width + "mm",
                height: paperInfo.height + "mm",
                border: "none",
                display: "block",
              }}
              sandbox="allow-same-origin"
            />
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: "10px 20px", borderTop: "1px solid #e2e8f0",
          display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center",
          background: "#f8fafc",
        }}>
          {printError && (
            <span style={{
              color: "#b91c1c", fontSize: 12, fontWeight: 600,
              background: "#fef2f2", border: "1px solid #fecaca",
              borderRadius: 6, padding: "4px 10px", maxWidth: "60%",
            }}>
              ❌ {printError}
            </span>
          )}
          {printDone && (
            <span style={{
              color: "#15803d", fontSize: 12, fontWeight: 600,
              background: "#f0fdf4", border: "1px solid #bbf7d0",
              borderRadius: 6, padding: "4px 10px", maxWidth: "60%",
            }}>
              {printDone}
            </span>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: "auto" }}>
          <button onClick={onClose} style={{
            padding: "8px 16px", borderRadius: 8, border: "1px solid #cbd5e1",
            background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 500,
          }}>إلغاء</button>
          <button
            onClick={handleExportPdf}
            disabled={exporting}
            style={{
              padding: "8px 20px", borderRadius: 8, border: "1px solid #cbd5e1",
              background: exporting ? "#f1f5f9" : "#fff", cursor: exporting ? "not-allowed" : "pointer",
              fontSize: 13, fontWeight: 600, color: "#1e3a5f",
              display: "flex", alignItems: "center", gap: 6,
            }}
          >
            {exporting ? "⏳ جاري التصدير..." : "📄 تصدير PDF"}
          </button>
          <button
            onClick={handlePrint}
            disabled={printing || exporting}
            style={{
              padding: "8px 20px", borderRadius: 8, border: "none",
              background: printing
                ? "#94a3b8"
                : "linear-gradient(135deg, #2563eb, #1d4ed8)",
              color: "#fff",
              cursor: printing ? "wait" : "pointer",
              fontSize: 13, fontWeight: 600,
              opacity: printing ? 0.9 : 1,
            }}
          >
            {printing ? "⏳ جارٍ الطباعة..." : "🖨️ طباعة"}
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
