/**
 * اختبار دخاني لنظام الطباعة (يُشغَّل بـ: npx tsx scripts/print-smoke.ts)
 * يتحقق أن:
 *  1) barcodeConfig هو المصدر الوحيد لإعدادات الباركود
 *  2) ترحيل الإعدادات القديمة يعمل
 *  3) القالب الحراري الموحد ينتج HTML صالحًا بدون خطوط عن بُعد
 */

type Store = Record<string, string>;
const store: Store = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
  setItem: (k: string, v: string) => {
    store[k] = String(v);
  },
  removeItem: (k: string) => {
    delete store[k];
  },
  clear: () => {
    for (const k of Object.keys(store)) delete store[k];
  },
};

let failures = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) {
    console.log(`  OK  ${name}`);
  } else {
    failures++;
    console.error(`  FAIL ${name}`, extra !== undefined ? JSON.stringify(extra) : "");
  }
}

async function main() {
  const printSystem = await import("../src/utils/printSystem");
  const directPrint = await import("../src/utils/directPrint");

  console.log("\n[1] الافتراضيات");
  let t = directPrint.getActiveBarcodeTemplate();
  check("عرض افتراضي 38mm", t.widthMm === 38, t);
  check("اسم المتجر ظاهر افتراضيًا", t.showStoreName === true, t);
  check("نوع افتراضي CODE128", t.barcodeType === "CODE128", t);

  console.log("\n[2] barcodeConfig هو المصدر الوحيد");
  localStorage.setItem(
    "tabarak_pro_print_settings",
    JSON.stringify({
      barcodeConfig: {
        widthMm: 55,
        heightMm: 30,
        fontSize: 11,
        showName: false,
        showPrice: true,
        showBarcode: true,
        showSku: true,
        showStoreName: false,
        barcodeType: "EAN13",
        columnsPerRow: 2,
        labelGap: 4,
        pageMargin: 6,
        fontFamily: "Tahoma",
        border: true,
      },
    })
  );
  t = directPrint.getActiveBarcodeTemplate();
  check("العرض من الإعدادات (55)", t.widthMm === 55, t);
  check("الارتفاع من الإعدادات (30)", t.heightMm === 30, t);
  check("إخفاء اسم الصنف مطبّق", t.showName === false, t);
  check("إخفاء اسم المتجر مطبّق", t.showStoreName === false, t);
  check("إظهار SKU مطبّق", t.showSku === true, t);
  check("النوع EAN13 مطبّق", t.barcodeType === "EAN13", t);
  check("المسافة = labelGap (4)", t.hGap === 4 && t.vGap === 4, t);

  console.log("\n[3] ترحيل الإعدادات القديمة (tabarak_print_settings)");
  localStorage.clear();
  localStorage.setItem(
    "tabarak_print_settings",
    JSON.stringify({
      barcodeWidth: 44,
      barcodeHeight: 22,
      barcodeFontSize: 8,
      barcodeShowName: true,
      barcodeShowPrice: false,
      barcodeShowBarcode: true,
      barcodeShowStoreName: false,
      barcodeType: "EAN13",
    })
  );
  const pro = printSystem.getProfessionalPrintSettings();
  check("ترحيل العرض (44)", pro.barcodeConfig.widthMm === 44, pro.barcodeConfig);
  check("ترحيل الارتفاع (22)", pro.barcodeConfig.heightMm === 22, pro.barcodeConfig);
  check("ترحيل إخفاء السعر", pro.barcodeConfig.showPrice === false, pro.barcodeConfig);
  check("ترحيل إخفاء اسم المتجر", pro.barcodeConfig.showStoreName === false, pro.barcodeConfig);
  check("ترحيل النوع EAN13", pro.barcodeConfig.barcodeType === "EAN13", pro.barcodeConfig);
  t = directPrint.getActiveBarcodeTemplate();
  check("القالب بعد الترحيل (44)", t.widthMm === 44 && t.showStoreName === false, t);

  console.log("\n[4] القالب الحراري الموحد");
  localStorage.clear();
  const html = await printSystem.generateThermalReceiptHTML(
    {
      storeName: "متجر الاختبار",
      phone: "01000000000",
      invoiceNo: "INV-1",
      date: "2026-10-11",
      customerName: "عميل تجريبي",
      paymentMethod: "نقدي",
      employeeName: "موظف",
      items: [{ name: "صنف أ", qty: 2, price: 10, total: 20 }],
      subtotal: 20,
      discount: 0,
      total: 20,
      paid: 20,
      currency: "ج.م",
      notes: "ملاحظة تجريبية",
    },
    "80mm"
  );
  check("HTML غير فارغ", html.length > 300, html.length);
  check("يحتوي اسم المتجر", html.includes("متجر الاختبار"));
  check("يحتوي اسم الصنف", html.includes("صنف أ"));
  check("يحتوي الإجمالي", html.includes("الإجمالي"));
  check("بدون خطوط Google عن بُعد", !html.includes("fonts.googleapis.com"));
  check("يحتوي قاعدة @page", html.includes("@page"));
  check("dir=rtl", html.includes('dir="rtl"'));

  console.log("\n[5] القالب الموحد (generateStyledReceiptHTML)");
  localStorage.clear();
  const styledSale = printSystem.generateStyledReceiptHTML({
    paper: "80mm",
    theme: "sale",
    storeName: "متجر تبارك",
    phone: "01000000000",
    address: "القاهرة",
    currency: "ج.م",
    docTitle: "فاتورة بيع",
    invoiceNo: "INV-2",
    date: "2026-10-11",
    customerName: "عميل",
    paymentMethod: "cash",
    employeeName: "موظف",
    items: [{ name: "صنف", quantity: 2, price: 10, total: 20 }],
    total: 20,
    discount: 0,
    additional: 0,
    netTotal: 20,
  });
  check("styled HTML غير فارغ", styledSale.length > 300, styledSale.length);
  check("styled يحتوي اسم المتجر", styledSale.includes("متجر تبارك"));
  check("styled يحتوي الصنف", styledSale.includes("صنف"));
  check("styled يحتوي الصافي", styledSale.includes("الصافي"));
  check("styled يحول الدفع cash→نقدي", styledSale.includes("نقدي"));
  check("styled بدون خطوط Google عن بُعد", !styledSale.includes("fonts.googleapis.com"));
  check("styled يحتوي @page", styledSale.includes("@page"));
  check("styled dir=rtl", styledSale.includes('dir="rtl"'));
  check("styled 80mm page size", styledSale.includes("size: 80mm"));
  const styledReturn = printSystem.generateStyledReceiptHTML({
    paper: "58mm",
    theme: "return",
    invoiceNo: "RET-1",
    date: "2026-10-11",
    items: [{ name: "صنف", quantity: 1, price: 10, total: 10 }],
    total: 10,
    discount: 2,
    netTotal: 8,
  });
  check("مردود يستخدم theme return", styledReturn.includes("#dc2626"), styledReturn.slice(0, 400));
  check("مردود يعرض الخصم", styledReturn.includes("الخصم"));
  check("58mm page size", styledReturn.includes("size: 58mm"));
  const disp = printSystem.getReceiptDisplay();
  check("getReceiptDisplay افتراضات", disp.showDate !== false && disp.align === "center", disp);

  console.log("\n[6] resolvePrinter — أولوية موحدة");
  localStorage.clear();
  check("فارغ بلا إعدادات", printSystem.resolvePrinter("sales_invoice") === "");
  localStorage.setItem(
    "tabarak_pro_print_settings",
    JSON.stringify({
      defaultPrinter: "GLOBAL-PRN",
      documents: {
        sales_invoice: { printer: "DOC-PRN" },
      },
    })
  );
  check("طابعة المستند تسبق الافتراضية", printSystem.resolvePrinter("sales_invoice") === "DOC-PRN");
  check("نوع آخر يستخدم الافتراضية", printSystem.resolvePrinter("purchase_invoice") === "GLOBAL-PRN");
  check("override يسبق الكل", printSystem.resolvePrinter("sales_invoice", "OVR") === "OVR");
  localStorage.clear();
  localStorage.setItem(
    "tabarak_pro_print_settings",
    JSON.stringify({
      receipt: {
        profiles: { customer_receipt: { printer: "TURN-PRN" } },
        barcodePrinter: "BC-PRN",
        invoicePrinter: "INV-PRN",
      },
    })
  );
  check("مرآة قديمة: بروفايل إيصال الدور", printSystem.resolvePrinter("customer_receipt") === "TURN-PRN");
  check("مرآة قديمة: طابعة الباركود", printSystem.resolvePrinter("barcode_label") === "BC-PRN");
  check("مرآة قديمة: طابعة الفاتورة", printSystem.resolvePrinter("sales_invoice") === "INV-PRN");

  console.log("");
  if (failures) {
    console.error(`فشل ${failures} تحقق`);
    process.exit(1);
  }
  console.log("ALL CHECKS PASSED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
