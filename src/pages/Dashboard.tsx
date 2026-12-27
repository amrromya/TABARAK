import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { money, useToast } from "../components/ui";
import { t, getLang } from "../i18n";
import type { Account, Dashboard as DashboardData } from "../types";

const FEATURES_KEY = "tabarak_features";

function getFeatures(): { maintenance: boolean; attendance: boolean; dark_mode: boolean; language: boolean; cash_register: boolean; customer_turns: boolean } {
  try {
    const raw = localStorage.getItem(FEATURES_KEY);
    if (raw) return { maintenance: false, attendance: false, dark_mode: false, language: false, cash_register: false, customer_turns: false, ...JSON.parse(raw) };
  } catch {}
  return { maintenance: false, attendance: false, dark_mode: false, language: false, cash_register: false, customer_turns: false };
}

type AlertTone = "danger" | "warn" | "info";
interface AlertItem {
  id: string;
  tone: AlertTone;
  icon: string;
  text: string;
  action: string;
  page: string;
}

export function Dashboard({
  account,
  onNavigate,
  onOpenPos,
}: {
  account?: Account | null;
  onNavigate: (page: string) => void;
  onOpenPos: (type: "sales-pos" | "purchase-pos") => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [showAccounting, setShowAccounting] = useState(false);
  const [features, setFeatures] = useState(getFeatures());
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(Date.now());

  // الساعة الرقمية في رأس لوحة التحكم
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const [license, setLicense] = useState<{ expiry_date: string; customer_name: string } | null>(null);
  const [cashOpen, setCashOpen] = useState<boolean | null>(null);
  const notify = useToast();

  const load = async () => {
    setRefreshing(true);
    try {
      const d = await api.getDashboard();
      setData(d);
      setUpdatedAt(Date.now());
      api
        .getCashSession()
        .then((s) => setCashOpen(!!s))
        .catch(() => setCashOpen(null));
    } catch (e) {
      notify(String(e), "error");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    const iv = setInterval(load, 60000);
    api.getLicenseInfo().then(setLicense).catch(() => {});

    const onStorage = (e: StorageEvent) => {
      if (e.key === FEATURES_KEY) setFeatures(getFeatures());
    };
    window.addEventListener("storage", onStorage);

    const onFocus = () => {
      setFeatures(getFeatures());
      load();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(iv);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notify]);

  const menus = account?.visibleMenus ?? [];

  const licenseDays = useMemo(() => {
    if (!license?.expiry_date) return null;
    const raw = license.expiry_date;
    const expiry = raw.includes(" ") ? new Date(raw.replace(" ", "T")) : new Date(raw + "T23:59:59");
    if (Number.isNaN(expiry.getTime())) return null;
    if (expiry.getFullYear() >= 2099) return null;
    const diff = expiry.getTime() - updatedAt;
    if (diff <= 0) return null;
    return Math.max(1, Math.ceil(diff / 86400000));
  }, [license, updatedAt]);

  const alerts = useMemo<AlertItem[]>(() => {
    const list: AlertItem[] = [];
    if (data && data.low_stock_count > 0 && menus.includes("inventory")) {
      list.push({
        id: "stock",
        tone: "danger",
        icon: "⚠️",
        text: t("alertLowStock", { count: data.low_stock_count }),
        action: t("reviewNow"),
        page: "inventory",
      });
    }
    if (data && data.total_debts > 0 && menus.includes("customers")) {
      list.push({
        id: "debts",
        tone: "warn",
        icon: "🤝",
        text: t("alertDebts", { amount: money(data.total_debts) }),
        action: t("reviewNow"),
        page: "customers",
      });
    }
    if (licenseDays !== null && licenseDays <= 7 && menus.includes("settings")) {
      list.push({
        id: "license",
        tone: "warn",
        icon: "🔑",
        text: t("alertLicenseSoon", { days: licenseDays }),
        action: t("reviewNow"),
        page: "settings",
      });
    }
    if (features.cash_register && cashOpen !== null && menus.includes("cash_register")) {
      list.push({
        id: "cash",
        tone: "info",
        icon: cashOpen ? "🏧" : "💳",
        text: cashOpen ? t("alertCashOpen") : t("alertCashClosed"),
        action: cashOpen ? t("reviewNow") : t("openRegister"),
        page: "cash_register",
      });
    }
    return list;
  }, [data, licenseDays, cashOpen, features, menus]);

  const greeting =
    new Date().getHours() < 12 ? t("goodMorning") : t("goodEvening");

  // بيانات الساعة الرقمية
  const isAr = getLang() === "ar";
  const locale = isAr ? "ar-EG" : "en-US";
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  const toArDigits = (s: string) =>
    isAr ? s.replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]) : s;
  const hh = toArDigits(String(now.getHours()).padStart(2, "0"));
  const mm = toArDigits(String(now.getMinutes()).padStart(2, "0"));
  const ss = toArDigits(String(now.getSeconds()).padStart(2, "0"));
  const period = now.getHours() < 12 ? (isAr ? "ص" : "AM") : isAr ? "م" : "PM";

  const cards = [
    {
      label: t("todaySales"),
      value: money(data?.today_sales ?? 0),
      icon: "💰",
      cls: "green",
      page: "sales",
    },
    {
      label: t("todayProfit"),
      value: money(data?.today_profit ?? 0),
      icon: "📈",
      cls: "teal",
      page: "reports",
    },
    {
      label: t("todayPurchases"),
      value: money(data?.today_purchases ?? 0),
      icon: "📦",
      cls: "blue",
      page: "purchases",
    },
    {
      label: t("todayExpenses"),
      value: money(data?.today_expenses ?? 0),
      icon: "🧾",
      cls: "amber",
      page: "expenses",
    },
    {
      label: t("totalDebts"),
      value: money(data?.total_debts ?? 0),
      icon: "🤝",
      cls: "purple",
      page: "customers",
    },
    {
      label: "رصيد الصندوق الكلي",
      value: money(data?.cash_in_hand ?? 0),
      icon: "💰",
      cls: "blue kpi-filled",
      page: "reports",
    },
    {
      label: "رصيد الصندوق النقدي",
      value: money((data?.cash_in_hand ?? 0) - (data?.electronic_balance ?? 0)),
      icon: "🪙",
      cls: "green kpi-filled",
      page: "reports",
    },
    {
      label: t("electronicBalance"),
      value: money(data?.electronic_balance ?? 0),
      icon: "💳",
      cls: "teal kpi-filled",
      page: "electronic_txns",
    },
  ];

  return (
    <div className="page">
      <div className="page-head dash-head">
        <div className="dash-greeting">
          <h1>
            {greeting}، <span className="dash-user">{account?.name ?? ""}</span>
          </h1>
          <p className="dash-sub">
            <span className={`dash-live ${refreshing ? "busy" : ""}`}>
              <i className="dash-live-dot" />
              {t("autoUpdated")}
            </span>
          </p>
        </div>
        <div className="head-actions">
          <div className="dash-clock" role="timer" aria-label="الساعة">
            <span className="clock-glow" />
            <div className="clock-face">
              <span className="clock-hm" dir="ltr">
                <b className="clock-h">{hh}</b>
                <b className="clock-colon">:</b>
                <b className="clock-m">{mm}</b>
              </span>
              <span className="clock-side">
                <span className="clock-ss" dir="ltr">{ss}</span>
                <span className="clock-period">{period}</span>
              </span>
            </div>
            <div className="clock-meta">
              <span className="clock-day">
                {now.toLocaleDateString(locale, { weekday: "long" })}
              </span>
              <span className="clock-sep">•</span>
              <span className="clock-date">
                {now.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}
              </span>
            </div>
            <div className="clock-track">
              <span
                className="clock-fill"
                style={{ width: `${(now.getSeconds() / 60) * 100}%` }}
              />
            </div>
          </div>
          <button className="btn dash-refresh" onClick={load} disabled={refreshing}>
            <span className={`dash-refresh-ico ${refreshing ? "spin" : ""}`}>⟳</span>
            {t("refreshNow")}
          </button>
        </div>
      </div>

      <div className="quick-actions">
        <button className="quick-action-card sales-action" onClick={() => onOpenPos("sales-pos")}>
          <div className="qa-icon-wrap sales-icon-bg">
            <span className="qa-icon">🛒</span>
          </div>
          <div className="qa-content">
            <span className="qa-title">{t("newSaleInvoice")}</span>
            <span className="qa-desc">{t("newSaleDesc")}</span>
          </div>
          <span className="qa-arrow">←</span>
        </button>
        <button className="quick-action-card purchase-action" onClick={() => onOpenPos("purchase-pos")}>
          <div className="qa-icon-wrap purchase-icon-bg">
            <span className="qa-icon">🚚</span>
          </div>
          <div className="qa-content">
            <span className="qa-title">{t("newPurchaseInvoice")}</span>
            <span className="qa-desc">{t("newPurchaseDesc")}</span>
          </div>
          <span className="qa-arrow">←</span>
        </button>
        <button className="quick-action-card accounting-action" onClick={() => setShowAccounting(true)}>
          <div className="qa-icon-wrap accounting-icon-bg">
            <span className="qa-icon">💰</span>
          </div>
          <div className="qa-content">
            <span className="qa-title">{t("accountingAction")}</span>
            <span className="qa-desc">{t("accountingDesc")}</span>
          </div>
          <span className="qa-arrow">←</span>
        </button>
        {features.maintenance && (
        <button className="quick-action-card maintenance-action" onClick={() => onNavigate("maint_home")}>
          <div className="qa-icon-wrap maintenance-icon-bg">
            <span className="qa-icon">🔧</span>
          </div>
          <div className="qa-content">
            <span className="qa-title">{t("maintenanceAction")}</span>
            <span className="qa-desc">{t("maintenanceDesc")}</span>
          </div>
          <span className="qa-arrow">←</span>
        </button>
        )}
      </div>

      {showAccounting && (
        <div className="modal-overlay" onClick={() => setShowAccounting(false)}>
          <div className="modal accounting-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>💰 {t("accountingAction")}</h2>
              <button className="modal-close" onClick={() => setShowAccounting(false)}>✕</button>
            </div>
            <div className="accounting-grid">
              <button className="accounting-card ac-receipts" onClick={() => { setShowAccounting(false); onNavigate("receipt_vouchers"); }}>
                <div className="ac-icon-wrap">📥</div>
                <div className="ac-info">
                  <span className="ac-title">{t("receiptVouchersAction")}</span>
                  <span className="ac-desc">{t("receiptVouchersDesc")}</span>
                </div>
                <span className="ac-arrow">←</span>
              </button>
              <button className="accounting-card ac-payments" onClick={() => { setShowAccounting(false); onNavigate("payment_vouchers"); }}>
                <div className="ac-icon-wrap">📤</div>
                <div className="ac-info">
                  <span className="ac-title">{t("paymentVouchersAction")}</span>
                  <span className="ac-desc">{t("paymentVouchersDesc")}</span>
                </div>
                <span className="ac-arrow">←</span>
              </button>
              <button className="accounting-card ac-transfers" onClick={() => { setShowAccounting(false); onNavigate("warehouse_transfers"); }}>
                <div className="ac-icon-wrap">🔄</div>
                <div className="ac-info">
                  <span className="ac-title">{t("warehouseTransfersAction")}</span>
                  <span className="ac-desc">{t("warehouseTransfersDesc")}</span>
                </div>
                <span className="ac-arrow">←</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="dash-alerts">
        <div className="dash-alerts-head">
          <span className="dash-alerts-ico">🔔</span>
          <h2>{t("alerts")}</h2>
          <span className={`dash-alerts-count ${alerts.length ? "has" : ""}`}>
            {alerts.length}
          </span>
        </div>
        {alerts.length === 0 ? (
          <div className="dash-alerts-empty">✅ {t("alertsNone")}</div>
        ) : (
          <ul className="dash-alerts-list">
            {alerts.map((a) => (
              <li key={a.id} className={`dash-alert tone-${a.tone}`}>
                <span className="da-ico">{a.icon}</span>
                <span className="da-text">{a.text}</span>
                <button className="da-action" onClick={() => onNavigate(a.page)}>
                  {a.action}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="dash-kpi-grid">
        {cards.map((c, i) => (
          <button
            key={c.label}
            className={`kpi-card kpi-${c.cls}`}
            style={{ animationDelay: `${i * 55}ms` }}
            onClick={() => onNavigate(c.page)}
          >
            <span className="kpi-icon">{c.icon}</span>
            <span className="kpi-body">
              <span className="kpi-value">{c.value}</span>
              <span className="kpi-label">{c.label}</span>
            </span>
            <span className="kpi-arrow">←</span>
          </button>
        ))}
      </div>

      <div className="stats-grid">
        <div className="stat-box">
          <div className="stat-value">{data?.product_count ?? 0}</div>
          <div className="stat-label">{t("totalProducts")}</div>
        </div>
        <div className="stat-box warn">
          <div className="stat-value">{data?.low_stock_count ?? 0}</div>
          <div className="stat-label">{t("lowStock")}</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{data?.recent_sales_count ?? 0}</div>
          <div className="stat-label">{t("todayInvoices")}</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{data?.total_suppliers ?? 0}</div>
          <div className="stat-label">{t("totalSuppliers")}</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{data?.total_customers ?? 0}</div>
          <div className="stat-label">{t("totalCustomers")}</div>
        </div>
      </div>
    </div>
  );
}
