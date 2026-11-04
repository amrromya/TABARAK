import { useState } from "react";
import { Modal, money, useToast } from "./ui";
import { t } from "../i18n";
import { printSaleReceipt, getPrintSettings } from "../utils/directPrint";
import type { SaleReturn, Settings } from "../types";

/**
 * إيصال مرتجع مبيعات — معاينة أولاً ثم طباعة بزر واضح
 * (بدلاً من الطباعة الصامتة عند فتح المكوّن)
 */
export function PrintSaleReturn({
  saleReturn,
  settings,
  onClose,
}: {
  saleReturn: SaleReturn;
  settings: Settings;
  onClose: () => void;
}) {
  const notify = useToast();
  const [busy, setBusy] = useState(false);

  const doPrint = async () => {
    setBusy(true);
    try {
      const ps = getPrintSettings();
      const items = saleReturn.items.map((it) => ({
        name: it.product_name.substring(0, 20),
        qty: String(it.quantity),
        price: it.sell_price.toFixed(2),
        total: it.total.toFixed(2),
      }));

      await printSaleReceipt({
        storeName: settings.store_name || "تبارك",
        phone: settings.phone || "",
        address: settings.address || "",
        invoiceNo: saleReturn.invoice_no,
        date: saleReturn.date,
        customerName: saleReturn.customer_name ?? "نقدي",
        paymentMethod: saleReturn.payment_method,
        employeeName: saleReturn.employee_name || "",
        items,
        total: saleReturn.total,
        discount: saleReturn.discount,
        additional: saleReturn.additional || 0,
        netTotal: saleReturn.total - saleReturn.discount + (saleReturn.additional || 0),
        currency: settings.currency || "ج.م",
        footer: ps.invoiceFooter ? (settings.invoice_footer || "") : "",
        docType: "SALE RETURN",
      });
      notify(t("sentToPrinter"));
    } catch (err) {
      notify(String(err instanceof Error ? err.message : err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`${t("saleReturn")} R-${saleReturn.id}`} onClose={onClose} width="560px">
      <div className="view-invoice">
        <div className="inv-meta">
          <div><span>{t("invoiceNumber")}:</span> <b>{saleReturn.invoice_no}</b></div>
          <div><span>{t("date")}:</span> <b>{saleReturn.date}</b></div>
          <div><span>{t("customer")}:</span> <b>{saleReturn.customer_name ?? "—"}</b></div>
          <div><span>{t("total")}:</span> <b>{money(saleReturn.total)}</b></div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>{t("itemNameHeader")}</th>
              <th>{t("quantity")}</th>
              <th>{t("sellPriceHeader")}</th>
              <th>{t("total")}</th>
            </tr>
          </thead>
          <tbody>
            {saleReturn.items.map((it, i) => (
              <tr key={i}>
                <td>{it.product_name}</td>
                <td>{it.quantity}</td>
                <td>{money(it.sell_price)}</td>
                <td>{money(it.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="inv-totals">
          <div><span>{t("total")}:</span> <b>{money(saleReturn.total)}</b></div>
          {saleReturn.discount > 0 && (
            <div><span>{t("discount")}:</span> <b>{money(saleReturn.discount)}</b></div>
          )}
          <div className="inv-net">
            <span>{t("netTotal")}:</span>
            <b>
              {money(
                saleReturn.total - saleReturn.discount + (saleReturn.additional || 0),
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
