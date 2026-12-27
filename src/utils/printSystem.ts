import { api } from "../api";

export type PaperSize = "A4" | "A5" | "80mm" | "58mm" | "custom";
export type Orientation = "portrait" | "landscape";
export type PrintMode = "direct" | "preview" | "dialog";
export type DocType =
  | "sales_invoice"
  | "purchase_invoice"
  | "sale_return"
  | "purchase_return"
  | "receipt_voucher"
  | "payment_voucher"
  | "customer_statement"
  | "supplier_statement"
  | "barcode_label"
  | "report"
  | "inventory_report";

export interface FontSettings {
  family: string;
  size: number;
  headerSize: number;
  titleSize: number;
  bodySize: number;
}

export interface ColorSettings {
  primary: string;
  secondary: string;
  headerBg: string;
  headerText: string;
  border: string;
  text: string;
  muted: string;
}

export interface PrintDocumentConfig {
  printer: string;
  paperSize: PaperSize;
  orientation: Orientation;
  margins: { top: number; right: number; bottom: number; left: number };
  copies: number;
  mode: PrintMode;
  showHeader: boolean;
  showFooter: boolean;
  showLogo: boolean;
  font: FontSettings;
  colors: ColorSettings;
  customWidthMm?: number;
  customHeightMm?: number;
  scale?: number;
}

export interface CompanyInfo {
  logo: string;
  nameAr: string;
  nameEn: string;
  taxNumber: string;
  crNumber: string;
  website: string;
  email: string;
  phone: string;
  address: string;
}

export interface HeaderConfig {
  showLogo: boolean;
  showTax: boolean;
  showCR: boolean;
  alignment: "left" | "center" | "right";
  borderStyle: "none" | "solid" | "double" | "dashed";
  borderColor: string;
}

export interface FooterConfig {
  text: string;
  showPageNumbers: boolean;
  signatureLine1: string;
  signatureLine2: string;
  thankYouText: string;
  showSignature: boolean;
}

export interface ThermalConfig {
  width: "58mm" | "80mm";
  fontSize: number;
  lineCharacter: string;
  cutPaper: boolean;
  openDrawer: boolean;
  printQR: boolean;
  dense: boolean;
  beep: boolean;
}

export type BarcodeType = "CODE128" | "EAN13" | "QR_CODE";

export interface BarcodeConfig {
  widthMm: number;
  heightMm: number;
  fontSize: number;
  showName: boolean;
  showPrice: boolean;
  showBarcode: boolean;
  showSku: boolean;
  showStoreName: boolean;
  barcodeType: BarcodeType;
  columnsPerRow: number;
  labelGap: number;
  pageMargin: number;
  fontFamily: string;
  border: boolean;
}

export interface QrConfig {
  enabled: boolean;
  size: number;
  errorCorrection: "L" | "M" | "Q" | "H";
  includeInvoiceData: boolean;
}

export interface ProfessionalPrintSettings {
  defaultPrinter: string;
  documents: Record<DocType, PrintDocumentConfig>;
  companyInfo: CompanyInfo;
  headerConfig: HeaderConfig;
  footerConfig: FooterConfig;
  thermalConfig: ThermalConfig;
  barcodeConfig: BarcodeConfig;
  qrConfig: QrConfig;
}

const STORAGE_KEY = "tabarak_pro_print_settings";

const DEFAULT_FONT: FontSettings = {
  family: "'Segoe UI', 'Cairo', Tahoma, Arial, sans-serif",
  size: 12,
  headerSize: 18,
  titleSize: 14,
  bodySize: 11,
};

const DEFAULT_COLORS: ColorSettings = {
  primary: "#1e3a5f",
  secondary: "#2563eb",
  headerBg: "#1e3a5f",
  headerText: "#ffffff",
  border: "#d1d5db",
  text: "#111827",
  muted: "#6b7280",
};

function makeDefaultDocConfig(
  overrides: Partial<PrintDocumentConfig> = {}
): PrintDocumentConfig {
  return {
    printer: "",
    paperSize: "A4",
    orientation: "portrait",
    margins: { top: 15, right: 15, bottom: 15, left: 15 },
    copies: 1,
    mode: "preview",
    showHeader: true,
    showFooter: true,
    showLogo: true,
    font: { ...DEFAULT_FONT },
    colors: { ...DEFAULT_COLORS },
    ...overrides,
  };
}

const DEFAULT_DOCUMENTS: Record<DocType, PrintDocumentConfig> = {
  sales_invoice: makeDefaultDocConfig({
    paperSize: "80mm",
    mode: "direct",
    showHeader: true,
    showFooter: true,
  }),
  purchase_invoice: makeDefaultDocConfig({
    paperSize: "80mm",
    mode: "direct",
    showHeader: true,
    showFooter: true,
  }),
  sale_return: makeDefaultDocConfig({
    paperSize: "80mm",
    mode: "direct",
    showHeader: true,
    showFooter: true,
  }),
  purchase_return: makeDefaultDocConfig({
    paperSize: "80mm",
    mode: "direct",
    showHeader: true,
    showFooter: true,
  }),
  receipt_voucher: makeDefaultDocConfig({
    paperSize: "80mm",
    mode: "direct",
    showHeader: true,
    showFooter: true,
  }),
  payment_voucher: makeDefaultDocConfig({
    paperSize: "80mm",
    mode: "direct",
    showHeader: true,
    showFooter: true,
  }),
  customer_statement: makeDefaultDocConfig({
    paperSize: "A4",
    mode: "preview",
    showHeader: true,
    showFooter: true,
  }),
  supplier_statement: makeDefaultDocConfig({
    paperSize: "A4",
    mode: "preview",
    showHeader: true,
    showFooter: true,
  }),
  barcode_label: makeDefaultDocConfig({
    paperSize: "custom",
    mode: "direct",
    showHeader: false,
    showFooter: false,
    showLogo: false,
    customWidthMm: 50,
    customHeightMm: 30,
    margins: { top: 2, right: 2, bottom: 2, left: 2 },
  }),
  report: makeDefaultDocConfig({
    paperSize: "A4",
    mode: "preview",
    showHeader: true,
    showFooter: true,
  }),
  inventory_report: makeDefaultDocConfig({
    paperSize: "A4",
    mode: "preview",
    showHeader: true,
    showFooter: true,
  }),
};

const DEFAULT_SETTINGS: ProfessionalPrintSettings = {
  defaultPrinter: "",
  documents: DEFAULT_DOCUMENTS,
  companyInfo: {
    logo: "",
    nameAr: "مؤسسة تبارك",
    nameEn: "Tabarak Establishment",
    taxNumber: "",
    crNumber: "",
    website: "",
    email: "",
    phone: "",
    address: "",
  },
  headerConfig: {
    showLogo: true,
    showTax: true,
    showCR: true,
    alignment: "center",
    borderStyle: "solid",
    borderColor: "#1e3a5f",
  },
  footerConfig: {
    text: "",
    showPageNumbers: true,
    signatureLine1: "المستلم",
    signatureLine2: "المخزن / المحاسب",
    thankYouText: "شكراً لاختياركم تبارك",
    showSignature: true,
  },
  thermalConfig: {
    width: "80mm",
    fontSize: 10,
    lineCharacter: "─",
    cutPaper: true,
    openDrawer: false,
    printQR: true,
    dense: true,
    beep: false,
  },
  barcodeConfig: {
    widthMm: 38,
    heightMm: 25,
    fontSize: 9,
    showName: true,
    showPrice: true,
    showBarcode: true,
    showSku: false,
    showStoreName: true,
    barcodeType: "CODE128",
    columnsPerRow: 3,
    labelGap: 2,
    pageMargin: 5,
    fontFamily: "'Segoe UI', 'Cairo', Tahoma, sans-serif",
    border: false,
  },
  qrConfig: {
    enabled: true,
    size: 80,
    errorCorrection: "M",
    includeInvoiceData: true,
  },
};

// ===== أحجام الورق وقاعدة الـ @page =====
// ملاحظة مهمة: Chromium (Edge) يتجاهل `size: 80mm auto` و `size: 210mm auto`
// تماماً ويطبع على مقاس Letter (8.5×11)، لذلك نصدر دائماً طولين صريحين بالمليمتر.

export interface PaperSpec {
  widthMm: number;
  heightMm: number | null; // null = ورق حراري (الطول حسب المحتوى)
  thermal: boolean;
}

export const MM_PER_PX = 25.4 / 96;
export const FALLBACK_THERMAL_HEIGHT_MM = 400;

export function getPaperSpec(paperSize: string): PaperSpec | null {
  switch (paperSize) {
    case "58mm":
      return { widthMm: 58, heightMm: null, thermal: true };
    case "80mm":
      return { widthMm: 80, heightMm: null, thermal: true };
    case "A5":
      return { widthMm: 148, heightMm: 210, thermal: false };
    case "A4":
      return { widthMm: 210, heightMm: 297, thermal: false };
    default:
      return null;
  }
}

export function buildPageCss(
  paperSize: string,
  opts?: {
    heightMm?: number;
    widthMm?: number;
    orientation?: Orientation;
    margins?: { top: number; right: number; bottom: number; left: number };
  }
): string {
  const spec = getPaperSpec(paperSize);
  let width: number;
  let height: number;
  let thermal: boolean;
  if (spec) {
    width = spec.widthMm;
    height = Math.round(spec.heightMm ?? opts?.heightMm ?? FALLBACK_THERMAL_HEIGHT_MM);
    thermal = spec.thermal;
  } else if (paperSize === "custom" && opts?.widthMm) {
    width = Math.round(opts.widthMm);
    height = Math.round(opts.heightMm ?? FALLBACK_THERMAL_HEIGHT_MM);
    thermal = false;
  } else {
    return "";
  }
  if (opts?.orientation === "landscape") {
    const w = width;
    width = height;
    height = w;
  }
  const margins = opts?.margins
    ? `${opts.margins.top}mm ${opts.margins.right}mm ${opts.margins.bottom}mm ${opts.margins.left}mm`
    : thermal
      ? "2mm"
      : "8mm";
  return `@page { size: ${width}mm ${height}mm; margin: ${margins}; }`;
}

export function injectStyle(html: string, css: string): string {
  const tag = `<style id="tabarak-page-css">${css}</style>`;
  const idx = html.lastIndexOf("</head>");
  if (idx !== -1) {
    return html.slice(0, idx) + tag + html.slice(idx);
  }
  return html + tag;
}

function deepMerge<T>(base: T, extra: Partial<T> | undefined | null): T {
  if (!extra) return base;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  for (const k of Object.keys(extra)) {
    const bv = (base as any)[k];
    const ev = (extra as any)[k];
    if (
      ev &&
      typeof ev === "object" &&
      !Array.isArray(ev) &&
      bv &&
      typeof bv === "object" &&
      !Array.isArray(bv)
    ) {
      out[k] = deepMerge(bv, ev);
    } else if (ev !== undefined) {
      out[k] = ev;
    }
  }
  return out as T;
}

// ===== ترحيل إعدادات الباركود القديمة =====
// المخزن القديم (tabarak_print_settings) كان يحمل إعدادات الباركود في حقول barcode*.
// ننقلها مرة واحدة إلى barcodeConfig في المخزن الموحد حتى لا تضيع إعدادات المستخدم.

const LEGACY_STORAGE_KEY = "tabarak_print_settings";

function migrateLegacyBarcodeConfig(): void {
  try {
    const rawPro = localStorage.getItem(STORAGE_KEY);
    const pro = rawPro ? JSON.parse(rawPro) : null;
    if (pro && pro.barcodeConfig) return; // مُرحَّل بالفعل

    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!rawLegacy) return;
    const legacy = JSON.parse(rawLegacy);
    if (!legacy || typeof legacy !== "object") return;

    const toNum = (v: unknown, fallback: number) =>
      typeof v === "number" && Number.isFinite(v) ? v : fallback;

    const migrated: Partial<BarcodeConfig> = {};
    if (typeof legacy.barcodeWidth === "number") migrated.widthMm = toNum(legacy.barcodeWidth, 38);
    if (typeof legacy.barcodeHeight === "number") migrated.heightMm = toNum(legacy.barcodeHeight, 25);
    if (typeof legacy.barcodeFontSize === "number") migrated.fontSize = toNum(legacy.barcodeFontSize, 9);
    if (typeof legacy.barcodeShowName === "boolean") migrated.showName = legacy.barcodeShowName;
    if (typeof legacy.barcodeShowPrice === "boolean") migrated.showPrice = legacy.barcodeShowPrice;
    if (typeof legacy.barcodeShowBarcode === "boolean") migrated.showBarcode = legacy.barcodeShowBarcode;
    if (typeof legacy.barcodeShowStoreName === "boolean") migrated.showStoreName = legacy.barcodeShowStoreName;
    if (typeof legacy.barcodeType === "string") {
      const allowed: BarcodeType[] = ["CODE128", "EAN13", "QR_CODE"];
      migrated.barcodeType = (allowed.includes(legacy.barcodeType as BarcodeType)
        ? legacy.barcodeType
        : "CODE128") as BarcodeType;
    }

    const next = {
      ...(pro || {}),
      barcodeConfig: {
        ...DEFAULT_SETTINGS.barcodeConfig,
        ...(pro?.barcodeConfig || {}),
        ...migrated,
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // تجاهل — الافتراضيات كافية
  }
}

export function getProfessionalPrintSettings(): ProfessionalPrintSettings {
  migrateLegacyBarcodeConfig();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...deepMerge(DEFAULT_SETTINGS, parsed),
        documents: (Object.keys(DEFAULT_DOCUMENTS) as DocType[]).reduce(
          (acc, key) => {
            acc[key] = deepMerge(DEFAULT_DOCUMENTS[key], parsed?.documents?.[key]);
            return acc;
          },
          {} as Record<DocType, PrintDocumentConfig>
        ),
      };
    }
  } catch {
    // ignore
  }
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

export function saveProfessionalPrintSettings(
  settings: Partial<ProfessionalPrintSettings>
): ProfessionalPrintSettings {
  const current = getProfessionalPrintSettings();
  const next = deepMerge(current, settings);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function getDocumentConfig(docType: DocType): PrintDocumentConfig {
  const s = getProfessionalPrintSettings();
  return s.documents[docType] || DEFAULT_DOCUMENTS[docType];
}

export function saveDocumentConfig(
  docType: DocType,
  config: Partial<PrintDocumentConfig>
): PrintDocumentConfig {
  const current = getDocumentConfig(docType);
  const next = deepMerge(current, config);
  const all = getProfessionalPrintSettings();
  all.documents[docType] = next;
  saveProfessionalPrintSettings({ documents: all.documents });
  return next;
}

export async function listAvailablePrinters(): Promise<string[]> {
  try {
    if (api && typeof api.listPrinters === "function") {
      return await api.listPrinters();
    }
  } catch {
    // ignore
  }
  return [];
}

export async function testPagePrint(
  printerName: string,
  paperSize: string
): Promise<void> {
  try {
    if (api && typeof api.testPrint === "function") {
      await api.testPrint(printerName, paperSize);
      return;
    }
  } catch {
    // fallthrough
  }
  const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8">
    <title>Test Page</title>
    <style>
      body { font-family: 'Cairo', Tahoma, sans-serif; direction: rtl; padding: 40px; text-align: center; }
      h1 { color: #1e3a5f; }
      .box { border: 2px dashed #2563eb; padding: 30px; margin: 20px auto; max-width: 500px; border-radius: 8px; }
      .info { color: #374151; margin: 10px 0; font-size: 14px; }
      .footer { margin-top: 40px; color: #6b7280; font-size: 12px; }
    </style></head><body>
    <div class="box">
      <h1>✅ صفحة اختبار الطباعة</h1>
      <p class="info">الطابعة: <strong>${printerName || "الافتراضية"}</strong></p>
      <p class="info">حجم الورق: <strong>${paperSize}</strong></p>
      <p class="info">نظام الطباعة المحترف - تبارك</p>
      <p class="info">Professional Print System - Tabarak</p>
      <hr style="margin: 20px 0; border-color: #e5e7eb;">
      <p class="info">ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789</p>
      <p class="info">أ ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي</p>
    </div>
    <p class="footer">تم الطباعة في: ${new Date().toLocaleString("ar-EG")}</p>
    </body></html>`;
  await printHtmlViaDialog(html, "Test Page");
}

/**
 * منطق واحد لاختيار الطابعة لكل مسارات الطباعة (مصدر الحقيقة).
 * الأولوية: طابعة المستند (documents[docId].printer)
 *           ← الطابعة الافتراضية العامة (defaultPrinter)
 *           ← المرآة القديمة (receipt.profiles[docId].printer ثم barcode/report/invoice/default).
 * يقبل أي معرّف مستند بما فيه الملففات القديمة غير المعرفة في DocType
 * مثل customer_receipt / payment_receipt.
 */
export function resolvePrinter(docId: string, override?: string): string {
  if (override) return override;
  const pro = getProfessionalPrintSettings();
  const docs = pro.documents as unknown as Record<
    string,
    PrintDocumentConfig | undefined
  >;
  const docPrinter = docs[docId]?.printer || "";
  if (docPrinter) return docPrinter;
  if (pro.defaultPrinter) return pro.defaultPrinter;
  return readLegacyPrinter(docId);
}

function readLegacyPrinter(docId: string): string {
  try {
    const pro = getProfessionalPrintSettings() as ProfessionalPrintSettings & {
      receipt?: Record<string, unknown>;
    };
    let legacy: Record<string, unknown> =
      pro.receipt && typeof pro.receipt === "object" ? { ...pro.receipt } : {};
    if (!Object.keys(legacy).length) {
      const raw = localStorage.getItem("tabarak_print_settings");
      legacy = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    }
    const str = (v: unknown) => (typeof v === "string" && v ? v : "");
    const profiles = (legacy.profiles || {}) as Record<
      string,
      { printer?: string } | undefined
    >;
    const profilePrinter = str(profiles[docId]?.printer);
    if (profilePrinter) return profilePrinter;
    if (docId === "barcode_label") return str(legacy.barcodePrinter);
    if (docId === "report" || docId === "inventory_report")
      return str(legacy.reportPrinter);
    return str(legacy.invoicePrinter) || str(legacy.defaultPrinter);
  } catch {
    return "";
  }
}

export async function printDocument(
  docType: DocType,
  htmlContent: string,
  customConfig?: Partial<PrintDocumentConfig>
): Promise<void> {
  const baseConfig = getDocumentConfig(docType);
  const mergedConfig = deepMerge(baseConfig, customConfig);
  const mode = mergedConfig.mode;
  const copies = Math.max(1, mergedConfig.copies || 1);
  const printerName = mergedConfig.printer || resolvePrinter(docType);

  if (mode === "direct") {
    await printHtmlDirect(htmlContent, {
      printerName,
      paperSize: mergedConfig.paperSize,
      orientation: mergedConfig.orientation,
      copies,
      margins: mergedConfig.margins,
      customWidthMm: mergedConfig.customWidthMm,
      customHeightMm: mergedConfig.customHeightMm,
      scale: mergedConfig.scale,
    });
    return;
  }

  if (mode === "preview") {
    // نافذة واحدة + طبعات متتالية (يمنع سباق توقيت النوافذ المتعددة)
    await openHtmlPreviewWindow(htmlContent, docType, copies);
    return;
  }

  // نمط الحوار: نافذة iframe تباعًا مع انتظار الصور داخل كل نسخة
  await printHtmlViaDialog(htmlContent, docType, copies);
}

/**
 * الطباعة الموحدة لصفحات التطبيق (التقارير/الصيانة/الحضور/الكشوف).
 * تحل محل إطار الطباعة المنسوخ داخل كل صفحة، وتمر على إعدادات الطباعة
 * المركزية: الطابعة، عدد النسخ، نمط الطباعة (مباشر/معاينة) ومقاس الورق.
 * ترمي خطأ عربياً واضحاً إذا تعذّرت الطباعة (مثل طابعة افتراضية).
 */
export async function printAppHtml(
  html: string,
  opts: { widthMm?: number; heightMm?: number; docType?: DocType } = {}
): Promise<void> {
  const widthMm = Math.round(opts.widthMm ?? 210);
  const heightMm = Math.round(opts.heightMm ?? 297);
  const isA4 = widthMm === 210 && heightMm === 297;
  const docType = opts.docType ?? "report";
  const paperSize = isA4 ? "A4" : "custom";
  const margins = { top: 10, right: 10, bottom: 10, left: 10 };
  // في النمط المباشر يقوم printHtmlDirect بحقن @page بنفسه
  let output = html;
  if (getDocumentConfig(docType).mode !== "direct") {
    const css = buildPageCss(paperSize, { widthMm, heightMm, margins });
    output = css ? injectStyle(html, css) : html;
  }
  await printDocument(docType, output, {
    paperSize,
    customWidthMm: widthMm,
    customHeightMm: heightMm,
    margins,
  });
}

interface DirectPrintOptions {
  printerName: string;
  paperSize: PaperSize;
  orientation: Orientation;
  copies: number;
  margins: { top: number; right: number; bottom: number; left: number };
  customWidthMm?: number;
  customHeightMm?: number;
  scale?: number;
}

async function printHtmlDirect(
  html: string,
  opts: DirectPrintOptions
): Promise<void> {
  // الطباعة المباشرة تمر عبر أوامر Rust (Edge headless + Start-Process PrintTo)
  // بدلاً من فتح المتصفح، مع تمرير الطابعة وعدد النسخ ومقاس الورق فعلياً.
  const css = buildPageCss(opts.paperSize, {
    orientation: opts.orientation,
    margins: opts.margins,
    widthMm: opts.customWidthMm,
    heightMm: opts.customHeightMm,
  });
  const finalHtml = css ? injectStyle(html, css) : html;
  try {
    await api.printHtmlDirect(finalHtml, opts.printerName || "", Math.max(1, opts.copies || 1));
  } catch (e) {
    throw new Error(
      `تعذّرت الطباعة المباشرة${opts.printerName ? ` على "${opts.printerName}"` : ""}: ${e}`
    );
  }
}

/** انتظار تحميل الصور فعليًا (load + decode) قبل الطباعة — بدل مؤقتات ثابتة. */
async function waitForImages(doc: Document, maxMs = 2500): Promise<void> {
  try {
    const images = Array.from(doc.images || []);
    if (images.length === 0) return;
    const waitOne = (img: HTMLImageElement): Promise<void> => {
      const decode = () =>
        typeof img.decode === "function"
          ? img.decode().catch(() => undefined)
          : Promise.resolve();
      if (img.complete) return decode();
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => void decode().then(resolve), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    };
    await Promise.race([
      Promise.all(images.map(waitOne)),
      new Promise<void>((resolve) => setTimeout(resolve, maxMs)),
    ]);
  } catch {
    // تجاهل — الطباعة تكمل حتى لو تعذر تحميل صورة
  }
}

/**
 * فتح نافذة معاينة واحدة ثم إرسال الطباعة (نسخة أو أكثر) تباعًا
 * (بدون سكربت داخل المستند حتى لا يحجبه سياسة أمان المحتوى CSP).
 * تنتظر تحميل المستند والصور قبل الطباعة، وترمي خطأ واضحًا إذا فشلت.
 */
async function openHtmlPreviewWindow(
  html: string,
  title: string,
  copies = 1
): Promise<void> {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  let w: Window | null = null;
  try {
    w = window.open(
      url,
      `print-preview-${title}-${Date.now()}`,
      "width=900,height=720,resizable=yes,scrollbars=yes"
    );
  } catch {
    w = null;
  }
  if (!w) {
    URL.revokeObjectURL(url);
    // نافذة محظورة → ارجع لطريقة iframe القابلة للاستمرار
    await printHtmlViaDialog(html, title, copies);
    return;
  }
  try {
    // انتظار اكتمال تحميل المستند (بحد أقصى 3 ثوانٍ)
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      try {
        if (w.document.readyState === "complete") done();
        else w.addEventListener("load", done, { once: true });
      } catch {
        done();
      }
      setTimeout(done, 3000);
    });
    await waitForImages(w.document, 2500);
    // طبعات متتالية من نفس النافذة (يمنع سباق فتح نوافذ متعددة)
    const n = Math.max(1, copies);
    for (let i = 0; i < n; i++) {
      try {
        w.focus();
        w.print();
      } catch (e) {
        throw new Error(`تعذّرت الطباعة من نافذة المعاينة: ${e}`);
      }
      if (i < n - 1) await new Promise((r) => setTimeout(r, 800));
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    try {
      w.close();
    } catch {
      // ignore
    }
    URL.revokeObjectURL(url);
    throw e;
  }
}

function printHtmlViaDialog(html: string, title: string, copies = 1): Promise<void> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.top = "-10000px";
    iframe.style.left = "-10000px";
    iframe.style.width = "1px";
    iframe.style.height = "1px";
    iframe.style.border = "0";
    iframe.title = title;
    document.body.appendChild(iframe);

    const cleanup = () => {
      setTimeout(() => {
        try {
          document.body.removeChild(iframe);
        } catch {
          // ignore
        }
      }, 500);
    };

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      cleanup();
      reject(new Error(`تعذّر الوصول لمستند الطباعة المؤقت (${title})`));
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    const tryPrint = async () => {
      try {
        if (!iframe.contentWindow) {
          throw new Error("نافذة الطباعة غير متاحة");
        }
        const n = Math.max(1, copies);
        for (let i = 0; i < n; i++) {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
          if (i < n - 1) await new Promise((r) => setTimeout(r, 800));
        }
        cleanup();
        resolve();
      } catch (e) {
        cleanup();
        reject(new Error(`فشلت الطباعة (${title}): ${e}`));
      }
    };

    void waitForImages(doc, 2500).then(tryPrint);
  });
}

export interface ThermalReceiptData {
  storeName?: string;
  phone?: string;
  address?: string;
  taxNumber?: string;
  crNumber?: string;
  invoiceNo: string;
  date: string;
  customerName?: string;
  paymentMethod?: string;
  employeeName?: string;
  docTitle?: string;
  items: { name: string; qty: number | string; price: number | string; total: number | string }[];
  subtotal: number;
  discount?: number;
  tax?: number;
  additional?: number;
  total: number;
  paid?: number;
  remaining?: number;
  currency: string;
  footerText?: string;
  thankYouText?: string;
  qrData?: string;
  notes?: string;
}

/** توليد QR محلياً (بدون إنترنت) — يعيد data URL جاهزة للدمج في HTML */
async function localQrDataUrl(text: string, sizePx: number, ecc?: string): Promise<string> {
  try {
    const QRCode = (await import("qrcode")).default;
    return await QRCode.toDataURL(text, {
      width: Math.max(64, Math.round(sizePx)),
      margin: 1,
      errorCorrectionLevel: (ecc as "L" | "M" | "Q" | "H") || "M",
      color: { dark: "#000000", light: "#ffffff" },
    });
  } catch {
    return "";
  }
}

export async function generateThermalReceiptHTML(
  data: ThermalReceiptData,
  width: "58mm" | "80mm"
): Promise<string> {
  const settings = getProfessionalPrintSettings();
  const thermal = settings.thermalConfig;
  const company = settings.companyInfo;
  const fontSize = thermal.fontSize;
  const charsPerLine = width === "80mm" ? 48 : 32;

  const storeName = data.storeName || company.nameAr || "تبارك";
  const phone = data.phone || company.phone || "";
  const address = data.address || company.address || "";
  const taxNumber = data.taxNumber || company.taxNumber || "";
  const crNumber = data.crNumber || company.crNumber || "";
  const thankYou = data.thankYouText || settings.footerConfig.thankYouText || "شكراً لزيارتكم";

  const renderRow = (left: string, right: string) => {
    const l = String(left || "");
    const r = String(right || "");
    const maxL = charsPerLine - countPrintableWidth(r) - 2;
    const lp = truncateByWidth(l, Math.max(1, maxL));
    const pad = Math.max(1, charsPerLine - countPrintableWidth(lp) - countPrintableWidth(r));
    return `<div>${escapeHtml(lp)}${" ".repeat(pad)}${escapeHtml(r)}</div>`;
  };

  const rows = data.items.map((it) => {
    const name = String(it.name || "");
    const qty = String(it.qty);
    const price = String(it.price);
    const total = String(it.total);
    const rightSide = `${qty} × ${price} = ${total}`;
    const nameWidth = charsPerLine - countPrintableWidth(rightSide) - 2;
    const nameTrunc = truncateByWidth(name, Math.max(4, nameWidth));
    const pad = Math.max(1, charsPerLine - countPrintableWidth(nameTrunc) - countPrintableWidth(rightSide));
    return `<div>${escapeHtml(nameTrunc)}${" ".repeat(pad)}${escapeHtml(rightSide)}</div>`;
  });

  const qrBlock =
    thermal.printQR && data.qrData
      ? `<div style="text-align:center;margin:10px 0;"><img alt="QR" src="${await localQrDataUrl(
          data.qrData,
          120
        )}" style="width:120px;height:120px;image-rendering:pixelated;" /></div>`
      : "";

  const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8">
    <title>${escapeHtml(data.docTitle || "فاتورة")}</title>
    <style>
      @page { size: ${width}; margin: 2mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; direction: rtl; }
      body {
        font-family: 'Courier New', 'Consolas', monospace;
        font-size: ${fontSize}px;
        line-height: 1.4;
        color: #000;
        background: #fff;
        width: ${width === "80mm" ? "80mm" : "58mm"};
        padding: 2mm;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .center { text-align: center; }
      .right { text-align: right; }
      .bold { font-weight: bold; }
      .bigger { font-size: ${fontSize + 3}px; font-weight: bold; }
      .line { border-top: 1px dashed #000; margin: 4px 0; }
      .sep { white-space: pre; font-family: 'Courier New', monospace; letter-spacing: 0; }
      .total-row { font-weight: bold; font-size: ${fontSize + 1}px; }
      @media print {
        body { margin: 0; padding: 2mm; }
        @page { margin: 0; size: ${width}; }
      }
    </style></head><body>
    ${company.logo ? `<div class="center" style="margin-bottom:6px;"><img src="${escapeAttr(company.logo)}" style="max-height:24mm;max-width:80%;" alt="logo"/></div>` : ""}
    <div class="center bigger bold">${escapeHtml(storeName)}</div>
    ${phone ? `<div class="center">${escapeHtml(phone)}</div>` : ""}
    ${address ? `<div class="center">${escapeHtml(address)}</div>` : ""}
    ${taxNumber ? `<div class="center">الرقم الضريبي: ${escapeHtml(taxNumber)}</div>` : ""}
    ${crNumber ? `<div class="center">السجل التجاري: ${escapeHtml(crNumber)}</div>` : ""}
    <div class="line"></div>
    ${data.docTitle ? `<div class="center bigger bold">${escapeHtml(data.docTitle)}</div>` : ""}
    <div class="sep">${renderRow("رقم الفاتورة:", data.invoiceNo)}</div>
    <div class="sep">${renderRow("التاريخ:", data.date)}</div>
    ${data.customerName ? `<div class="sep">${renderRow("العميل:", data.customerName)}</div>` : ""}
    ${data.paymentMethod ? `<div class="sep">${renderRow("طريقة الدفع:", data.paymentMethod)}</div>` : ""}
    ${data.employeeName ? `<div class="sep">${renderRow("الموظف:", data.employeeName)}</div>` : ""}
    <div class="line"></div>
    <div class="bold">
      <div class="sep">${renderRow("الصنف", "الكمية × السعر = الإجمالي")}</div>
    </div>
    <div class="line"></div>
    <div class="sep">
      ${rows.join("")}
    </div>
    <div class="line"></div>
    <div class="sep">${renderRow("المجموع الفرعي:", formatCurrency(data.subtotal, data.currency))}</div>
    ${(data.discount ?? 0) > 0 ? `<div class="sep">${renderRow("الخصم:", formatCurrency(-(data.discount || 0), data.currency))}</div>` : ""}
    ${(data.tax ?? 0) > 0 ? `<div class="sep">${renderRow("الضريبة:", formatCurrency(data.tax || 0, data.currency))}</div>` : ""}
    ${(data.additional ?? 0) > 0 ? `<div class="sep">${renderRow("إضافي:", formatCurrency(data.additional || 0, data.currency))}</div>` : ""}
    <div class="line"></div>
    <div class="sep total-row bigger">${renderRow("الإجمالي:", formatCurrency(data.total, data.currency))}</div>
    <div class="line"></div>
    ${data.paid !== undefined ? `<div class="sep">${renderRow("المدفوع:", formatCurrency(data.paid, data.currency))}</div>` : ""}
    ${data.remaining !== undefined ? `<div class="sep total-row">${renderRow("المتبقي:", formatCurrency(data.remaining, data.currency))}</div>` : ""}
    ${qrBlock}
    ${data.notes ? `<div class="line"></div><div><span class="bold">ملاحظات:</span> ${escapeHtml(data.notes)}</div>` : ""}
    ${data.footerText ? `<div class="line"></div><div class="center">${escapeHtml(data.footerText)}</div>` : ""}
    <div class="line"></div>
    <div class="center">${escapeHtml(thankYou)}</div>
    ${thermal.cutPaper ? `<div style="page-break-after:always;"></div>` : ""}
    </body></html>`;
  return html;
}

// ===== القالب الموحد للفواتير الحرارية/المصممة (المصدر الوحيد) =====
// استُخرج من قالب نقطة البيع (أكمل القوالب) ليستخدمه كل المسارات:
// POS + سجل المبيعات + المعاملات الإلكترونية + زر الطباعة الاحترافي.
// ملاحظة: بدون خطوط Google عن بُعد — يعتمد على خطوط النظام المحلية.

export interface StyledReceiptItem {
  name: string;
  quantity: number | string;
  price: number | string;
  total: number | string;
}

export interface StyledReceiptData {
  paper?: string; // "58mm" | "80mm" | "A5" | "A4"
  theme?: "sale" | "return";
  storeName?: string;
  phone?: string;
  address?: string;
  currency?: string;
  docTitle?: string;
  invoiceNo: string | number;
  date: string;
  customerName?: string | null;
  paymentMethod?: string | null;
  employeeName?: string | null;
  items: StyledReceiptItem[];
  total: number;
  discount?: number;
  additional?: number;
  netTotal: number;
  footerText?: string | null;
  thankYouText?: string;
  logo?: string;
  qrData?: string;
}

export interface ReceiptDisplay {
  fontSize: number;
  align: string;
  showDate: boolean;
  showCustomer: boolean;
  showPayment: boolean;
  showEmployee: boolean;
  thankYouText: string;
}

/** إعدادات عرض الإيصال (مخزن الإيصال داخل tabarak_pro_print_settings.receipt) */
export function getReceiptDisplay(): ReceiptDisplay {
  const pro = getProfessionalPrintSettings() as ProfessionalPrintSettings & {
    receipt?: Record<string, unknown>;
  };
  const r = pro.receipt || {};
  const num = (v: unknown, d: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : d;
  return {
    fontSize: num(r.receiptFontSize, pro.thermalConfig?.fontSize || 10),
    align: typeof r.receiptHeaderAlign === "string" ? r.receiptHeaderAlign : "center",
    showDate: r.receiptShowDate !== false,
    showCustomer: r.receiptShowCustomer !== false,
    showPayment: r.receiptShowPayment !== false,
    showEmployee: r.receiptShowEmployee !== false,
    thankYouText:
      typeof r.receiptThankYouText === "string" && r.receiptThankYouText
        ? r.receiptThankYouText
        : pro.footerConfig?.thankYouText || "شكراً لاختياركم!",
  };
}

function paymentLabel(method?: string | null): string {
  switch (method) {
    case "cash":
      return "💵 نقدي";
    case "card":
      return "💳 شبكة";
    case "card_visa":
      return "💳 فيزا";
    case "card_wallet":
      return "📱 محفظة";
    default:
      return method || "";
  }
}

export async function generateStyledReceiptHTML(data: StyledReceiptData): Promise<string> {
  const pro = getProfessionalPrintSettings();
  const disp = getReceiptDisplay();
  const docCfg = pro.documents?.sales_invoice;
  const paper = data.paper || docCfg?.paperSize || "80mm";
  const isThermal = paper === "58mm" || paper === "80mm";
  const isA5 = paper === "A5";
  const bodyWidth = paper === "58mm" ? "58mm" : paper === "80mm" ? "80mm" : isA5 ? "148mm" : "210mm";
  const pageHeight = isThermal ? "400mm" : isA5 ? "210mm" : "297mm";

  const baseFont = disp.fontSize || (isThermal ? 10 : 12);
  const align = disp.align || "center";
  const isReturn = data.theme === "return";
  const accent = isReturn ? "#b91c1c" : (docCfg?.colors?.primary || "#0f3460");
  const accentSoft = isReturn ? "#fef2f2" : "#f8fafc";
  const textColor = docCfg?.colors?.text || "#111827";
  const muted = docCfg?.colors?.muted || "#6b7280";
  const border = docCfg?.colors?.border || "#dbe3ee";
  const currency = data.currency || "ج.م";

  const items = (data.items || [])
    .filter((it) => !(Number(it.price) === 0 && !it.name))
    .map((it, idx) => {
      const name = String(it.name || "").substring(0, isThermal ? 20 : 40);
      const qty = Number((it as any).quantity ?? (it as any).qty ?? 0) || 0;
      const price = Number(it.price) || 0;
      const total = Number(it.total ?? qty * price) || 0;
      return `<tr>
        <td class="col-idx">${idx + 1}</td>
        <td class="col-name">${escapeHtml(name)}</td>
        <td class="col-qty">${qty % 1 === 0 ? qty : qty.toFixed(2)}</td>
        <td class="col-price">${price.toFixed(2)}</td>
        <td class="col-total">${total.toFixed(2)}</td>
      </tr>`;
    })
    .join("");

  const pad = isThermal ? "3mm" : isA5 ? "8mm" : "10mm";
  const logo = data.logo !== undefined ? data.logo : pro.companyInfo?.logo || "";
  const storeName = data.storeName || pro.companyInfo?.nameAr || "متجري";
  const phone = data.phone ?? pro.companyInfo?.phone ?? "";
  const address = data.address ?? pro.companyInfo?.address ?? "";
  const thankYou = data.thankYouText || disp.thankYouText || "شكراً لتعاملكم معنا";
  const payMethod = paymentLabel(data.paymentMethod);
  const docTitle = data.docTitle || (isReturn ? "مرتجع مبيعات" : "فاتورة بيع");
  const subTotal = Number(data.total || 0);
  const discount = Number(data.discount || 0);
  const additional = Number(data.additional || 0);
  const net = Number(data.netTotal || 0);


  let qrImg = "";
  let qrPx = Math.max(64, Math.min(240, Number(pro.qrConfig?.size) || 110));
  try {
    const qrEnabled = !!(pro.qrConfig?.enabled || pro.thermalConfig?.printQR);
    const qrPayload = data.qrData || (qrEnabled
      ? [storeName, `INV:${data.invoiceNo ?? ""}`, `DATE:${data.date ?? ""}`, `TOTAL:${net.toFixed(2)} ${currency}`].filter(Boolean).join(" | ")
      : "");
    if (qrEnabled && qrPayload) {
      qrImg = await localQrDataUrl(qrPayload, qrPx, pro.qrConfig?.errorCorrection || "M");
    }
  } catch { qrImg = ""; }
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  @page { size: ${bodyWidth} ${pageHeight}; margin: ${isThermal ? "2mm" : "8mm"}; }
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    font-family: 'Cairo','Segoe UI',Tahoma,Arial,sans-serif;
    font-size: ${baseFont}px;
    width: ${bodyWidth};
    margin: 0 auto;
    padding: ${pad};
    direction: rtl;
    color: ${textColor};
    background: #fff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    line-height: 1.45;
  }
  .invoice { border:${isThermal ? "none" : `1px solid ${border}`}; border-radius:${isThermal ? "0" : "14px"}; overflow:hidden; background:#fff; }
  .head { padding:${isThermal ? "2mm 1mm 2.5mm" : "14px 16px 12px"}; border-bottom:${isThermal ? `1px dashed ${border}` : `2px solid ${accent}`}; background:${isThermal ? "#fff" : `linear-gradient(180deg, ${accentSoft}, #fff)`}; }
  .brand { display:flex; align-items:center; gap:${isThermal ? "2mm" : "12px"}; justify-content:${align === "center" ? "center" : "flex-start"}; flex-direction:${isThermal ? "column" : (align === "center" ? "column" : "row")}; text-align:${align}; }
  .logo { width:${isThermal ? "22mm" : "64px"}; height:${isThermal ? "22mm" : "64px"}; object-fit:contain; border-radius:10px; border:${isThermal ? "none" : `1px solid ${border}`}; background:#fff; padding:${isThermal ? "0" : "4px"}; }
  .store-name { font-size:${isThermal ? baseFont + 5 : baseFont + 10}px; font-weight:800; color:${accent}; line-height:1.2; }
  .store-sub { margin-top:4px; font-size:${isThermal ? baseFont - 2 : baseFont - 1}px; color:${muted}; display:flex; gap:8px; flex-wrap:wrap; justify-content:${align === "center" ? "center" : "flex-start"}; }
  .doc-row { margin-top:${isThermal ? "2mm" : "10px"}; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
  .doc-badge { display:inline-flex; align-items:center; gap:6px; background:${accent}; color:#fff; padding:${isThermal ? "1.2mm 3mm" : "7px 14px"}; border-radius:999px; font-size:${isThermal ? baseFont + 1 : baseFont + 3}px; font-weight:800; }
  .doc-no { font-size:${isThermal ? baseFont - 1 : baseFont}px; color:${muted}; font-weight:700; }
  .meta { padding:${isThermal ? "2mm 1mm" : "12px 16px"}; display:grid; grid-template-columns:${isThermal ? "1fr 1fr" : "repeat(4,minmax(0,1fr))"}; gap:${isThermal ? "1.5mm" : "10px"}; border-bottom:1px solid ${border}; background:#fff; }
  .meta-card { ${isThermal ? "" : `background:${accentSoft}; border:1px solid ${border}; border-radius:10px; padding:8px 10px;`} min-width:0; }
  .meta-label { display:block; font-size:${isThermal ? baseFont - 3 : baseFont - 2}px; color:${muted}; margin-bottom:2px; font-weight:700; }
  .meta-value { display:block; font-size:${isThermal ? baseFont - 1 : baseFont}px; color:${textColor}; font-weight:800; word-break:break-word; }
  .items-wrap { padding:${isThermal ? "1.5mm 0" : "10px 16px"}; }
  table { width:100%; border-collapse:collapse; font-size:${isThermal ? baseFont - 1 : baseFont}px; }
  thead th { background:${accent}; color:#fff; padding:${isThermal ? "1.5mm 1mm" : "9px 8px"}; font-weight:800; border:1px solid ${accent}; white-space:nowrap; }
  tbody td { padding:${isThermal ? "1.4mm 1mm" : "8px 8px"}; border-bottom:1px solid ${border}; vertical-align:top; }
  tbody tr:nth-child(even) { background:${accentSoft}; }
  .col-idx { width:${isThermal ? "8%" : "5%"}; text-align:center; color:${muted}; }
  .col-name { text-align:right; font-weight:600; }
  .col-qty, .col-price, .col-total { width:${isThermal ? "16%" : "12%"}; text-align:center; white-space:nowrap; }
  .col-total { font-weight:800; }
  .summary { padding:${isThermal ? "2mm 0 0" : "0 16px 14px"}; display:flex; justify-content:flex-end; }
  .totals { width:${isThermal ? "100%" : "min(360px,100%)"}; ${isThermal ? "" : `border:1px solid ${border}; border-radius:12px; background:${accentSoft}; padding:10px 12px;`} }
  .row { display:flex; justify-content:space-between; gap:10px; padding:${isThermal ? "0.8mm 0" : "6px 0"}; font-size:${isThermal ? baseFont - 1 : baseFont}px; }
  .row .k { color:${muted}; font-weight:600; }
  .row .v { font-weight:800; color:${textColor}; }
  .row.discount .v { color:#b91c1c; }
  .row.add .v { color:#15803d; }
  .row.grand { margin-top:${isThermal ? "1.5mm" : "8px"}; padding-top:${isThermal ? "1.5mm" : "10px"}; border-top:2px solid ${accent}; font-size:${isThermal ? baseFont + 2 : baseFont + 4}px; }
  .row.grand .k, .row.grand .v { color:${accent}; font-weight:900; }
  .pay { margin-top:${isThermal ? "1.5mm" : "8px"}; display:flex; justify-content:space-between; gap:10px; font-size:${isThermal ? baseFont - 2 : baseFont - 1}px; color:${muted}; }
  .footer { padding:${isThermal ? "2.5mm 1mm 1mm" : "12px 16px 16px"}; border-top:1px dashed ${border}; text-align:center; }
  .thanks { font-size:${isThermal ? baseFont + 1 : baseFont + 3}px; font-weight:900; color:${accent}; margin-bottom:4px; }
  .foot-note { font-size:${isThermal ? baseFont - 2 : baseFont - 1}px; color:${muted}; white-space:pre-wrap; }
  @media print { body { padding:${isThermal ? "1mm" : "0"}; width:${bodyWidth}; } .invoice { border:${isThermal ? "none" : `1px solid ${border}`}; } }
</style></head><body>
  <div class="invoice">
    <div class="head">
      <div class="brand">
        ${logo ? `<img class="logo" src="${escapeAttr(logo)}" alt="logo" />` : ""}
        <div>
          <div class="store-name">${escapeHtml(storeName)}</div>
          <div class="store-sub">
            ${phone ? `<span>هاتف: ${escapeHtml(String(phone))}</span>` : ""}
            ${address ? `<span>${phone ? "• " : ""}${escapeHtml(String(address))}</span>` : ""}
          </div>
        </div>
      </div>
      <div class="doc-row">
        <span class="doc-badge">${escapeHtml(docTitle)}</span>
        <span class="doc-no">رقم الفاتورة: #${escapeHtml(String(data.invoiceNo ?? ""))}</span>
      </div>
    </div>

    <div class="meta">
      ${disp.showDate ? `<div class="meta-card"><span class="meta-label">التاريخ</span><span class="meta-value">${escapeHtml(String(data.date ?? ""))}</span></div>` : ""}
      ${disp.showCustomer ? `<div class="meta-card"><span class="meta-label">العميل</span><span class="meta-value">${escapeHtml(String(data.customerName || "نقدي"))}</span></div>` : ""}
      ${disp.showPayment && payMethod ? `<div class="meta-card"><span class="meta-label">طريقة الدفع</span><span class="meta-value">${escapeHtml(payMethod)}</span></div>` : ""}
      ${disp.showEmployee && data.employeeName ? `<div class="meta-card"><span class="meta-label">الموظف</span><span class="meta-value">${escapeHtml(String(data.employeeName))}</span></div>` : ""}
    </div>

    <div class="items-wrap">
      <table>
        <thead>
          <tr>
            <th class="col-idx">#</th>
            <th class="col-name">الصنف</th>
            <th class="col-qty">الكمية</th>
            <th class="col-price">السعر</th>
            <th class="col-total">الإجمالي</th>
          </tr>
        </thead>
        <tbody>${items || `<tr><td colspan="5" style="padding:12px;text-align:center;color:${muted}">لا توجد أصناف</td></tr>`}</tbody>
      </table>
    </div>

    <div class="summary">
      <div class="totals">
        <div class="row"><span class="k">المجموع الفرعي</span><span class="v">${subTotal.toFixed(2)} ${escapeHtml(currency)}</span></div>
        ${discount > 0 ? `<div class="row discount"><span class="k">الخصم</span><span class="v">- ${discount.toFixed(2)} ${escapeHtml(currency)}</span></div>` : ""}
        ${additional > 0 ? `<div class="row add"><span class="k">إضافات</span><span class="v">+ ${additional.toFixed(2)} ${escapeHtml(currency)}</span></div>` : ""}
        <div class="row grand"><span class="k">الإجمالي النهائي</span><span class="v">${net.toFixed(2)} ${escapeHtml(currency)}</span></div>
        ${disp.showPayment && payMethod ? `<div class="pay"><span>الدفع: ${escapeHtml(payMethod)}</span><span>${items ? "" : ""}</span></div>` : ""}
      </div>
    </div>

    <div class="footer">
      ${qrImg ? `<div style="margin:4px auto 8px;text-align:center"><img src="${qrImg}" alt="QR" style="width:${isThermal ? Math.max(18, Math.min(40, Math.round(qrPx * 0.264583))) : qrPx}px;height:${isThermal ? Math.max(18, Math.min(40, Math.round(qrPx * 0.264583))) : qrPx}px;object-fit:contain;display:inline-block" /></div>` : ""}
      <div class="thanks">${escapeHtml(thankYou)}</div>
      ${data.footerText ? `<div class="foot-note">${escapeHtml(String(data.footerText))}</div>` : ""}
    </div>
  </div>
</body></html>`;
}

export interface A4InvoiceData {
  storeName?: string;
  storeNameEn?: string;
  logo?: string;
  phone?: string;
  address?: string;
  taxNumber?: string;
  crNumber?: string;
  website?: string;
  email?: string;
  docTitle: string;
  docTitleEn?: string;
  invoiceNo: string;
  date: string;
  dueDate?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerTaxNumber?: string;
  supplierName?: string;
  supplierPhone?: string;
  supplierAddress?: string;
  employeeName?: string;
  warehouse?: string;
  paymentMethod?: string;
  items: {
    no?: number | string;
    name: string;
    sku?: string;
    qty: number | string;
    unit?: string;
    price: number | string;
    discount?: number | string;
    total: number | string;
  }[];
  subtotal: number;
  discountTotal?: number;
  taxTotal?: number;
  additionalTotal?: number;
  grandTotal: number;
  paidAmount?: number;
  remainingAmount?: number;
  currency: string;
  notes?: string;
  footerText?: string;
  signature1?: string;
  signature2?: string;
  signature3?: string;
  qrData?: string;
}

export async function generateA4InvoiceHTML(data: A4InvoiceData): Promise<string> {
  const settings = getProfessionalPrintSettings();
  const company = settings.companyInfo;
  const hc = settings.headerConfig;
  const fc = settings.footerConfig;
  const docCfg = settings.documents.sales_invoice;
  const colors = docCfg.colors;
  const font = docCfg.font;

  const storeName = data.storeName || company.nameAr;
  const storeNameEn = data.storeNameEn || company.nameEn;
  const logo = data.logo || company.logo;
  const phone = data.phone || company.phone;
  const address = data.address || company.address;
  const taxNumber = data.taxNumber || company.taxNumber;
  const crNumber = data.crNumber || company.crNumber;
  const website = data.website || company.website;
  const email = data.email || company.email;

  const headerBorder =
    hc.borderStyle === "none"
      ? "none"
      : `2px ${hc.borderStyle} ${hc.borderColor || colors.primary}`;

  const itemsRows = data.items.map((it, idx) => {
    const no = it.no ?? idx + 1;
    return `<tr>
      <td style="padding:8px 6px;border:1px solid ${colors.border};text-align:center;">${no}</td>
      <td style="padding:8px 6px;border:1px solid ${colors.border};text-align:right;">
        <div style="font-weight:600;">${escapeHtml(it.name)}</div>
        ${it.sku ? `<div style="font-size:11px;color:${colors.muted};">SKU: ${escapeHtml(it.sku)}</div>` : ""}
      </td>
      <td style="padding:8px 6px;border:1px solid ${colors.border};text-align:center;">${escapeHtml(it.unit || "")}</td>
      <td style="padding:8px 6px;border:1px solid ${colors.border};text-align:center;">${it.qty}</td>
      <td style="padding:8px 6px;border:1px solid ${colors.border};text-align:center;">${formatCurrency(String(it.price) as any, data.currency)}</td>
      ${
        (data.discountTotal ?? 0) > 0
          ? `<td style="padding:8px 6px;border:1px solid ${colors.border};text-align:center;">${
              it.discount !== undefined ? formatCurrency(String(it.discount) as any, data.currency) : "-"
            }</td>`
          : ""
      }
      <td style="padding:8px 6px;border:1px solid ${colors.border};text-align:center;font-weight:600;">${formatCurrency(String(it.total) as any, data.currency)}</td>
    </tr>`;
  });

  const qrBlock =
    settings.qrConfig.enabled && data.qrData
      ? `<div style="text-align:center;margin-top:10px;">
          <img alt="QR" src="${await localQrDataUrl(
            data.qrData,
            settings.qrConfig.size,
            settings.qrConfig.errorCorrection
          )}"
          style="width:${settings.qrConfig.size}px;height:${settings.qrConfig.size}px;" />
        </div>`
      : "";

  const signatureLines = fc.showSignature
    ? `<tr>
        <td colspan="2" style="padding:30px 10px 10px;text-align:center;vertical-align:bottom;">
          <div style="border-top:1px solid ${colors.border};display:inline-block;min-width:180px;padding-top:6px;color:${colors.muted};font-size:12px;">
            ${escapeHtml(data.signature1 || fc.signatureLine1 || "التوقيع")}
          </div>
        </td>
        <td colspan="2" style="padding:30px 10px 10px;text-align:center;vertical-align:bottom;">
          <div style="border-top:1px solid ${colors.border};display:inline-block;min-width:180px;padding-top:6px;color:${colors.muted};font-size:12px;">
            ${escapeHtml(data.signature2 || fc.signatureLine2 || "المخزن")}
          </div>
        </td>
        <td colspan="2" style="padding:30px 10px 10px;text-align:center;vertical-align:bottom;">
          <div style="border-top:1px solid ${colors.border};display:inline-block;min-width:180px;padding-top:6px;color:${colors.muted};font-size:12px;">
            ${escapeHtml(data.signature3 || "العميل")}
          </div>
        </td>
      </tr>`
    : "";

  const hasDiscount = (data.discountTotal ?? 0) > 0;

  const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="UTF-8">
    <title>${escapeHtml(data.docTitle)}</title>
    <style>
      @page { size: A4 ${docCfg.orientation}; margin: ${docCfg.margins.top}mm ${docCfg.margins.right}mm ${docCfg.margins.bottom}mm ${docCfg.margins.left}mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      html, body { margin: 0; padding: 0; direction: rtl; }
      body {
        font-family: ${font.family};
        font-size: ${font.bodySize}px;
        color: ${colors.text};
        background: #fff;
        line-height: 1.5;
      }
      .container { width: 100%; max-width: 100%; padding: 0; }
      .invoice-header { border-bottom: ${headerBorder}; padding-bottom: 14px; margin-bottom: 18px; }
      .header-top { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
      .logo-block { max-width: 30%; }
      .logo-block img { max-height: 70px; max-width: 100%; }
      .company-block { text-align: ${hc.alignment}; flex: 1; }
      .company-name { font-size: ${font.headerSize}px; font-weight: 700; color: ${colors.primary}; }
      .company-name-en { font-size: ${font.bodySize}px; color: ${colors.muted}; letter-spacing: 0.5px; }
      .company-meta { margin-top: 6px; font-size: 12px; color: ${colors.text}; }
      .company-meta span { margin-left: 14px; }
      .doc-block { text-align: left; min-width: 200px; }
      .doc-title { font-size: ${font.headerSize + 2}px; font-weight: 800; color: #fff; background: ${colors.headerBg}; padding: 8px 14px; border-radius: 4px; display: inline-block; }
      .doc-title-en { font-size: 12px; color: ${colors.muted}; margin-top: 4px; }
      .doc-meta { margin-top: 8px; font-size: 13px; }
      .doc-meta div { margin: 3px 0; }
      .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
      .party { border: 1px solid ${colors.border}; border-radius: 6px; padding: 10px 12px; background: #fafafa; }
      .party h4 { margin: 0 0 6px; font-size: 13px; color: ${colors.primary}; border-bottom: 1px dashed ${colors.border}; padding-bottom: 4px; }
      .party div { margin: 2px 0; font-size: 13px; }
      .party .label { color: ${colors.muted}; display: inline-block; min-width: 80px; }
      .items-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 13px; }
      .items-table thead th { background: ${colors.headerBg}; color: ${colors.headerText}; padding: 9px 6px; font-weight: 600; text-align: center; border: 1px solid ${colors.primary}; }
      .totals-table { width: 100%; max-width: 420px; margin-left: auto; border-collapse: collapse; font-size: 13px; }
      .totals-table td { padding: 7px 10px; border: 1px solid ${colors.border}; }
      .totals-table td.label { background: #f3f4f6; font-weight: 600; width: 55%; }
      .totals-table td.value { text-align: center; font-weight: 600; }
      .totals-table .grand td { background: ${colors.primary}; color: #fff; font-size: 15px; font-weight: 700; }
      .notes { margin-top: 18px; padding: 10px 12px; border: 1px dashed ${colors.border}; border-radius: 4px; background: #fafafa; }
      .notes h4 { margin: 0 0 6px; color: ${colors.primary}; font-size: 13px; }
      .signatures-table { width: 100%; margin-top: 14px; border-collapse: collapse; }
      .invoice-footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid ${colors.border}; font-size: 11px; color: ${colors.muted}; display: flex; justify-content: space-between; gap: 10px; }
      .invoice-footer .thanks { text-align: center; flex: 1; }
      @media print {
        body { margin: 0; }
      }
    </style></head><body>
    <div class="container">
      ${
        docCfg.showHeader
          ? `<div class="invoice-header">
        <div class="header-top">
          ${
            hc.showLogo && logo
              ? `<div class="logo-block"><img src="${escapeAttr(logo)}" alt="logo"/></div>`
              : `<div></div>`
          }
          <div class="company-block">
            <div class="company-name">${escapeHtml(storeName)}</div>
            ${storeNameEn ? `<div class="company-name-en">${escapeHtml(storeNameEn)}</div>` : ""}
            <div class="company-meta">
              ${address ? `<span>📍 ${escapeHtml(address)}</span>` : ""}
              ${phone ? `<span>📞 ${escapeHtml(phone)}</span>` : ""}
              ${email ? `<span>✉️ ${escapeHtml(email)}</span>` : ""}
              ${website ? `<span>🌐 ${escapeHtml(website)}</span>` : ""}
            </div>
            <div class="company-meta">
              ${hc.showTax && taxNumber ? `<span>الرقم الضريبي: <strong>${escapeHtml(taxNumber)}</strong></span>` : ""}
              ${hc.showCR && crNumber ? `<span>السجل التجاري: <strong>${escapeHtml(crNumber)}</strong></span>` : ""}
            </div>
          </div>
          <div class="doc-block">
            <div class="doc-title">${escapeHtml(data.docTitle)}</div>
            ${data.docTitleEn ? `<div class="doc-title-en">${escapeHtml(data.docTitleEn)}</div>` : ""}
            <div class="doc-meta">
              <div><strong>رقم الفاتورة:</strong> ${escapeHtml(data.invoiceNo)}</div>
              <div><strong>التاريخ:</strong> ${escapeHtml(data.date)}</div>
              ${data.dueDate ? `<div><strong>تاريخ الاستحقاق:</strong> ${escapeHtml(data.dueDate)}</div>` : ""}
              ${data.employeeName ? `<div><strong>الموظف:</strong> ${escapeHtml(data.employeeName)}</div>` : ""}
              ${data.warehouse ? `<div><strong>المستودع:</strong> ${escapeHtml(data.warehouse)}</div>` : ""}
              ${data.paymentMethod ? `<div><strong>طريقة الدفع:</strong> ${escapeHtml(data.paymentMethod)}</div>` : ""}
            </div>
          </div>
        </div>
      </div>`
          : ""
      }

      <div class="parties">
        ${
          data.customerName || data.customerPhone || data.customerAddress
            ? `<div class="party">
          <h4>بيانات العميل / Customer</h4>
          ${data.customerName ? `<div><span class="label">الاسم:</span> ${escapeHtml(data.customerName)}</div>` : ""}
          ${data.customerPhone ? `<div><span class="label">الهاتف:</span> ${escapeHtml(data.customerPhone)}</div>` : ""}
          ${data.customerAddress ? `<div><span class="label">العنوان:</span> ${escapeHtml(data.customerAddress)}</div>` : ""}
          ${data.customerTaxNumber ? `<div><span class="label">الرقم الضريبي:</span> ${escapeHtml(data.customerTaxNumber)}</div>` : ""}
        </div>`
            : `<div></div>`
        }
        ${
          data.supplierName || data.supplierPhone || data.supplierAddress
            ? `<div class="party">
          <h4>بيانات المورد / Supplier</h4>
          ${data.supplierName ? `<div><span class="label">الاسم:</span> ${escapeHtml(data.supplierName)}</div>` : ""}
          ${data.supplierPhone ? `<div><span class="label">الهاتف:</span> ${escapeHtml(data.supplierPhone)}</div>` : ""}
          ${data.supplierAddress ? `<div><span class="label">العنوان:</span> ${escapeHtml(data.supplierAddress)}</div>` : ""}
        </div>`
            : `<div></div>`
        }
      </div>

      <table class="items-table">
        <thead>
          <tr>
            <th style="width:5%;">م</th>
            <th>الصنف / Description</th>
            <th style="width:7%;">الوحدة</th>
            <th style="width:8%;">الكمية</th>
            <th style="width:12%;">سعر الوحدة</th>
            ${hasDiscount ? `<th style="width:10%;">الخصم</th>` : ""}
            <th style="width:13%;">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows.join("")}
        </tbody>
      </table>

      <div style="display:flex;gap:14px;align-items:flex-start;">
        <div style="flex:1;">
          ${qrBlock}
        </div>
        <table class="totals-table">
          <tr>
            <td class="label">المجموع الفرعي</td>
            <td class="value">${formatCurrency(data.subtotal, data.currency)}</td>
          </tr>
          ${
            hasDiscount
              ? `<tr><td class="label">إجمالي الخصم</td><td class="value" style="color:#dc2626;">-${formatCurrency(
                  data.discountTotal || 0,
                  data.currency
                )}</td></tr>`
              : ""
          }
          ${
            (data.taxTotal ?? 0) > 0
              ? `<tr><td class="label">الضريبة المضافة</td><td class="value">${formatCurrency(
                  data.taxTotal || 0,
                  data.currency
                )}</td></tr>`
              : ""
          }
          ${
            (data.additionalTotal ?? 0) > 0
              ? `<tr><td class="label">رسوم إضافية</td><td class="value">${formatCurrency(
                  data.additionalTotal || 0,
                  data.currency
                )}</td></tr>`
              : ""
          }
          <tr class="grand">
            <td class="label">الإجمالي النهائي</td>
            <td class="value">${formatCurrency(data.grandTotal, data.currency)}</td>
          </tr>
          ${
            data.paidAmount !== undefined
              ? `<tr><td class="label">المدفوع</td><td class="value">${formatCurrency(
                  data.paidAmount,
                  data.currency
                )}</td></tr>`
              : ""
          }
          ${
            data.remainingAmount !== undefined
              ? `<tr><td class="label" style="background:#fef3c7;">المتبقي</td><td class="value" style="background:#fef3c7;color:#92400e;font-weight:700;">${formatCurrency(
                  data.remainingAmount,
                  data.currency
                )}</td></tr>`
              : ""
          }
        </table>
      </div>

      ${
        data.notes
          ? `<div class="notes"><h4>📝 ملاحظات / Notes</h4><div>${escapeHtml(data.notes).replace(
              /\n/g,
              "<br/>"
            )}</div></div>`
          : ""
      }

      ${
        docCfg.showFooter
          ? `<table class="signatures-table"><tbody>${signatureLines}</tbody></table>
      <div class="invoice-footer">
        ${data.footerText ? `<div>${escapeHtml(data.footerText)}</div>` : fc.text ? `<div>${escapeHtml(fc.text)}</div>` : `<div></div>`}
        <div class="thanks">🙏 ${escapeHtml(fc.thankYouText)}</div>
        ${fc.showPageNumbers ? `<div>صفحة <span class="page-num">1</span></div>` : `<div></div>`}
      </div>`
          : ""
      }
    </div>
    </body></html>`;
  return html;
}


export function formatCurrency(amount: number | string, currency: string): string {
  const n = typeof amount === "number" ? amount : parseFloat(String(amount).replace(/[^\d.-]/g, "")) || 0;
  const fixed = n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${fixed} ${currency}`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(dateStr);
  }
}

function isArabicChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (code >= 0x0600 && code <= 0x06ff) || (code >= 0x0750 && code <= 0x077f) || (code >= 0xfb50 && code <= 0xfdff) || (code >= 0xfe70 && code <= 0xfeff);
}

function countPrintableWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    w += isArabicChar(ch) ? 2 : /[\u1100-\u115f\u2e80-\u9fff\ua000-\ua4cf\uac00-\ud7a3\uf900-\ufaff]/.test(ch) ? 2 : 1;
  }
  return w;
}

export function arabicPad(text: string, length: number, padChar = " "): string {
  const current = countPrintableWidth(text);
  if (current >= length) {
    return truncateByWidth(text, length);
  }
  return text + padChar.repeat(length - current);
}

function truncateByWidth(text: string, maxWidth: number): string {
  let w = 0;
  let out = "";
  for (const ch of text) {
    const cw = isArabicChar(ch) ? 2 : 1;
    if (w + cw > maxWidth) break;
    out += ch;
    w += cw;
  }
  return out;
}

function escapeHtml(str: string | undefined | null): string {
  if (str === undefined || str === null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(str: string | undefined | null): string {
  return escapeHtml(str);
}
