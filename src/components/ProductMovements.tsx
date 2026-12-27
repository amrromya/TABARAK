import { useEffect, useState } from "react";
import { api } from "../api";
import { Modal, fmtDate, money, qty } from "./ui";
import type { Product, ProductMovement, StockMovement } from "../types";

const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  sale: "بيع",
  purchase: "شراء",
  sale_return: "مرتجع مبيعات",
  purchase_return: "مرتجع مشتريات",
  maintenance: "صيانة",
};

const MOVEMENT_TYPE_CLASS: Record<string, string> = {
  sale: "type-sale",
  purchase: "type-purchase",
  sale_return: "type-return",
  purchase_return: "type-return",
  maintenance: "type-maintenance",
};

const LEDGER_LABELS: Record<string, string> = {
  sale_out: "بيع (خصم)",
  sale_out_component: "بيع (مكوّن)",
  sale_return_in: "مرتجع بيع (إضافة)",
  sale_return_in_component: "مرتجع بيع (مكوّن)",
  sale_delete_in: "حذف بيع (إرجاع)",
  sale_delete_in_component: "حذف بيع (مكوّن)",
  sale_update_restore: "تعديل بيع (إرجاع قديم)",
  sale_update_restore_component: "تعديل بيع (إرجاع مكوّن)",
  sale_update_out: "تعديل بيع (خصم جديد)",
  sale_update_out_component: "تعديل بيع (خصم مكوّن)",
  purchase_in: "شراء (إضافة)",
  purchase_delete_out: "حذف شراء (خصم)",
  purchase_delete_out_component: "حذف شراء (مكوّن)",
  purchase_update_restore_out: "تعديل شراء (عكس قديم)",
  purchase_update_in: "تعديل شراء (إضافة جديد)",
  purchase_return_out: "مرتجع شراء (خصم)",
  purchase_return_out_component: "مرتجع شراء (مكوّن)",
};

export function ProductMovements({
  product,
  onClose,
  onViewInvoice,
}: {
  product: Product | null;
  onClose: () => void;
  onViewInvoice: (movement: ProductMovement) => void;
}) {
  const [tab, setTab] = useState<"docs" | "ledger">(product ? "docs" : "ledger");
  const [movements, setMovements] = useState<ProductMovement[]>([]);
  const [ledger, setLedger] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const p = tab === "docs"
      ? (product ? api.getProductMovements(product.id).then((data) => { if (active) setMovements(data); }) : Promise.resolve())
      : api.listStockMovements(product?.id ?? null, 300).then((data) => { if (active) setLedger(data as StockMovement[]); });
    p.catch(() => {}).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [product?.id, tab]);

  return (
    <Modal title={product ? `حركة الصنف: ${product.name}` : "سجل حركة المخزون (Ledger)"} onClose={onClose} width="980px">
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        {product && <button type="button" className={`btn ${tab === "docs" ? "primary" : ""}`} onClick={() => setTab("docs")}>حركات المستندات</button>}
        <button type="button" className={`btn ${tab === "ledger" ? "primary" : ""}`} onClick={() => setTab("ledger")}>سجل المخزون (Ledger)</button>
      </div>

      {loading ? (
        <div className="empty empty-loading">جاري التحميل...</div>
      ) : tab === "docs" ? (
        movements.length === 0 ? (
          <div className="empty">لا توجد حركات مسجلة لهذا الصنف.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>التاريخ</th>
                  <th>النوع</th>
                  <th>المرجع</th>
                  <th>الكمية</th>
                  <th>السعر</th>
                  <th>الإجمالي</th>
                  <th>العميل / المورد</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m, idx) => (
                  <tr key={`${m.type}-${m.id}`} style={{ cursor: "pointer" }} onClick={() => onViewInvoice(m)}>
                    <td className="text-center">{idx + 1}</td>
                    <td>{fmtDate(m.date)}</td>
                    <td><span className={`stmt-type-badge ${MOVEMENT_TYPE_CLASS[m.type] || ""}`}>{MOVEMENT_TYPE_LABELS[m.type] || m.type}</span></td>
                    <td className="strong">{m.reference}</td>
                    <td className={m.quantity > 0 ? "text-green" : "text-red"}>{m.quantity > 0 ? "+" : ""}{qty(m.quantity)}</td>
                    <td>{money(m.price)}</td>
                    <td>{money(m.total)}</td>
                    <td>{m.customer_name ?? m.supplier_name ?? m.warehouse_name ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        ledger.length === 0 ? (
          <div className="empty">لا توجد حركات في سجل المخزون بعد (سيتم التسجيل للحركات الجديدة).</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>التاريخ</th>
                  {!product && <th>الصنف</th>}
                  <th>الحركة</th>
                  <th>المرجع</th>
                  <th>التغيير</th>
                  <th>قبل</th>
                  <th>بعد</th>
                  <th>ملاحظة</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((m, idx) => (
                  <tr key={m.id}>
                    <td className="text-center">{idx + 1}</td>
                    <td>{fmtDate(m.date)}</td>
                    {!product && <td>{m.product_name || `#${m.product_id}`}</td>}
                    <td><span className="stmt-type-badge">{LEDGER_LABELS[m.movement_type] || m.movement_type}</span></td>
                    <td className="strong">{m.ref_type ? `${m.ref_type} #${m.ref_id ?? ""}` : "—"}</td>
                    <td className={m.quantity_change >= 0 ? "text-green" : "text-red"}>{m.quantity_change >= 0 ? "+" : ""}{qty(m.quantity_change)}</td>
                    <td>{m.before_qty == null ? "—" : qty(m.before_qty)}</td>
                    <td>{m.after_qty == null ? "—" : qty(m.after_qty)}</td>
                    <td>{m.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onClose}>إغلاق</button>
      </div>
    </Modal>
  );
}
