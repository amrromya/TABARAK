import { useEffect, useMemo, useState } from "react";
import { Modal } from "./ui";

import { getPrintSettings, savePrintSettings, generateBarcodeImage, printBarcodeLabel, getStoreName } from "../utils/directPrint";

export type BarcodePrintItem = {
  id?: number;
  name: string;
  barcode?: string | null;
  sell_price: number;
  quantity: number; // default print copies
};

export function BarcodePrintModal({
  title = "طباعة الباركود",
  items,
  onClose,
}: {
  title?: string;
  items: BarcodePrintItem[];
  onClose: () => void;
}) {
  const ps = useMemo(() => getPrintSettings(), []);
  const templates = ps.barcodeTemplates?.length ? ps.barcodeTemplates : [];
  const [templateId, setTemplateId] = useState(ps.activeBarcodeTemplate || templates[0]?.id || "default");
  const selected = useMemo(() => templates.find(t => t.id === templateId) || templates[0], [templates, templateId]);
  const [showPrice, setShowPrice] = useState<boolean>(selected?.showPrice ?? true);
  const [showName, setShowName] = useState<boolean>(selected?.showName ?? true);
  const [showBarcode, setShowBarcode] = useState<boolean>(selected?.showBarcode ?? true);
  const [showStore, setShowStore] = useState<boolean>(selected?.showStoreName ?? true);
  const [widthMm, setWidthMm] = useState<number>(selected?.widthMm ?? 38);
  const [heightMm, setHeightMm] = useState<number>(selected?.heightMm ?? 25);
  const [rows, setRows] = useState<BarcodePrintItem[]>(items.map(i => ({ ...i, quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)) })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [htmlPreview, setHtmlPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    setShowPrice(selected.showPrice);
    setShowName(selected.showName);
    setShowBarcode(selected.showBarcode);
    setShowStore(selected.showStoreName);
    setWidthMm(Number(selected.widthMm) || 38);
    setHeightMm(Number(selected.heightMm) || 25);
  }, [templateId]); // eslint-disable-line

  function persistSize(nextW: number, nextH: number) {
    const w = Math.max(10, Math.min(200, Number(nextW) || 38));
    const h = Math.max(10, Math.min(200, Number(nextH) || 25));
    setWidthMm(w);
    setHeightMm(h);
    if (!selected) return;
    const psNow = getPrintSettings();
    const updated = (psNow.barcodeTemplates || []).map((t: any) => t.id === selected.id ? { ...t, widthMm: w, heightMm: h } : t);
    savePrintSettings({ barcodeTemplates: updated, activeBarcodeTemplate: selected.id });
  }

  useEffect(() => {
    const first = rows[0];
    const val = (first?.barcode || String(first?.id || "")).trim();
    if (!val) { setPreview(""); return; }
    let active = true;
    generateBarcodeImage(val, selected?.barcodeType).then((img) => { if (active) setPreview(img); }).catch(() => { if (active) setPreview(""); });
    return () => { active = false; };
  }, [rows, selected?.barcodeType]);

  const totalLabels = rows.reduce((s, r) => s + Math.max(0, Math.floor(Number(r.quantity) || 0)), 0);

  async function buildLabelsHtml() {
    const printable = rows.filter(r => Math.floor(Number(r.quantity) || 0) > 0);
    if (printable.length === 0) throw new Error("حدد كمية طباعة لصنف واحد على الأقل.");
    const storeName = "المتجر";
    const labels: string[] = [];
    for (const r of printable) {
      const barcodeValue = (r.barcode || (r.id ? String(r.id) : "")).trim();
      if (!barcodeValue) throw new Error(`الصنف "${r.name}" ليس له باركود.`);
      const img = await generateBarcodeImage(barcodeValue, selected?.barcodeType);
      const count = Math.max(1, Math.floor(Number(r.quantity) || 1));
      const labelHtml = `
        <div class="label">
          ${showStore ? `<div class="store">${storeName}</div>` : ''}
          ${showName ? `<div class="name">${r.name}</div>` : ''}
          <img src="${img}" class="barcode" />
          ${showBarcode ? `<div class="code">${barcodeValue}</div>` : ''}
          ${showPrice ? `<div class="price">${Number(r.sell_price||0).toFixed(2)} ج.م</div>` : ''}
        </div>`;
      for (let i=0;i<count;i++) labels.push(labelHtml);
    }
    const w = Math.max(10, Number(widthMm) || 38);
    const h = Math.max(10, Number(heightMm) || 25);
    return `<!doctype html><html dir="rtl"><head><meta charset="utf-8"/><style>
      @page { size: ${w}mm ${h}mm; margin: 2mm; }
      body{margin:0;font-family:Tahoma,Arial,sans-serif;background:#f1f5f9;padding:10px}
      .grid{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}
      .label{width:${w}mm;min-height:${Math.max(10,h-4)}mm;box-sizing:border-box;border:1px solid #e5e7eb;background:#fff;padding:2mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;page-break-inside:avoid;border-radius:4px}
      .store{font-size:10px;font-weight:700}.name{font-size:11px;font-weight:600;margin:2px 0}.barcode{max-width:100%;height:${Math.max(12, Math.min(30, h-10))}mm;object-fit:contain}.code{font-size:10px;color:#444}.price{font-size:13px;font-weight:700;margin-top:2px}
      @media print { body{background:#fff;padding:0} .label{border:none;border-radius:0} }
    </style></head><body><div class="grid">${labels.join('')}</div></body></html>`;
  }

  async function handlePreview() {
    setError(null);
    setBusy(true);
    try {
      const html = await buildLabelsHtml();
      setHtmlPreview(html);
    } catch (e: any) {
      setError(String(e?.message || e));
    } finally { setBusy(false); }
  }

  async function handlePrint() {
    setError(null);
    const printable = rows.filter(r => Math.floor(Number(r.quantity) || 0) > 0);
    if (printable.length === 0) { setError("حدد كمية طباعة لصنف واحد على الأقل."); return; }
    setBusy(true);
    try {
      const storeName = await getStoreName();
      for (const r of printable) {
        const barcodeValue = (r.barcode || (r.id ? String(r.id) : "")).trim();
        if (!barcodeValue) throw new Error(`الصنف "${r.name}" ليس له باركود.`);
        const img = await generateBarcodeImage(barcodeValue, selected?.barcodeType);
        await printBarcodeLabel({
          barcodeImageBase64: img,
          productName: r.name,
          barcodeValue,
          price: r.sell_price || 0,
          storeName,
          quantity: Math.max(1, Math.floor(Number(r.quantity) || 1)),
          widthMm: Math.max(10, Number(widthMm) || 38),
          heightMm: Math.max(10, Number(heightMm) || 25),
          showName,
          showPrice,
          showBarcode,
          showStore,
        });
      }
      onClose();
    } catch (e: any) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose} width="900px" zIndex={20000}>
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 16 }}>
        <div>
          <div className="form-grid" style={{ marginBottom: 12 }}>
            <label className="field">
              <span>مقاس/قالب الباركود</span>
              <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                {templates.map(t => (
                  <option key={t.id} value={t.id}>{t.name} ({t.widthMm}×{t.heightMm} مم)</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>العرض (mm)</span>
              <input type="number" min={10} max={200} value={widthMm} onChange={(e)=>{ const v=e.target.value; setWidthMm(v===""? ("" as any): Number(v)); }} onBlur={(e)=>{ const n=Number(e.target.value); persistSize(Math.max(10, Math.min(200, Number.isFinite(n)&&n>0?n:38)), Number(heightMm)||25); }} />
            </label>
            <label className="field">
              <span>الارتفاع (mm)</span>
              <input type="number" min={10} max={200} value={heightMm} onChange={(e)=>{ const v=e.target.value; setHeightMm(v===""? ("" as any): Number(v)); }} onBlur={(e)=>{ const n=Number(e.target.value); persistSize(Number(widthMm)||38, Math.max(10, Math.min(200, Number.isFinite(n)&&n>0?n:25))); }} />
            </label>
            <label className="field">
              <span>إجمالي الملصقات</span>
              <input value={String(totalLabels)} readOnly />
            </label>
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={showName} onChange={e => setShowName(e.target.checked)} /> اسم الصنف</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={showPrice} onChange={e => setShowPrice(e.target.checked)} /> السعر</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={showBarcode} onChange={e => setShowBarcode(e.target.checked)} /> رقم الباركود</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={showStore} onChange={e => setShowStore(e.target.checked)} /> اسم المتجر</label>
          </div>

          <div className="table-wrap" style={{ maxHeight: 360, overflow: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>الصنف</th>
                  <th>الباركود</th>
                  <th>السعر</th>
                  <th style={{ width: 120 }}>عدد الملصقات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => (
                  <tr key={`${r.id ?? r.barcode ?? idx}`}>
                    <td>{idx + 1}</td>
                    <td>{r.name}</td>
                    <td>{r.barcode || (r.id ? String(r.id) : "—")}</td>
                    <td>{Number(r.sell_price || 0).toFixed(2)}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={r.quantity}
                        onChange={(e) => {
                          const v = Math.max(0, Math.floor(Number(e.target.value) || 0));
                          setRows(prev => prev.map((x, i) => i === idx ? { ...x, quantity: v } : x));
                        }}
                        style={{ width: 90 }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {error && <div style={{ color: "#dc2626", marginTop: 10 }}>{error}</div>}
        </div>

        <div style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, background: "#fafafa" }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>معاينة</div>
          <div style={{ background: "#fff", border: "1px dashed #d1d5db", borderRadius: 8, padding: 12, minHeight: 180, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 }}>
            {showStore && <div style={{ fontSize: 12, fontWeight: 700 }}>المتجر</div>}
            {showName && <div style={{ fontSize: 13, fontWeight: 600, textAlign: "center" }}>{rows[0]?.name || "اسم الصنف"}</div>}
            {preview ? <img src={preview} alt="barcode" style={{ maxWidth: "100%", maxHeight: 90 }} /> : <div style={{ color: "#94a3b8" }}>لا يوجد باركود</div>}
            {showBarcode && <div style={{ fontSize: 11, color: "#475569" }}>{rows[0]?.barcode || rows[0]?.id || "—"}</div>}
            {showPrice && <div style={{ fontSize: 14, fontWeight: 700 }}>{Number(rows[0]?.sell_price || 0).toFixed(2)} ج.م</div>}
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>
            القالب الافتراضي يأتي من إعدادات الطباعة ويمكن تغييره لهذه العملية.
          </div>
        </div>
      </div>

      <div className="form-actions" style={{ marginTop: 16 }}>
        <button type="button" className="btn" onClick={onClose} disabled={busy}>إلغاء</button>
        <button type="button" className="btn" onClick={handlePreview} disabled={busy}>{busy ? "جاري التحضير..." : "معاينة قبل الطباعة"}</button>
        <button type="button" className="btn primary" onClick={handlePrint} disabled={busy}>{busy ? "جاري الطباعة..." : "طباعة مباشرة"}</button>
      </div>
      {htmlPreview && (
        <Modal title="معاينة طباعة الباركود" onClose={() => setHtmlPreview(null)} width="1100px" zIndex={21000}>
          <div style={{ display:'flex', gap:12, alignItems:'center', justifyContent:'space-between', marginBottom:12, flexWrap:'wrap' }}>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap', fontSize:13, color:'#475569' }}>
              <span>القالب: <b style={{color:'#0f172a'}}>{selected?.name || '-'}</b></span>
              <span>المقاس: <b style={{color:'#0f172a'}}>{Math.max(10, Number(widthMm) || 38)}×{Math.max(10, Number(heightMm) || 25)} مم</b></span>
              <span>عدد الملصقات: <b style={{color:'#0f172a'}}>{totalLabels}</b></span>
              <span>الأصناف: <b style={{color:'#0f172a'}}>{rows.filter(r=>Math.floor(Number(r.quantity)||0)>0).length}</b></span>
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <button type="button" className="btn" onClick={() => {
                const w = window.open('', '_blank');
                if (!w) return;
                w.document.open(); w.document.write(htmlPreview); w.document.close();
                setTimeout(() => { w.focus(); w.print(); }, 300);
              }}>طباعة من المتصفح</button>
              <button type="button" className="btn primary" onClick={handlePrint} disabled={busy}>{busy ? 'جاري الطباعة...' : 'طباعة مباشرة للطابعة'}</button>
            </div>
          </div>
          <div style={{ border:'1px solid #e5e7eb', borderRadius:10, overflow:'hidden', background:'#f8fafc', height:'70vh' }}>
            <iframe title="barcode-preview" srcDoc={htmlPreview} style={{ width:'100%', height:'100%', border:0, background:'#f8fafc' }} />
          </div>
        </Modal>
      )}
    </Modal>
  );
}
