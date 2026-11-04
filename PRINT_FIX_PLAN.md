# خطة إصلاح نظام الطباعة — تبارك (PRINT FIX PLAN)

مراجعة كاملة لنظام الطباعة (فواتير + باركود) بتاريخ 2026-10-11.
المبدأ: **مصدر حقيقة واحد لكل إعداد، ومسار طباعة واحد لكل مستند، وتغذية راجعة واضحة لكل فشل.**

## المراحل

### المرحلة 1 — توحيد إعدادات الباركود (حرج) ✅ منجزة
- [x] `getActiveBarcodeTemplate()` تبني القالب من `barcodeConfig` (المصدر الوحيد)
- [x] ترحيل القوالب القديمة للتوافق (`migrateLegacyBarcodeConfig` في printSystem.ts)
- [x] معاينة الباركود في الإعدادات تعكس القيم الفعلية (+ خانة "إظهار اسم المتجر")
- [x] اختبار: `npx tsx scripts/print-smoke.ts` — 21/21 نجحت

### المرحلة 2 — قالب حراري موحد للفواتير ✅ منجزة
المشكلة: 5 قوالب لإيصال حراري واحد (printSystem + Pos + Sales + ElectronicTransactions + قالب Rust).
- [x] استخراج القالب الأغنى (من نقطة البيع) إلى `printSystem.generateStyledReceiptHTML`
      — قالب واحد يدعم `theme: "sale" | "return"` وأحجام 58mm/80mm/A5/A4
      — تبديلات العرض (التاريخ/العميل/الدفع/الموظف/محاذاة/حجم الخط) تُقرأ من `getReceiptDisplay()` (مخزن `receipt`)
      — بدون خطوط Google عن بُعد (خط النظام المحلي) — يحقق متطلب المرحلة 6 للمسار الحراري
- [x] POS / سجل المبيعات (فاتورة + مردود) / المعاملات الإلكترونية / ProfessionalPrintButton (المسار الحراري) تستدعي القالب الموحد
- [x] القالب القديم `generateThermalReceiptHTML` بقي مصدّرًا كمرجع/احتياطي (لا يُستدعى من المسارات الجديدة)
- [x] قالب Rust `print_sale_receipt` (شراء/مردود شراء) لم يتغير — خارج نطاق هذه المرحلة
- [x] اختبار: tsc ✅ + build ✅ + smoke 38/38 ✅ (قسم جديد [5] للقالب الموحد)

### المرحلة 3 — منطق واحد لاختيار الطابعة ✅ منجزة
المشكلة: 4 أماكن لاختيار الطابعة بتنازع.
- [x] `resolvePrinter(docId, override?)` في printSystem.ts بأولوية:
      override ← طابعة المستند (`documents[docId].printer`) ← الافتراضية العامة (`defaultPrinter`)
      ← المرآة القديمة (receipt.profiles[docId] ← barcode/report/invoice/default)
- [x] `printDocument` (ProfessionalPrintButton) يستخدم `resolvePrinter`
- [x] `printSaleReceipt` / `printTurnNumber` / `printBarcodeLabel` (directPrint) + `printMaintenanceBarcode` (printBarcode.ts) تستخدم `resolvePrinter`
- [x] `PrintPreview` خاصية `docType` اختيارية: الاختيار السابق (tabarak_print_printer) ← طابعة المستند الموحدة ← افتراضية Windows ← طابعة حقيقية تلقائية
- [x] حذف المساعدات المتداخلة: getReceiptPrinter / getBarcodePrinter / getPrinterForProfile
- [x] اختبار: tsc ✅ + build ✅ + smoke 45/45 ✅ (قسم [6] لأولوية resolvePrinter)

### المرحلة 4 — استقرار النقل (direct / preview / dialog) ✅ منجزة
المشكلة: سباقات توقيت وطباعة قبل تحميل الصور، وأخطاء صامتة.
- [x] `waitForImages(doc)`: انتظار `load` + `img.decode()` مع حد أقصى 2.5 ثانية (بديل المؤقتات الثابتة)
- [x] نمط preview: نافذة واحدة + طبعات متتالية (`openHtmlPreviewWindow(html, title, copies)`) بدل فتح نوافذ متوازية
- [x] نمط dialog: طبعات متتالية مع انتظار الصور داخل كل نسخة
- [x] رسائل خطأ عربية واضحة: `printHtmlDirect` يغلّف فشل Rust (بما فيه خطأ Edge)، و preview/dialog يرميان بدل الابتلاع الصامت؛ كل مستهلكي `printAppHtml` لديهم `.catch(notify)`
- [x] fallback: عند حظر النوافذ المنبثقة يرجع تلقائيًا لطريقة iframe
- [x] اختبار: tsc ✅ + build ✅

### المرحلة 5 — حذف الكود الميت والإعدادات الوهمية ✅ منجزة
- [x] حذف `generateBarcodeLabelsHTML` + `generateStatementHTML` + `BarcodeLabel` + `StatementData` + `StatementTransaction` + `localBarcodeDataUrl` الميتة (~370 سطر)
- [x] إزالة حقل UI "التكبير/التصغير (scale)" — لا يُطبَّق فعليًا (Rust `print_html_direct` لا يقبله)
- [x] إزالة حقل UI "إظهار الشعار" لكل مستند — الشعار يُدار من `headerConfig.showLogo` الموحد فقط
- [x] إزالة الحفظ المزدوج: `onSettingsChange` في SettingsPage يحدّث الحالة فقط، والحفظ الفعلي من زر "حفظ" في البطاقة
- [x] اختبار: tsc ✅ + smoke ✅ + build ✅

### المرحلة 6 — طباعة بدون إنترنت ✅ منجزة
المشكلة: خطوط Google Fonts عن بُعد داخل HTML الطباعة → يتغير الخط العربي وتأخر الطباعة.
- [x] القالب الموحد `generateStyledReceiptHTML` يستخدم خط النظام المحلي (`'Segoe UI', 'Cairo', Tahoma, Arial, sans-serif`) منذ المرحلة 2
- [x] حذف رابط Google Fonts من معاينة إعدادات الطباعة (استبدل بـ `generateStyledReceiptHTML` — حذف القالب السادس المكرر)
- [x] حذف رابط Google Fonts من عرض سعر نقطة البيع (`exportQuotePdf`)
- [x] تحقق: لا يبقى أي `fonts.googleapis`/`fonts.gstatic` في src
- [x] اختبار: tsc ✅ + build ✅

### المرحلة 7 — تنظيف CSS الطباعة ✅ منجزة
المشكلة: `.print-area { width:300px }` vs `{width:auto}` في كتبتين + تقنية visibility حساسة.
- [x] حذف كتلة `@media print` الحساسة (`body * { visibility: hidden }` + `.print-area` مطلق بعرض 300px) — لم تعد مستخدمة (PrintStatement يطبع عبر `printAppHtml` وليس `window.print`)
- [x] توحيد `.print-area` في كتلة `@media print` واحدة (width auto + إزالة الظل/الحدود)
- [x] `.no-print` يبقى معرفًا مرة واحدة داخل `@media print` فقط (يختفي عند الطباعة لا على الشاشة)
- [x] قواعد `@media print` المتبقية مفحوصة: `.no-print` + طباعة الجرد `.frc-*` — لا تعارض
- [x] اختبار: tsc ✅ + build ✅

### المرحلة 8 — التغذية الراجعة للمستخدم ✅ منجزة
- [x] `PrintBarcode`: toast بدل `alert()` + ملخص "تمت X من Y" مع عدّاد فشل لكل بطاقة
- [x] `printMaintenanceBarcode` (printBarcode.ts): لا يبتلع الخطأ — يرمي رسالة عربية واضحة؛ الاستدعيات في NewServiceOrder/ServiceOrderDetail تلتقط بـ `.catch(notify)`
- [x] Inventory يعرض نجاح/فشل الطباعة بـ toast (كان موجودًا)
- [x] اختبار: tsc ✅ + build ✅

### المرحلة 9 — اختبار نهائي شامل ✅ منجزة
- [x] `npx tsc --noEmit` ✅
- [x] `npm run build` ✅
- [x] سكربت اختبار smoke للقوالب — 45/45 ✅ (`scripts/print-smoke.ts`)
- [x] مراجعة git diff: تراجع 13 ملف طباعة رئيسي (‎-1270/+1214 سطر، معظمها حذف قوالب مكررة وميتة)؛ لا استيراد معلّق للملفات المحذوفة؛ النصوص العربية سليمة (فُحصت بـ read tool)
- [x] تحقق أخير: لا `fonts.googleapis` في src؛ `.print-area` في كتلة `@media print` واحدة؛ `resolvePrinter` هو مصدر اختيار الطابعة الوحيد في كل المسارات

## حالة التنفيذ
الحالة: **منجزة بالكامل** ✅
آخر تحديث: 2026-10-12 — مراجعة تأكيد شاملة: تحقق ثابت من كل مرحلة في الكود + tsc ✅ + smoke 45/45 ✅ + build ✅

### ملخص ما تحقق
1. **إعدادات الباركود**: `barcodeConfig` مصدر واحد + ترحيل تلقائي من المخزن القديم.
2. **قالب حراري واحد**: `generateStyledReceiptHTML` (sale/return، 58mm/80mm/A5/A4، بدون خطوط عن بُعد) يستخدمه POS + سجل المبيعات + المرتجعات + المعاملات الإلكترونية + زر الطباعة + معاينة الإعدادات.
3. **اختيار الطابعة**: `resolvePrinter(docId)` بأولوية موحدة (المستند ← الافتراضية ← المرآة القديمة) في كل المسارات (حراري + مباشر + معاينة + باركود + دور).
4. **استقرار النقل**: انتظار الصور بـ decode، نافذة معاينة واحدة للنسخ المتعددة، أخطاء عربية صريحة بدل الابتلاع الصامت.
5. **نظافة**: حذف ~370 سطر كود ميت + قوالب مكررة (6 → 1)، حقول UI غير مؤثرة، حفظ مزدوج.
6. **تغذية راجعة**: toast + ملخصات "تمت X من Y" بدل alert().
