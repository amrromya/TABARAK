import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { Field, Modal, confirmDialog, fmtDate, money, today, useToast } from "../components/ui";
import { t } from "../i18n";
import type { Expense, OwnerWithdrawal } from "../types";

const CATEGORIES = ["إيجار", "رواتب", "كهرباء", "مياه", "إنترنت", "صيانة", "مواصلات حكومية", "أخرى"];

export function Expenses() {
  const [tab, setTab] = useState<"expenses" | "owner">("expenses");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [withdrawals, setWithdrawals] = useState<OwnerWithdrawal[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // expense form
  const [date, setDate] = useState(today());
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState(0);
  const [category, setCategory] = useState("أخرى");

  // owner withdrawal form
  const [wDate, setWDate] = useState(today());
  const [wAmount, setWAmount] = useState(0);
  const [wReason, setWReason] = useState("");

  const notify = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [e, w] = await Promise.all([
        api.listExpenses(search || undefined),
        api.listOwnerWithdrawals(search || undefined),
      ]);
      setExpenses(e);
      setWithdrawals(w);
    } catch (err) {
      notify(String(err), "error");
    } finally {
      setLoading(false);
    }
  }, [search, notify]);

  useEffect(() => { load(); }, [load]);

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const totalWithdrawals = withdrawals.reduce((s, w) => s + w.amount, 0);

  const saveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) { notify("المبلغ يجب أن يكون أكبر من صفر", "error"); return; }
    try {
      await api.createExpense({ date, description: description.trim(), amount, category });
      notify("تم تسجيل المصروف");
      setShowForm(false);
      load();
    } catch (err) { notify(String(err), "error"); }
  };

  const removeExpense = async (x: Expense) => {
    if (!confirmDialog(`هل تريد حذف المصروف «${x.description}»؟`)) return;
    try { await api.deleteExpense(x.id); notify("تم حذف المصروف"); load(); } catch (err) { notify(String(err), "error"); }
  };

  const saveWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wAmount <= 0) { notify("المبلغ يجب أن يكون أكبر من صفر", "error"); return; }
    try {
      await api.createOwnerWithdrawal({ date: wDate, amount: wAmount, reason: wReason.trim() || null });
      notify("تم تسجيل مسحوبات المالك");
      setShowForm(false);
      load();
    } catch (err) { notify(String(err), "error"); }
  };

  const removeWithdrawal = async (w: OwnerWithdrawal) => {
    if (!confirmDialog(`هل تريد حذف مسحوبات المالك بمبلغ ${money(w.amount)}؟`)) return;
    try { await api.deleteOwnerWithdrawal(w.id); notify("تم حذف المسحوبات"); load(); } catch (err) { notify(String(err), "error"); }
  };

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head-main">
          <h1>المصروفات ومسحوبات المالك</h1>
          <p className="page-sub">{t("pageSubExpenses")}</p>
        </div>
        <div className="head-actions">
          <input className="search" placeholder={tab === "expenses" ? "بحث في المصروفات..." : "بحث في مسحوبات المالك..."} value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn primary" onClick={() => {
            if (tab === "expenses") { setDate(today()); setDescription(""); setAmount(0); setCategory("أخرى"); }
            else { setWDate(today()); setWAmount(0); setWReason(""); }
            setShowForm(true);
          }}>
            {tab === "expenses" ? "+ مصروف جديد" : "+ تسجيل مسحوبات مالك"}
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <button className={`btn sm ${tab === "expenses" ? "primary" : ""}`} onClick={() => setTab("expenses")}>المصروفات التشغيلية</button>
        <button className={`btn sm ${tab === "owner" ? "primary" : ""}`} onClick={() => setTab("owner")}>مسحوبات المالك</button>
      </div>

      <div className="toolbar-info" style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
        <span>إجمالي المصروفات المعروضة: <b>{money(totalExpenses)}</b></span>
        <span>إجمالي مسحوبات المالك المعروضة: <b>{money(totalWithdrawals)}</b></span>
        {tab === "owner" && <span style={{ color: "var(--muted)" }}>المسحوبات لا تُحسب كمصروف تشغيلي وتُخصم من رصيد الصندوق.</span>}
      </div>

      {tab === "expenses" ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th>التاريخ</th><th>الوصف</th><th>التصنيف</th><th>المبلغ</th><th>إجراء</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={6} className="muted">جاري التحميل...</td></tr>}
              {!loading && expenses.length === 0 && <tr><td colSpan={6} className="empty">لا توجد مصروفات</td></tr>}
              {expenses.map((x) => (
                <tr key={x.id}>
                  <td>{x.id}</td>
                  <td>{fmtDate(x.date)}</td>
                  <td>{x.description}</td>
                  <td><span className="badge info">{x.category || "—"}</span></td>
                  <td className="neg">{money(x.amount)}</td>
                  <td><button className="btn sm danger" onClick={() => removeExpense(x)}>حذف</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th>التاريخ</th><th>السبب / البيان</th><th>المبلغ</th><th>إجراء</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="muted">جاري التحميل...</td></tr>}
              {!loading && withdrawals.length === 0 && <tr><td colSpan={5} className="empty">لا توجد مسحوبات مالك</td></tr>}
              {withdrawals.map((w) => (
                <tr key={w.id}>
                  <td>{w.id}</td>
                  <td>{fmtDate(w.date)}</td>
                  <td>{w.reason || "مسحوبات مالك"}</td>
                  <td className="neg">{money(w.amount)}</td>
                  <td><button className="btn sm danger" onClick={() => removeWithdrawal(w)}>حذف</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && tab === "expenses" && (
        <Modal title="تسجيل مصروف جديد" onClose={() => setShowForm(false)}>
          <form className="form" onSubmit={saveExpense}>
            <div className="form-grid">
              <Field label="التاريخ"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
              <Field label="التصنيف">
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="المبلغ"><input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} required /></Field>
              <div className="span-2"><Field label="الوصف"><input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="وصف المصروف" required /></Field></div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setShowForm(false)}>إلغاء</button>
              <button type="submit" className="btn primary">حفظ</button>
            </div>
          </form>
        </Modal>
      )}

      {showForm && tab === "owner" && (
        <Modal title="تسجيل مسحوبات مالك" onClose={() => setShowForm(false)}>
          <form className="form" onSubmit={saveWithdrawal}>
            <div className="form-grid">
              <Field label="التاريخ"><input type="date" value={wDate} onChange={(e) => setWDate(e.target.value)} required /></Field>
              <Field label="المبلغ"><input type="number" min={0} step="0.01" value={wAmount} onChange={(e) => setWAmount(Number(e.target.value))} required /></Field>
              <div className="span-2"><Field label="السبب / البيان"><input value={wReason} onChange={(e) => setWReason(e.target.value)} placeholder="مثال: سحب شخصي لصاحب المحل" /></Field></div>
            </div>
            <p style={{ margin: "8px 0 0", color: "var(--muted)", fontSize: 13 }}>
              سيتم خصم المبلغ من رصيد الصندوق ولن يتم احتسابه كمصروف تشغيلي في الربح.
            </p>
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setShowForm(false)}>إلغاء</button>
              <button type="submit" className="btn primary">حفظ المسحوبات</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
