import { useCallback, useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { api } from "../api";
import { BarcodePrintModal } from "../components/BarcodePrintModal";
import {
  Field,
  Modal,
  confirmDialog,
  money,
  qty,
  useToast,
} from "../components/ui";
import { t } from "../i18n";
import { ProductMovements } from "../components/ProductMovements";
import type { Category, NewProduct, Product, ProductUnit, Warehouse } from "../types";

const emptyForm: NewProduct = {
  name: "",
  barcode: "",
  category_id: null,
  warehouse_id: null,
  unit: "",
  cost_price: 0,
  sell_price: 0,
  wholesale_price: 0,
  quantity: 0,
  min_quantity: 0,
  composite_category_id: null,
  product_type: "inventory",
  expiry_date: null,
};

function priceDisplay(v: number | string): string {
  if (v === 0 || v === "0") return "";
  return String(v);
}

function getExpiryInfo(dateStr?: string | null) {
  if (!dateStr) return { state: "none" as const, formatted: "", label: "", days: null as number | null };
  const parts = dateStr.slice(0, 10).split("-");
  const formatted = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
  const target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(target.getTime())) return { state: "valid" as const, formatted, label: t("expiryValid"), days: null as number | null };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (days < 0) return { state: "expired" as const, formatted, label: t("expiryExpired"), days };
  if (days <= 30) return { state: "soon" as const, formatted, label: t("expirySoon"), days };
  return { state: "valid" as const, formatted, label: t("expiryValid"), days };
}

function renderExpiry(dateStr?: string | null) {
  const info = getExpiryInfo(dateStr);
  if (info.state === "none") return <span className="expiry-none">—</span>;
  const icon = info.state === "expired" ? "⛔" : info.state === "soon" ? "⏰" : "📅";
  const title = `${t("productExpiryDate")}: ${info.formatted}${info.days !== null ? ` — ${info.label} (${info.days} يوم)` : ""}`;
  return (
    <span className={`expiry-badge expiry-${info.state}`} title={title}>
      <span className="expiry-icon">{icon}</span>
      <span className="expiry-date">{info.formatted}</span>
      {info.state !== "valid" && <small className="expiry-tag">{info.label}</small>}
    </span>
  );
}

export function Inventory({
  onOpenCount,
  onOpenCounts,
  onOpenFullCount,
  onNavigate,
}: {
  onOpenCount?: () => void;
  onOpenCounts?: () => void;
  onOpenFullCount?: () => void;
  onNavigate?: (page: string) => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<NewProduct>(emptyForm);

  const [showCategory, setShowCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [showWarehouse, setShowWarehouse] = useState(false);
  const [newWarehouse, setNewWarehouse] = useState("");
  const [showUnit, setShowUnit] = useState(false);
  const [newUnit, setNewUnit] = useState("");
  const [productUnits, setProductUnits] = useState<ProductUnit[]>([]);
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [showGlobalLedger, setShowGlobalLedger] = useState(false);
  const [barcodeItems, setBarcodeItems] = useState<{id?:number;name:string;barcode?:string|null;sell_price:number;quantity:number}[] | null>(null);
  const notify = useToast();

  const searchSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++searchSeq.current;
    setLoading(true);
    try {
      const [p, c, w] = await Promise.all([
        api.listProducts(debouncedSearch || undefined),
        api.listCategories(),
        api.listWarehouses(),
      ]);
      if (seq !== searchSeq.current) return;
      setProducts(p);
      setCategories(c);
      setWarehouses(w);
    } catch (e) {
      if (seq === searchSeq.current) notify(String(e), "error");
    } finally {
      if (seq === searchSeq.current) setLoading(false);
    }
  }, [debouncedSearch, notify]);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(id);
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openNew = async () => {
    setEditing(null);
    let bc = "";
    try {
      bc = await api.nextBarcode();
    } catch {
      bc = "";
    }
    setForm({ ...emptyForm, barcode: bc });
    setShowForm(true);
  };

  const openEdit = async (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      barcode: p.barcode ?? "",
      category_id: p.category_id,
      warehouse_id: p.warehouse_id,
      unit: p.unit ?? "",
      cost_price: p.cost_price,
      sell_price: p.sell_price,
      wholesale_price: p.wholesale_price ?? 0,
      quantity: p.quantity,
      min_quantity: p.min_quantity,
      composite_category_id: p.composite_category_id,
      product_type: p.product_type,
      expiry_date: p.expiry_date ?? null,
    });
    try {
      const units = await api.listProductUnits(p.id);
      setProductUnits(units);
    } catch { setProductUnits([]); }
    setShowForm(true);
  };

  const saveUnits = async () => {
    if (!editing) return;
    try {
      const saved = await api.saveProductUnits(editing.id, productUnits.map((u) => ({
        product_id: editing.id,
        unit_name: u.unit_name,
        conversion_factor: u.conversion_factor,
        sell_price: u.sell_price,
        barcode: u.barcode,
      })));
      setProductUnits(saved);
      notify(t("productUpdated"));
    } catch (err) { notify(String(err), "error"); }
  };

  const addProductUnit = () => {
    setProductUnits([...productUnits, {
      id: 0, product_id: editing?.id ?? 0, unit_name: "", conversion_factor: 1, sell_price: 0, barcode: null,
    }]);
  };

  const removeProductUnit = (idx: number) => {
    setProductUnits(productUnits.filter((_, i) => i !== idx));
  };

  const STANDARD_UNITS = ["قطعة", "كرتونة", "كيلو", "لتر", "علبة", "شنطة"];

  const saveUnitIfNeeded = (unit: string) => {
    if (!unit || STANDARD_UNITS.includes(unit)) return;
    const saved = localStorage.getItem("tabarak_custom_units");
    const units: string[] = saved ? JSON.parse(saved) : [];
    if (!units.includes(unit)) {
      units.push(unit);
      localStorage.setItem("tabarak_custom_units", JSON.stringify(units));
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      saveUnitIfNeeded(form.unit?.trim() || "");
      if (editing) {
        await api.updateProduct(editing.id, form);
        notify(t("productUpdated"));
      } else {
        await api.createProduct(form);
        notify(t("productAdded"));
      }
      setShowForm(false);
      load();
    } catch (err) {
      notify(String(err), "error");
    }
  };

  const remove = async (p: Product) => {
    if (!confirmDialog(t("confirmDeleteProduct").replace("{name}", p.name))) return;
    try {
      await api.deleteProduct(p.id);
      notify(t("productDeleted"));
      load();
    } catch (err) {
      notify(String(err), "error");
    }
  };

  const printBarcode = (p: Product) => {
    setBarcodeItems([{ id: p.id, name: p.name, barcode: p.barcode, sell_price: p.sell_price, quantity: 1 }]);
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      const c = await api.createCategory(newCategory.trim());
      setForm((f) => ({ ...f, category_id: c.id }));
      setNewCategory("");
      setShowCategory(false);
      setCategories(await api.listCategories());
      notify(t("categoryAdded"));
    } catch (err) {
      notify(String(err), "error");
    }
  };

  const addWarehouseFromProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWarehouse.trim()) return;
    try {
      const w = await api.createWarehouse(newWarehouse.trim());
      setForm((f) => ({ ...f, warehouse_id: w.id }));
      setNewWarehouse("");
      setShowWarehouse(false);
      setWarehouses(await api.listWarehouses());
      notify(t("warehouseAdded"));
    } catch (err) {
      notify(String(err), "error");
    }
  };

  const addUnitFromProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnit.trim()) return;
    saveUnitIfNeeded(newUnit.trim());
    setForm((f) => ({ ...f, unit: newUnit.trim() }));
    setNewUnit("");
    setShowUnit(false);
    notify(t("unitAdded"));
  };

  const getAllUnits = (): string[] => {
    const custom: string[] = (() => { try { return JSON.parse(localStorage.getItem("tabarak_custom_units") || "[]"); } catch { return []; } })();
    return [...new Set([
      ...STANDARD_UNITS,
      ...custom,
      ...products.map((p) => p.unit).filter((u): u is string => !!u),
    ])];
  };

  const exportToExcel = async () => {
    const data = products.map((p, idx) => ({
      "الرقم": idx + 1,
      "اسم الصنف": p.name,
      "الفئة": p.category_name ?? "",
      "المستودع": p.warehouse_name ?? "",
      "الباركود": p.barcode ?? "",
      "الوحدة": p.unit ?? "",
      "سعر التكلفة": p.cost_price,
      "سعر البيع": p.sell_price,
      "سعر الجملة": p.wholesale_price ?? 0,
      "الكمية": p.quantity,
      "الحد الأدنى": p.min_quantity,
      "تاريخ الصلاحية": p.expiry_date ? getExpiryInfo(p.expiry_date).formatted : "",
      "القيمة": p.cost_price * p.quantity,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "المخزون");

    const colWidths = [
      { wch: 6 },
      { wch: 30 },
      { wch: 20 },
      { wch: 20 },
      { wch: 15 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 10 },
      { wch: 16 },
      { wch: 15 },
    ];
    ws["!cols"] = colWidths;

    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const path = await save({
        defaultPath: `inventory_${new Date().toISOString().slice(0, 10)}.xlsx`,
        filters: [{ name: "Excel", extensions: ["xlsx"] }],
      });
      if (!path) return;
      const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      await api.writeBinaryFile(path, Array.from(new Uint8Array(buf)));
      notify(t("exportSuccess"));
    } catch (err) {
      notify(String(err), "error");
    }
  };

  const existingUnits = getAllUnits();

  const totalValue = products.reduce(
    (s, p) => s + p.quantity * p.cost_price,
    0,
  );

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head-main">
          <h1>{t("inventoryTitle")}</h1>
          <p className="page-sub">{t("pageSubInventory")}</p>
        </div>
        <div className="head-actions">
          <input
            className="search"
            placeholder={t("searchNameOrBarcode")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="btn sm" title="مسح البحث" onClick={() => setSearch("")}>
              ✕
            </button>
          )}
          <button className="btn" onClick={onOpenCount}>
            📋 {t("temporaryInventoryCount")}
          </button>
          <button className="btn" onClick={onOpenCounts}>
            🔎 {t("stockCounts")}
          </button>
          <button className="btn accent" onClick={onOpenFullCount}>
            📊 {t("fullInventoryCount")}
          </button>
          <button className="btn accent" onClick={exportToExcel} style={{ background: "#16a34a", color: "#fff" }}>
            📥 {t("exportExcel")}
          </button>
          <button className="btn" onClick={() => setShowGlobalLedger(true)}>
            سجل المخزون
          </button>
          <button className="btn primary" onClick={openNew}>
            + {t("newProduct")}
          </button>
        </div>
      </div>

      <div className="toolbar-info">
        <span>{t("productCount")} <b>{products.length}</b></span>
        <span>{t("inventoryValueCost")} <b>{money(totalValue)}</b></span>
      </div>

      <div className="table-wrap">
        <table className="table inv-table">
          <thead>
            <tr>
              <th>{t("name")}</th>
              <th>{t("category")}</th>
              <th>{t("warehouse")}</th>
              <th>{t("barcode")}</th>
              <th>{t("unit")}</th>
              <th>{t("costPrice")}</th>
              <th>{t("sellPrice")}</th>
              <th>{t("quantity")}</th>
              <th>{t("minQuantity")}</th>
              <th>{t("productExpiryDate")}</th>
              <th>{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={11} className="empty empty-loading">{t("loading")}</td>
              </tr>
            )}
            {!loading && products.length === 0 && (
              <tr>
                <td colSpan={11} className="empty">
                  {t("noProductsAddFirst")}
                </td>
              </tr>
            )}
            {products.map((p) => {
              const isService = p.product_type === "service";
              const low = !isService && p.quantity <= p.min_quantity;
              return (
                <tr
                  key={p.id}
                  className={low ? "row-low" : ""}
                  title={t("doubleClickHint")}
                  onDoubleClick={() => openEdit(p)}
                >
                  <td className="strong">
                    {p.name}
                    {p.product_type === "service" && (
                      <span style={{ marginRight: 6, fontSize: 10, background: "#f5f3ff", color: "#7c3aed", padding: "1px 6px", borderRadius: 8, border: "1px solid #e9d5ff" }}>🔧 خدمي</span>
                    )}
                  </td>
                  <td>{p.category_name ?? "—"}</td>
                  <td>{p.warehouse_name ?? "—"}</td>
                  <td>{p.barcode ?? "—"}</td>
                  <td>{p.unit ?? "—"}</td>
                  <td>{p.product_type === "service" ? "—" : money(p.cost_price)}</td>
                  <td className="strong">{money(p.sell_price)}</td>
                  <td className={low ? "text-warn strong" : "strong"}>
                    {p.product_type === "service" ? "—" : qty(p.quantity)} {low && "⚠️"}
                  </td>
                  <td>{p.product_type === "service" ? "—" : qty(p.min_quantity)}</td>
                  <td>{renderExpiry(p.expiry_date)}</td>
                  <td className="actions">
                    <button className="btn sm" onClick={() => openEdit(p)}>
                      {t("edit")}
                    </button>
                    <button className="btn sm" onClick={() => setMovementProduct(p)}>
                      📊 {t("productMovement")}
                    </button>
                    <button className="btn sm" onClick={() => printBarcode(p)}>
                      🏷️ {t("printBarcode")}
                    </button>
                    <button
                      className="btn sm danger"
                      onClick={() => remove(p)}
                    >
                      {t("delete")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showForm && (
        <Modal
          title={editing ? t("editProduct") : t("addNewProduct")}
          onClose={() => setShowForm(false)}
        >
          <form onSubmit={save} className="form-grid">
            <Field label={t("productName") + " *"}>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="نوع الصنف *">
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, product_type: "inventory" })}
                  style={{
                    flex: 1, padding: "8px 12px", borderRadius: 8, border: "2px solid",
                    borderColor: form.product_type !== "service" ? "#3b82f6" : "#e5e7eb",
                    background: form.product_type !== "service" ? "#eff6ff" : "#fff",
                    color: form.product_type !== "service" ? "#1e40af" : "#6b7280",
                    fontWeight: 700, fontSize: 13, cursor: "pointer", transition: "all 0.15s",
                  }}
                >
                  📦 مخزني
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, product_type: "service", cost_price: 0, quantity: 0, min_quantity: 0 })}
                  style={{
                    flex: 1, padding: "8px 12px", borderRadius: 8, border: "2px solid",
                    borderColor: form.product_type === "service" ? "#8b5cf6" : "#e5e7eb",
                    background: form.product_type === "service" ? "#f5f3ff" : "#fff",
                    color: form.product_type === "service" ? "#6d28d9" : "#6b7280",
                    fontWeight: 700, fontSize: 13, cursor: "pointer", transition: "all 0.15s",
                  }}
                >
                  🔧 خدمي
                </button>
              </div>
              {form.product_type === "service" && (
                <small style={{ color: "#8b5cf6", fontSize: 11, display: "block", marginTop: 4 }}>
                  ℹ️ الصنف الخدمي لا يحتاج رصيد ولا سعر تكلفة ولا يظهر في الجرد
                </small>
              )}
            </Field>
            <Field label={t("barcodeAuto")}>
              <input
                value={form.barcode ?? ""}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              />
            </Field>
            <Field label={t("category")}>
              <div className="select-row">
                <select
                  value={form.category_id ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category_id: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                >
                  <option value="">{t("noCategory")}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setShowCategory(true)}
                >
                  +
                </button>
              </div>
            </Field>
            <Field label={t("unit")}>
              <div className="select-row">
                <input
                  list={`inv-units-${existingUnits.join(",")}`}
                  value={form.unit ?? ""}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  placeholder={t("unit")}
                />
                <datalist id={`inv-units-${existingUnits.join(",")}`}>
                  {existingUnits.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </datalist>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setShowUnit(true)}
                >
                  +
                </button>
              </div>
            </Field>
            <Field label={t("warehouse")}>
              <div className="select-row">
                <select
                  value={form.warehouse_id ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      warehouse_id: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                >
                  <option value="">{t("noWarehouse")}</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setShowWarehouse(true)}
                >
                  +
                </button>
              </div>
            </Field>
            {form.product_type !== "service" && (
              <>
                <Field label={t("costPrice") + " *"}>
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="0"
                    value={priceDisplay(form.cost_price)}
                    onChange={(e) =>
                      setForm({ ...form, cost_price: e.target.value === "" ? 0 : Number(e.target.value) })
                    }
                  />
                </Field>
              </>
            )}
            <Field label={t("sellPrice") + (form.product_type === "service" ? "" : " *")}>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder={form.product_type === "service" ? t("optionalLabelShort") : "0"}
                value={priceDisplay(form.sell_price === 0 ? "" : form.sell_price)}
                onChange={(e) =>
                  setForm({ ...form, sell_price: e.target.value === "" ? 0 : Number(e.target.value) })
                }
              />
            </Field>
            {form.product_type !== "service" && (
              <>
                <Field label={t("wholesalePrice")}>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="0"
                value={priceDisplay(form.wholesale_price ?? 0)}
                onChange={(e) =>
                  setForm({ ...form, wholesale_price: e.target.value === "" ? 0 : Number(e.target.value) })
                }
              />
            </Field>
            <Field label={t("openingQuantity")}>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="0"
                value={form.quantity || ""}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value === "" ? 0 : Number(e.target.value) })
                }
              />
            </Field>
            <Field label={t("minQuantity")}>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="0"
                value={form.min_quantity || ""}
                onChange={(e) =>
                  setForm({ ...form, min_quantity: e.target.value === "" ? 0 : Number(e.target.value) })
                }
              />
            </Field>
            <Field label={`${t("productExpiryDate")} (${t("optionalLabelShort")})`}>
              <div className="select-row">
                <input
                  type="date"
                  value={form.expiry_date ?? ""}
                  onChange={(e) => setForm({ ...form, expiry_date: e.target.value || null })}
                />
                {form.expiry_date && (
                  <button
                    type="button"
                    className="btn sm"
                    title="مسح تاريخ الصلاحية"
                    onClick={() => setForm({ ...form, expiry_date: null })}
                  >
                    ✕
                  </button>
                )}
              </div>
              <small style={{ color: "#64748b", fontSize: 11, display: "block", marginTop: 4 }}>
                ℹ️ يظهر تنبيه تلقائي في قائمة المخزون عند اقتراب الانتهاء أو بعده
              </small>
            </Field>
            </>
            )}

            <Field label={t("compositeCategory") + " (" + t("optionalLabel") + ")"}>
              <select
                value={form.composite_category_id ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    composite_category_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
              >
                <option value="">— {t("notComposite")} —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {form.composite_category_id && (
                <small style={{ color: "#8b5cf6", fontSize: 11, display: "block", marginTop: 4 }}>
                  ℹ️ {t("compositeCategoryHint")}
                </small>
              )}
            </Field>

            {editing && (
              <div style={{ gridColumn: "1 / -1", marginTop: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>📦 وحدات البيع المتعددة</span>
                  <button type="button" className="btn sm" onClick={addProductUnit}>+ إضافة وحدة</button>
                  {productUnits.length > 0 && (
                    <button type="button" className="btn sm" onClick={saveUnits} style={{ background: "#22c55e", color: "#fff" }}>💾 حفظ الوحدات</button>
                  )}
                </div>
                {productUnits.length > 0 && (
                  <table className="table" style={{ fontSize: 12 }}>
                    <thead>
                      <tr>
                        <th>اسم الوحدة</th>
                        <th style={{ width: 100 }}>معامل التحويل</th>
                        <th style={{ width: 100 }}>سعر البيع</th>
                        <th style={{ width: 120 }}>الباركود</th>
                        <th style={{ width: 50 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {productUnits.map((u, idx) => (
                        <tr key={idx}>
                          <td>
                            <input
                              value={u.unit_name}
                              placeholder="مثال: كرتونة"
                              style={{ width: "100%", padding: "4px 6px", fontSize: 12 }}
                              onChange={(e) => {
                                const updated = [...productUnits];
                                updated[idx] = { ...updated[idx], unit_name: e.target.value };
                                setProductUnits(updated);
                              }}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min={0.001}
                              step="0.001"
                              value={u.conversion_factor}
                              style={{ width: "100%", padding: "4px 6px", fontSize: 12 }}
                              onChange={(e) => {
                                const updated = [...productUnits];
                                updated[idx] = { ...updated[idx], conversion_factor: Number(e.target.value) };
                                setProductUnits(updated);
                              }}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={u.sell_price}
                              style={{ width: "100%", padding: "4px 6px", fontSize: 12 }}
                              onChange={(e) => {
                                const updated = [...productUnits];
                                updated[idx] = { ...updated[idx], sell_price: Number(e.target.value) };
                                setProductUnits(updated);
                              }}
                            />
                          </td>
                          <td>
                            <input
                              value={u.barcode ?? ""}
                              placeholder="اختياري"
                              style={{ width: "100%", padding: "4px 6px", fontSize: 12 }}
                              onChange={(e) => {
                                const updated = [...productUnits];
                                updated[idx] = { ...updated[idx], barcode: e.target.value || null };
                                setProductUnits(updated);
                              }}
                            />
                          </td>
                          <td>
                            <button type="button" className="btn sm" style={{ color: "#ef4444", padding: "2px 6px" }} onClick={() => removeProductUnit(idx)}>✕</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <div style={{ fontSize: 11, color: "#888", marginTop: 4 }}>
                  معامل التحويل = عدد الوحدة الأساسية في هذه الوحدة (مثلاً: 1 كرتونة = 12 قطعة)
                </div>
              </div>
            )}

            <div className="form-actions">
              <button type="submit" className="btn primary">
                {editing ? t("saveChanges") : t("add")}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setShowForm(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showCategory && (
        <Modal
          title={t("addNewCategory")}
          onClose={() => setShowCategory(false)}
        >
          <form onSubmit={addCategory} className="form-grid">
            <Field label={t("categoryNameLabel") + " *"}>
              <input
                required
                autoFocus
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
            </Field>
            <div className="form-actions">
              <button type="submit" className="btn primary">
                {t("add")}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setShowCategory(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {showWarehouse && (
        <Modal
          title={t("addWarehouse")}
          onClose={() => setShowWarehouse(false)}
        >
          <form onSubmit={addWarehouseFromProduct} className="form-grid">
            <Field label={t("warehouseName") + " *"}>
              <input
                required
                autoFocus
                value={newWarehouse}
                onChange={(e) => setNewWarehouse(e.target.value)}
                placeholder={t("newWarehousePlaceholder")}
              />
            </Field>
            <div className="form-actions">
              <button type="submit" className="btn primary">
                {t("add")}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setShowWarehouse(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {showUnit && (
        <Modal
          title={t("addNewUnit")}
          onClose={() => setShowUnit(false)}
        >
          <form onSubmit={addUnitFromProduct} className="form-grid">
            <Field label={t("unit") + " *"}>
              <input
                required
                autoFocus
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder={t("unitNamePlaceholder")}
              />
            </Field>
            <div className="form-actions">
              <button type="submit" className="btn primary">
                {t("add")}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setShowUnit(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {showGlobalLedger && !movementProduct && (
        <ProductMovements
          product={null}
          onClose={() => setShowGlobalLedger(false)}
          onViewInvoice={() => {}}
        />
      )}
      {barcodeItems && (
        <BarcodePrintModal
          title="طباعة باركود الصنف"
          items={barcodeItems}
          onClose={() => setBarcodeItems(null)}
        />
      )}
      {movementProduct && (
        <ProductMovements
          product={movementProduct}
          onClose={() => setMovementProduct(null)}
          onViewInvoice={(m) => {
            setMovementProduct(null);
            if (m.type === "sale" || m.type === "sale_return") {
              onNavigate?.("sales");
            } else if (m.type === "purchase" || m.type === "purchase_return") {
              onNavigate?.("purchases");
            } else if (m.type === "maintenance") {
              onNavigate?.("maintenance");
            }
          }}
        />
      )}
    </div>
  );
}
