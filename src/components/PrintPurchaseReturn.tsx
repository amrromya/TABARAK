import { useState } from "react";
import { Modal, money, useToast } from "./ui";
import { t } from "../i18n";
import { printSaleReceipt, getPrintSettings } from "../utils/directPrint";
import type { PurchaseReturn, Settings } from "../types";

/**
 * إيصال مرتجع مشتريات — معاينة أولاً ثم طباعة بزر واضح
 * (بدلاً من الطباعة الصامتة عند فتح المكوّن)
 */
export function PrintPurchaseReturn({
  purchaseReturn,
  settings,
  onClose,
}: {
  purchaseReturn: PurchaseReturn;
  settings: Settings;
  onClose: () => void;
}) {
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  const doPrint = async () => {
    setBusy(true);
    try {
      const ps = getPrintSettings();
      const items = purchaseReturn.items.map((it) => ({
        name: it.product_name.substring(0, 20),
        qty: String(it.quantity),
        price: it.cost_price.toFixed(2),
        total: it.total.toFixed(2),
      }));

      await printSaleReceipt({
        storeName: settings.store_name || "تبارك",
        phone: settings.phone || "",
        address: settings.address || "",
        invoiceNo: purchaseReturn.invoice_no,
        date: purchaseReturn.date,
        customerName: purchaseReturn.supplier_name ?? "—",
        paymentMethod: "",
        employeeName: purchaseReturn.employee_name || "",
        items,
        total: purchaseReturn.total,
        discount: purchaseReturn.discount,
        additional: purchaseReturn.additional || 0,
        netTotal: purchaseReturn.total - purchaseReturn.discount + (purchaseReturn.additional || 0),
        currency: settings.currency || "ج.م",
        footer: ps.invoiceFooter ? (settings.invoice_footer || "") : "",
        docType: "PURCHASE RETURN",
      });
      notify(t("sentToPrinter"));
    } catch (err) {
      notify(String(err instanceof Error ? err.message : err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${t("purchaseReturn")} ${purchaseReturn.invoice_no}`} onClose={onClose} width="560px">
      <div className="view-invoice">
        <div className="inv-meta">
          <div><span>{t("invoiceNumber")}:</span> <b>{purchaseReturn.invoice_no}</b></div>
          <div><span>{t("date")}:</span> <b>{purchaseReturn.date}</b></div>
          <div><span>{t("supplier")}:</span> <b>{purchaseReturn.supplier_name ?? "—"}</b></div>
          <div><span>{t("total")}:</span> <b>{money(purchaseReturn.total)}</b></div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>{t("itemNameHeader")}</th>
              <th>{t("quantity")}</th>
              <th>{t("purchasePriceHeader")}</th>
              <th>{t("total")}</th>
            </tr>
          </thead>
          <tbody>
            {purchaseReturn.items.map((it, i) => (
              <tr key={i}>
                <td>{it.product_name}</td>
                <td>{it.quantity}</td>
                <td>{money(it.cost_price)}</td>
                <td>{money(it.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="inv-totals">
          <div><span>{t("total")}:</span> <b>{money(purchaseReturn.total)}</b></div>
          {purchaseReturn.discount > 0 && (
            <div><span>{t("discount")}:</span> <b>{money(purchaseReturn.discount)}</b></div>
          )}
          <div className="inv-net">
            <span>{t("netTotal")}:</span>
            <b>
              {money(
                purchaseReturn.total - purchaseReturn.discount + (purchaseReturn.additional || 0),
              )}
            </b>
          </div>
        </div>
        <div className="modal-actions" style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <button className="btn primary" disabled={busy} onClick={doPrint}>
            {busy ? "…" : `🖨️ ${t("printInvoice")}`}
          </button>
          <button className="btn" onClick={onClose}>{t("close")}</button>
        </div>
      </div>
    </Modal>
  );
}
