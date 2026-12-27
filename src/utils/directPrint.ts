import { api } from "../api";
import { getProfessionalPrintSettings, resolvePrinter } from "./printSystem";

// ===== Print Profile Types =====
export type PaperSize = "A4" | "A5" | "80mm" | "58mm" | "custom";
export type Orientation = "portrait" | "landscape";
export type BarcodeType = "CODE128" | "EAN13" | "EAN8" | "UPC_A" | "QR_CODE";

export interface PrintProfile {
  id: string;
  name: string;
  printer: string;
  paperSize: PaperSize;
  orientation: Orientation;
  margins: number;
  scale: number;
  copies: number;
  preview: boolean;
  directPrint: boolean;
  header: boolean;
  footer: boolean;
  showHeader: boolean;
  showFooter: boolean;
}

export interface BarcodeTemplate {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  showName: boolean;
  showPrice: boolean;
  showBarcode: boolean;
  showStoreName: boolean;
  showSku: boolean;
  fontSize: number;
  barcodeType: BarcodeType;
  hGap: number;
  vGap: number;
}

export interface PrintSettings {
  // General
  defaultPrinter: string;
  showPrintPreview: boolean;

  // Document printers
  receiptPrinter: string;
  invoicePrinter: string;
  barcodePrinter: string;
  reportPrinter: string;

  // Invoice settings
  invoicePaper: string;
  invoiceLandscape: boolean;
  invoiceMargins: number;
  invoiceHeader: boolean;
  invoiceFooter: boolean;
  invoiceLogo: string;
  warrantyText: string;
  defaultCopies: number;

  // Barcode settings
  barcodeWidth: number;
  barcodeHeight: number;
  barcodeFontSize: number;
  barcodeShowName: boolean;
  barcodeShowPrice: boolean;
  barcodeShowBarcode: boolean;
  barcodeShowStoreName: boolean;
  barcodeType: BarcodeType;
  barcodeDefaultCopies: number;

  // Receipt settings
  receiptFontSize: number;
  receiptPrimaryColor: string;
  receiptShowEmployee: boolean;
  receiptShowPayment: boolean;
  receiptShowDate: boolean;
  receiptShowCustomer: boolean;
  receiptThankYouText: string;
  receiptHeaderAlign: string;

  // Print profiles (for different document types)
  profiles: Record<string, PrintProfile>;

  // Barcode templates
  barcodeTemplates: BarcodeTemplate[];
  activeBarcodeTemplate: string;
}

const DEFAULT_PROFILES: Record<string, PrintProfile> = {
  sales_invoice: { id: "sales_invoice", name: "فاتورة مبيعات", printer: "", paperSize: "80mm", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: false, directPrint: true, header: true, footer: true, showHeader: true, showFooter: true },
  purchase_invoice: { id: "purchase_invoice", name: "فاتورة مشتريات", printer: "", paperSize: "80mm", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: false, directPrint: true, header: true, footer: true, showHeader: true, showFooter: true },
  return_invoice: { id: "return_invoice", name: "فاتورة مرتجع", printer: "", paperSize: "80mm", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: false, directPrint: true, header: true, footer: true, showHeader: true, showFooter: true },
  barcode_label: { id: "barcode_label", name: "بطاقة باركود", printer: "", paperSize: "custom", orientation: "portrait", margins: 5, scale: 100, copies: 1, preview: false, directPrint: true, header: false, footer: false, showHeader: false, showFooter: false },
  customer_receipt: { id: "customer_receipt", name: "إيصال عميل", printer: "", paperSize: "80mm", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: false, directPrint: true, header: true, footer: true, showHeader: true, showFooter: true },
  report: { id: "report", name: "تقرير", printer: "", paperSize: "A4", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: true, directPrint: false, header: true, footer: true, showHeader: true, showFooter: true },
  inventory_report: { id: "inventory_report", name: "تقرير مخزون", printer: "", paperSize: "A4", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: true, directPrint: false, header: true, footer: true, showHeader: true, showFooter: true },
  payment_receipt: { id: "payment_receipt", name: "سند دفع/قبض", printer: "", paperSize: "80mm", orientation: "portrait", margins: 10, scale: 100, copies: 1, preview: false, directPrint: true, header: true, footer: true, showHeader: true, showFooter: true },
};

const DEFAULT_TEMPLATES: BarcodeTemplate[] = [
  { id: "default", name: "الافتراضي", widthMm: 38, heightMm: 25, showName: true, showPrice: true, showBarcode: true, showStoreName: true, showSku: false, fontSize: 9, barcodeType: "CODE128", hGap: 2, vGap: 2 },
  { id: "compact", name: "مضغوط", widthMm: 30, heightMm: 20, showName: true, showPrice: true, showBarcode: true, showStoreName: false, showSku: false, fontSize: 8, barcodeType: "CODE128", hGap: 1, vGap: 1 },
  { id: "large", name: "كبير", widthMm: 70, heightMm: 40, showName: true, showPrice: true, showBarcode: true, showStoreName: true, showSku: true, fontSize: 12, barcodeType: "CODE128", hGap: 3, vGap: 3 },
  { id: "price_only", name: "السعر فقط", widthMm: 35, heightMm: 20, showName: false, showPrice: true, showBarcode: true, showStoreName: false, showSku: false, fontSize: 9, barcodeType: "CODE128", hGap: 2, vGap: 2 },
];

const DEFAULT_SETTINGS: PrintSettings = {
  defaultPrinter: "",
  showPrintPreview: false,

  receiptPrinter: "80mm",
  invoicePrinter: "",
  barcodePrinter: "",
  reportPrinter: "",

  invoicePaper: "A4",
  invoiceLandscape: false,
  invoiceMargins: 10,
  invoiceHeader: true,
  invoiceFooter: true,
  invoiceLogo: "",
  warrantyText: "",
  defaultCopies: 1,

  barcodeWidth: 38,
  barcodeHeight: 25,
  barcodeFontSize: 9,
  barcodeShowName: true,
  barcodeShowPrice: true,
  barcodeShowBarcode: true,
  barcodeShowStoreName: true,
  barcodeType: "CODE128",
  barcodeDefaultCopies: 1,

  receiptFontSize: 10,
  receiptPrimaryColor: "#000000",
  receiptShowEmployee: true,
  receiptShowPayment: true,
  receiptShowDate: true,
  receiptShowCustomer: true,
  receiptThankYouText: "شكراً لاختياركم!",
  receiptHeaderAlign: "center",

  profiles: DEFAULT_PROFILES,
  barcodeTemplates: DEFAULT_TEMPLATES,
  activeBarcodeTemplate: "default",
};

// ===== Settings Management =====

const LEGACY_STORAGE_KEY = "tabarak_print_settings";
const PRO_STORAGE_KEY = "tabarak_pro_print_settings";

/** قراءة الإيصال من المخزن الموحد (tabarak_pro_print_settings.receipt) */
function readUnifiedReceipt(): Partial<PrintSettings> | null {
  try {
    const raw = localStorage.getItem(PRO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.receipt && typeof parsed.receipt === "object") {
      return parsed.receipt as Partial<PrintSettings>;
    }
  } catch {}
  return null;
}

/** كتابة الإيصال داخل المخزن الموحد (يبقى المخزن القديم مرآة للتوافق) */
function writeUnifiedReceipt(next: PrintSettings) {
  try {
    const raw = localStorage.getItem(PRO_STORAGE_KEY);
    const pro = raw ? JSON.parse(raw) : {};
    pro.receipt = next;
    localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(pro));
  } catch {}
}

/** ترحيل الإعدادات القديمة إلى المخزن الموحد عند أول قراءة */
function migrateLegacyReceipt(legacy: PrintSettings) {
  if (!readUnifiedReceipt()) writeUnifiedReceipt(legacy);
}

export function getPrintSettings(): PrintSettings {
  const unified = readUnifiedReceipt();
  if (unified) {
    return {
      ...DEFAULT_SETTINGS,
      ...unified,
      barcodeTemplates:
        unified.barcodeTemplates?.length ? unified.barcodeTemplates : DEFAULT_TEMPLATES,
    };
  }
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const merged: PrintSettings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        barcodeTemplates: parsed.barcodeTemplates?.length ? parsed.barcodeTemplates : DEFAULT_TEMPLATES,
      };
      migrateLegacyReceipt(merged);
      return merged;
    }
  } catch {}
  return DEFAULT_SETTINGS;
}

export function getCompanyLogo(): string {
  try {
    const raw = localStorage.getItem("tabarak_pro_print_settings");
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.companyInfo?.logo || "";
    }
  } catch {}
  return "";
}

export function savePrintSettings(settings: Partial<PrintSettings>) {
  const current = getPrintSettings();
  const next = { ...current, ...settings };
  // المرآة القديمة للتوافق + المخزن الموحد كمصدر حقيقة
  localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(next));
  writeUnifiedReceipt(next);
  return next;
}

export function getProfile(profileId: string): PrintProfile {
  const ps = getPrintSettings();
  return ps.profiles[profileId] || DEFAULT_PROFILES.sales_invoice;
}

/**
 * المصدر الوحيد لإعدادات الباركود = barcodeConfig في المخزن الموحد
 * (tabarak_pro_print_settings) — نفس ما يتحريره تبويب "الباركود" في الإعدادات.
 * القوالب القديمة (barcodeTemplates) صارت للتوافق فقط ولا تُستخدم في الطباعة.
 */
export function getActiveBarcodeTemplate(): BarcodeTemplate {
  const cfg = getProfessionalPrintSettings().barcodeConfig;
  return {
    id: "pro",
    name: "الإعدادات الاحترافية",
    widthMm: cfg.widthMm || 38,
    heightMm: cfg.heightMm || 25,
    showName: cfg.showName !== false,
    showPrice: cfg.showPrice !== false,
    showBarcode: cfg.showBarcode !== false,
    showStoreName: cfg.showStoreName !== false,
    showSku: !!cfg.showSku,
    fontSize: cfg.fontSize || 9,
    barcodeType: (cfg.barcodeType as BarcodeType) || "CODE128",
    hGap: typeof cfg.labelGap === "number" ? cfg.labelGap : 2,
    vGap: typeof cfg.labelGap === "number" ? cfg.labelGap : 2,
  };
}

/** @deprecated القوالب القديمة للتوافق فقط — الإعدادات الآن في barcodeConfig */
export function saveBarcodeTemplate(template: BarcodeTemplate) {
  const ps = getPrintSettings();
  const idx = ps.barcodeTemplates.findIndex((t) => t.id === template.id);
  if (idx >= 0) {
    ps.barcodeTemplates[idx] = template;
  } else {
    ps.barcodeTemplates.push(template);
  }
  savePrintSettings({ barcodeTemplates: ps.barcodeTemplates });
}

/** @deprecated القوالب القديمة للتوافق فقط — الإعدادات الآن في barcodeConfig */
export function deleteBarcodeTemplate(templateId: string) {
  const ps = getPrintSettings();
  ps.barcodeTemplates = ps.barcodeTemplates.filter((t) => t.id !== templateId);
  if (ps.activeBarcodeTemplate === templateId) {
    ps.activeBarcodeTemplate = "default";
  }
  savePrintSettings({ barcodeTemplates: ps.barcodeTemplates, activeBarcodeTemplate: ps.activeBarcodeTemplate });
}

// ===== Printer Helpers =====

export function getReceiptWidth(): "58mm" | "80mm" {
  const ps = getPrintSettings();
  const rp = ps.receiptPrinter;
  if (rp === "58mm" || rp === "80mm") return rp;
  return "80mm";
}

export async function getStoreName(): Promise<string> {
  try {
    const s = await api.getSettings();
    return s.store_name || "تبارك";
  } catch {
    return "تبارك";
  }
}

// ===== Printer Discovery =====

export async function listPrinters(): Promise<string[]> {
  try {
    return await api.listPrinters();
  } catch {
    return [];
  }
}

export async function testPrint(printerName: string, paperSize: string): Promise<void> {
  await api.testPrint(printerName, paperSize);
}

// ===== Core Print Functions =====

export async function printTurnNumber(number: number, storeName: string, createdAt: string) {
  const printer = resolvePrinter("customer_receipt");
  await api.printTurnNumber(number, storeName, createdAt, printer);
}

export async function printSaleReceipt(params: {
  storeName: string; phone: string; address: string; invoiceNo: string;
  date: string; customerName: string; paymentMethod: string; employeeName: string;
  items: { name: string; qty: string; price: string; total: string }[];
  total: number; discount: number; additional: number;
  netTotal: number; currency: string; footer: string; docType?: string;
  profileId?: string;
}, overridePrinter?: string) {
  const ps = getPrintSettings();
  const profileId = params.profileId || "sales_invoice";
  const profile = getProfile(profileId);
  const width = getReceiptWidth();
  const template = JSON.stringify({
    fontSize: ps.receiptFontSize || 10,
    primaryColor: ps.receiptPrimaryColor || "#000000",
    showEmployee: ps.receiptShowEmployee !== false,
    showPayment: ps.receiptShowPayment !== false,
    showDate: ps.receiptShowDate !== false,
    showCustomer: ps.receiptShowCustomer !== false,
    thankYouText: ps.receiptThankYouText || "شكراً لاختياركم!",
    headerAlign: ps.receiptHeaderAlign || "center",
  });
  const printerName = overridePrinter || resolvePrinter(profileId);
  const docType = params.docType || (profileId === "return_invoice" ? "RETURN" : profileId === "purchase_invoice" ? "PURCHASE" : "SALE INVOICE");

  for (let i = 0; i < (profile.copies || 1); i++) {
    await api.printSaleReceipt({
      ...params,
      itemsJson: JSON.stringify(params.items),
      printerWidth: width,
      printerName,
      templateJson: template,
      docType,
    });
  }
}

export async function printBarcodeLabel(params: {
  barcodeImageBase64: string; productName: string; barcodeValue: string;
  price: number; storeName: string; quantity: number;
  widthMm?: number; heightMm?: number;
  showName?: boolean; showPrice?: boolean; showBarcode?: boolean; showStore?: boolean;
  printerName?: string;
}) {
  const template = getActiveBarcodeTemplate();
  const printerName = params.printerName || resolvePrinter("barcode_label");
  const qty = Math.max(params.quantity, 1);

  await api.printBarcodeLabel({
    ...params,
    quantity: qty,
    widthMm: params.widthMm ?? template.widthMm,
    heightMm: params.heightMm ?? template.heightMm,
    showName: params.showName ?? template.showName,
    showPrice: params.showPrice ?? template.showPrice,
    showBarcode: params.showBarcode ?? template.showBarcode,
    showStore: params.showStore ?? template.showStoreName,
    printerName,
  });
}

// ===== Barcode generation =====

export async function generateBarcodeImage(value: string, type?: BarcodeType): Promise<string> {
  const template = getActiveBarcodeTemplate();
  const barcodeType: BarcodeType = type || template.barcodeType || "CODE128";

  const formatMap: Record<string, string> = {
    "CODE128": "CODE128",
    "EAN13": "EAN13",
    "EAN8": "EAN8",
    "UPC_A": "UPC_A",
    "QR_CODE": "QR_CODE",
  };

  const JsBarcode = (await import("jsbarcode")).default;
  const canvas = document.createElement("canvas");

  if (barcodeType === "QR_CODE") {
    const QRCode = (await import("qrcode")).default;
    await QRCode.toCanvas(canvas, value, {
      width: template.widthMm * 3,
      margin: 1,
    });
  } else {
    JsBarcode(canvas, value, {
      format: formatMap[barcodeType] || "CODE128",
      width: Math.max(1, Math.floor(template.widthMm / 15)),
      height: Math.min(template.heightMm * 2, 60),
      displayValue: false,
      margin: 0,
    });
  }

  return canvas.toDataURL("image/png");
}

export async function generateAndPrintBarcode(product: {
  id: number; name: string; barcode?: string | null; sell_price: number; quantity: number; sku?: string | null;
}, labelCount = 1) {
  const raw = (product.barcode || "").trim();
  const barcodeValue = raw || (product.id > 0 ? String(product.id) : "");
  if (!barcodeValue || barcodeValue === "0") {
    throw new Error(`المنتج "${product.name}" ليس لديه باركود — أضف باركود للمنتج أولاً`);
  }
  const storeName = await getStoreName();

  const svgData = await generateBarcodeImage(barcodeValue);

  await printBarcodeLabel({
    barcodeImageBase64: svgData,
    productName: product.name,
    barcodeValue,
    price: product.sell_price,
    storeName,
    quantity: Math.max(1, Math.floor(Number(labelCount) || 1)),
  });
}

// ===== Barcode Preview (for UI) =====

export async function generateBarcodePreview(value: string, type?: BarcodeType): Promise<string> {
  return generateBarcodeImage(value, type);
}
