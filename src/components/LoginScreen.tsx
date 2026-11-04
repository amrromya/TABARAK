import { useEffect, useMemo, useRef, useState } from "react";
import type { Account } from "../types";
import { api } from "../api";
import { t, getLang, setLang } from "../i18n";

const ACCOUNTS_KEY = "tabarak_accounts";
const LAST_ACCOUNT_KEY = "tabarak_last_account";
const REMEMBER_KEY = "tabarak_remember_me";
const AUTO_LOGIN_KEY = "tabarak_auto_login";

function getFeatures(): { maintenance: boolean; attendance: boolean; dark_mode: boolean; language: boolean; cash_register: boolean; customer_turns: boolean } {
  try {
    const raw = localStorage.getItem("tabarak_features");
    if (raw) return { maintenance: false, attendance: false, dark_mode: false, language: false, cash_register: false, customer_turns: false, ...JSON.parse(raw) };
  } catch {}
  return { maintenance: false, attendance: false, dark_mode: false, language: false, cash_register: false, customer_turns: false };
}

function getAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      let changed = false;
      const features = getFeatures();
      const updated = parsed.map((a: Account) => {
        let menus = [...(a.visibleMenus || [])];
        let perms = [...(a.permissions || [])];
        let localChanged = false;

        const hasAccounting = menus.includes("receipt_vouchers");
        if (!hasAccounting) {
          localChanged = true;
          menus = [...menus, "receipt_vouchers", "payment_vouchers", "warehouse_transfers"];
          perms = [...perms, "view_receipt_vouchers", "view_payment_vouchers", "view_warehouse_transfers"];
        }

        if (features.cash_register && !menus.includes("cash_register")) {
          localChanged = true;
          menus = [...menus, "cash_register"];
          perms = [...perms, "view_cash_register"];
        }
        if (!features.cash_register && menus.includes("cash_register")) {
          localChanged = true;
          menus = menus.filter((m) => m !== "cash_register");
          perms = perms.filter((p) => p !== "view_cash_register");
        }

        if (features.maintenance && !menus.includes("maintenance")) {
          localChanged = true;
          menus.push("maintenance");
        }
        if (!features.maintenance && menus.includes("maintenance")) {
          localChanged = true;
          menus = menus.filter((m) => m !== "maintenance");
        }
        if (features.attendance && !menus.includes("attendance")) {
          localChanged = true;
          menus.push("attendance");
        }
        if (!features.attendance && menus.includes("attendance")) {
          localChanged = true;
          menus = menus.filter((m) => m !== "attendance");
        }

        if (localChanged) {
          changed = true;
          return { ...a, visibleMenus: [...new Set(menus)], permissions: [...new Set(perms)] };
        }
        return a;
      });
      if (changed) {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(updated));
        return updated;
      }
      return parsed;
    }
  } catch {}
  const defaults: Account[] = [
    {
      id: "1",
      name: "admin",
      password: "",
      permissions: [
        "view_dashboard",
        "view_inventory",
        "view_warehouses",
        "view_sales",
        "view_purchases",
        "view_suppliers",
        "view_customers",
        "view_employees",
        "view_expenses",
        "view_reports",
        "view_settings",
        "create_sale",
        "edit_sale",
        "delete_sale",
        "create_purchase",
        "edit_purchase",
        "delete_purchase",
        "create_customer",
        "edit_customer",
        "delete_customer",
        "create_employee",
        "edit_employee",
        "delete_employee",
        "manage_accounts",
        "view_receipt_vouchers",
        "view_payment_vouchers",
        "view_warehouse_transfers",
        "view_cash_register",
        "view_audit_log",
      ],
      visibleMenus: [
        "dashboard",
        "inventory",
        "warehouses",
        "sales",
        "purchases",
        "suppliers",
        "customers",
        "employees",
        "expenses",
        "receipt_vouchers",
        "payment_vouchers",
        "warehouse_transfers",
        "cash_register",
        "reports",
        "settings",
        "audit_log",
        "pos",
        "ppos",
      ],
    },
  ];
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(defaults));
  return defaults;
}

function initials(name: string): string {
  const trimmed = (name || "").trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0)).join("").toUpperCase();
}

type Strength = 0 | 1 | 2 | 3;
function passwordStrength(pw: string): Strength {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(3, score) as Strength;
}

const STRENGTH_LABEL: Record<Strength, string> = {
  0: "strengthWeak",
  1: "strengthWeak",
  2: "strengthMedium",
  3: "strengthStrong",
};

function readRemember(): boolean {
  return localStorage.getItem(REMEMBER_KEY) === "1";
}

export function LoginScreen({ onLogin }: { onLogin: (account: Account) => void }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [licenseInfo, setLicenseInfo] = useState<{ expiry_date: string; customer_name: string } | null>(null);
  const [firstRun, setFirstRun] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [adminPass2, setAdminPass2] = useState("");
  const [setupMsg, setSetupMsg] = useState("");
  const [now, setNow] = useState(Date.now());

  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [remember, setRemember] = useState(readRemember);
  const [autoLogin, setAutoLogin] = useState(() => localStorage.getItem(AUTO_LOGIN_KEY) !== null);
  const [appVersion, setAppVersion] = useState("");
  const [loginReady, setLoginReady] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const autoTried = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    api.getLicenseInfo().then(setLicenseInfo).catch(() => {});
    api.isFirstRun().then(setFirstRun).catch(() => {});
    api.getAppVersion().then(setAppVersion).catch(() => {});
  }, []);

  useEffect(() => {
    const pendingRaw = localStorage.getItem("tabarak_pending_account");
    if (pendingRaw) {
      try {
        const pendingAccount = JSON.parse(pendingRaw);
        localStorage.removeItem("tabarak_pending_account");
        onLogin(pendingAccount);
        return;
      } catch (e) {
        console.error("Failed to parse pending account:", e);
        localStorage.removeItem("tabarak_pending_account");
      }
    }
    const accs = getAccounts();
    setAccounts(accs);
    if (accs.length > 0) {
      const lastId = localStorage.getItem(LAST_ACCOUNT_KEY);
      const preferred = lastId && accs.some((a) => a.id === lastId) ? lastId : accs[0].id;
      setSelectedId(preferred);
    }
    setLoginReady(true);
  }, [onLogin]);

  // الدخول التلقائي: يُنفَّذ مرة واحدة بعد تحميل الحسابات والإعدادات
  useEffect(() => {
    if (autoTried.current || !loginReady || firstRun || accounts.length === 0) return;
    if (!autoLogin) return;
    autoTried.current = true;
    try {
      const raw = localStorage.getItem(AUTO_LOGIN_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { id?: string; secret?: string };
      const acc = accounts.find((a) => a.id === saved.id);
      if (!acc || acc.password !== saved.secret) {
        localStorage.removeItem(AUTO_LOGIN_KEY);
        setAutoLogin(false);
        return;
      }
      setSubmitting(true);
      setSelectedId(acc.id);
      const timer = setTimeout(() => onLogin(acc), 650);
      return () => clearTimeout(timer);
    } catch {
      localStorage.removeItem(AUTO_LOGIN_KEY);
      setAutoLogin(false);
    }
  }, [accounts, autoLogin, firstRun, loginReady, onLogin]);

  const triggerShake = () => {
    const el = cardRef.current;
    if (!el || typeof el.animate !== "function") return;
    el.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-8px)" },
        { transform: "translateX(8px)" },
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 380, easing: "ease-in-out" }
    );
  };

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedId) || null,
    [accounts, selectedId]
  );

  const persistSession = (account: Account) => {
    if (remember) {
      localStorage.setItem(LAST_ACCOUNT_KEY, account.id);
      localStorage.setItem(REMEMBER_KEY, "1");
    } else {
      localStorage.removeItem(LAST_ACCOUNT_KEY);
      localStorage.removeItem(REMEMBER_KEY);
      localStorage.removeItem(AUTO_LOGIN_KEY);
      setAutoLogin(false);
    }
    if (remember && autoLogin) {
      localStorage.setItem(AUTO_LOGIN_KEY, JSON.stringify({ id: account.id, secret: account.password }));
    }
  };

  const onCaps = (e: React.KeyboardEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>) => {
    if ("getModifierState" in e && typeof e.getModifierState === "function") {
      setCapsLock(e.getModifierState("CapsLock"));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    const started = Date.now();
    const account = accounts.find((a) => a.id === selectedId);
    let fail = "";
    if (!account) fail = t("chooseAccount");
    else if (account.password !== password) fail = t("loginError");
    const wait = Math.max(0, 420 - (Date.now() - started));
    await new Promise((r) => setTimeout(r, wait));
    if (fail) {
      setSubmitting(false);
      setError(fail);
      triggerShake();
      return;
    }
    persistSession(account!);
    onLogin(account!);
  };

  const handleQuickLogin = async () => {
    if (submitting) return;
    const account = selectedAccount;
    if (!account) {
      setError(t("chooseAccount"));
      triggerShake();
      return;
    }
    setError("");
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 420));
    persistSession(account);
    onLogin(account);
  };

  const toggleRemember = () => {
    const next = !remember;
    setRemember(next);
    if (next) localStorage.setItem(REMEMBER_KEY, "1");
    else {
      localStorage.removeItem(REMEMBER_KEY);
      localStorage.removeItem(LAST_ACCOUNT_KEY);
      localStorage.removeItem(AUTO_LOGIN_KEY);
      setAutoLogin(false);
    }
  };

  const toggleAutoLogin = () => {
    if (!remember) {
      setRemember(true);
      localStorage.setItem(REMEMBER_KEY, "1");
    }
    const next = !autoLogin;
    setAutoLogin(next);
    if (!next) localStorage.removeItem(AUTO_LOGIN_KEY);
  };

  const handleFirstRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupMsg("");
    if (!adminName.trim()) {
      setSetupMsg(t("nameRequired"));
      triggerShake();
      return;
    }
    if (adminPass.length < 6) {
      setSetupMsg(t("passwordTooShort"));
      triggerShake();
      return;
    }
    if (adminPass !== adminPass2) {
      setSetupMsg(t("passwordsNotMatch"));
      triggerShake();
      return;
    }
    setSubmitting(true);
    try {
      await api.initializeAdmin(adminName, adminPass);
      setFirstRun(false);
      // Create default account and log in
      const newAccount: Account = {
        id: "1",
        name: adminName,
        password: adminPass,
        permissions: [
          "view_dashboard", "view_inventory", "view_warehouses", "view_sales",
          "view_purchases", "view_suppliers", "view_customers", "view_employees",
          "view_expenses", "view_reports", "view_settings", "create_sale", "edit_sale",
          "delete_sale", "create_purchase", "edit_purchase", "delete_purchase",
          "create_customer", "edit_customer", "delete_customer", "create_employee",
          "edit_employee", "delete_employee", "manage_accounts",
          "view_receipt_vouchers", "view_payment_vouchers", "view_warehouse_transfers",
          "view_audit_log",
        ],
        visibleMenus: [
          "dashboard", "inventory", "warehouses", "sales", "purchases", "suppliers",
          "customers", "employees", "expenses", "receipt_vouchers", "payment_vouchers",
          "warehouse_transfers", "reports", "settings", "audit_log", "pos", "ppos",
        ],
      };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([newAccount]));
      localStorage.setItem(LAST_ACCOUNT_KEY, newAccount.id);
      onLogin(newAccount);
    } catch (err) {
      setSubmitting(false);
      setSetupMsg(String(err));
      triggerShake();
    }
  };

  const strength = passwordStrength(adminPass);
  const matches = adminPass.length > 0 && adminPass === adminPass2;

  const showAccountGrid = accounts.length > 0 && accounts.length <= 6;

  return (
    <div className="login-screen">
      <aside className="login-brand" aria-hidden="true">
        <div className="login-brand-orb login-brand-orb-1" />
        <div className="login-brand-orb login-brand-orb-2" />
        <div className="login-brand-grid" />
        <div className="login-brand-content">
          <div className="login-brand-logo">
            <img src="/app.png" alt="" className="login-brand-logo-img" />
          </div>
          <h1 className="login-brand-title">{t("appTitle")}</h1>
          <p className="login-brand-sub">{t("appSubtitle")}</p>
          <ul className="login-features">
            <li><span className="login-feature-ico">🧾</span>{t("brandF1")}</li>
            <li><span className="login-feature-ico">📦</span>{t("brandF2")}</li>
            <li><span className="login-feature-ico">📈</span>{t("brandF3")}</li>
            <li><span className="login-feature-ico">🔗</span>{t("brandF4")}</li>
          </ul>
          <div className="login-brand-footer">
            <span>{t("devCredit")}</span>
          </div>
        </div>
      </aside>

      <section className="login-panel">
        <div className="login-card" ref={cardRef}>
          <div className="login-mobile-brand">
            <img src="/app.png" alt="" className="login-mobile-logo" />
            <div>
              <h1>{t("appTitle")}</h1>
              <p>{t("appSubtitle")}</p>
            </div>
          </div>

          {firstRun ? (
            <form onSubmit={handleFirstRun} className="login-form">
              <div className="login-header">
                <span className="login-header-badge">🚀</span>
                <h2>{t("firstRun")}</h2>
                <p>{t("minPassword")}</p>
              </div>

              <div className="form-group">
                <label htmlFor="lr-admin-name">{t("adminName")}</label>
                <div className="login-field">
                  <span className="login-field-ico">👤</span>
                  <input
                    id="lr-admin-name"
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder={t("enterAdminName")}
                    className="login-input"
                    autoFocus
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="lr-admin-pass">{t("adminPassword")}</label>
                <div className="login-field">
                  <span className="login-field-ico">🔒</span>
                  <input
                    id="lr-admin-pass"
                    type={showPassword ? "text" : "password"}
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    onKeyUp={onCaps}
                    onKeyDown={onCaps}
                    onBlur={() => setCapsLock(false)}
                    placeholder={t("minPassword")}
                    className="login-input"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="login-eye"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                    title={showPassword ? t("hidePassword") : t("showPassword")}
                  >
                    {showPassword ? "🙈" : "👁"}
                  </button>
                </div>
                <div className="login-strength" data-level={strength}>
                  <div className="login-strength-bars">
                    <i /><i /><i />
                  </div>
                  <span>{t("passwordStrength")}: {t(STRENGTH_LABEL[strength])}</span>
                </div>
                {capsLock && <div className="login-caps">⇪ {t("capsLockOn")}</div>}
              </div>

              <div className="form-group">
                <label htmlFor="lr-admin-pass2">{t("confirmPassword")}</label>
                <div className="login-field">
                  <span className="login-field-ico">🔐</span>
                  <input
                    id="lr-admin-pass2"
                    type={showPassword ? "text" : "password"}
                    value={adminPass2}
                    onChange={(e) => setAdminPass2(e.target.value)}
                    onKeyUp={onCaps}
                    onKeyDown={onCaps}
                    onBlur={() => setCapsLock(false)}
                    placeholder={t("reenterPassword")}
                    className="login-input"
                    autoComplete="new-password"
                  />
                  {adminPass2.length > 0 && (
                    <span className={`login-match ${matches ? "ok" : "bad"}`}>
                      {matches ? "✓ " : "✕ "}
                      {matches ? t("passwordMatch") : t("passwordMismatch")}
                    </span>
                  )}
                </div>
              </div>

              {setupMsg && <div className="login-error" role="alert">⚠ {setupMsg}</div>}

              <button type="submit" className="login-btn" disabled={submitting} aria-busy={submitting}>
                {submitting ? <><span className="login-spinner" /> {t("loggingIn")}</> : t("setupAccount")}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="login-form">
              <div className="login-header">
                <span className="login-header-badge">👋</span>
                <h2>{t("welcomeBack")}</h2>
                <p>{t("signInSubtitle")}</p>
              </div>

              <div className="form-group">
                <label>{showAccountGrid ? t("yourAccounts") : t("selectAccount")}</label>
                {accounts.length === 0 && (
                  <div className="login-no-accounts">{t("noAccounts")}</div>
                )}
                {showAccountGrid && (
                  <div className="login-accounts" role="radiogroup" aria-label={t("chooseAccountHint")}>
                    {accounts.map((a) => {
                      const selected = a.id === selectedId;
                      const isLast = localStorage.getItem(LAST_ACCOUNT_KEY) === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`login-account ${selected ? "selected" : ""}`}
                          onClick={() => {
                            setSelectedId(a.id);
                            setPassword("");
                            setError("");
                            const el = document.getElementById("login-password") as HTMLInputElement | null;
                            el?.focus();
                          }}
                        >
                          <span className="login-avatar">{initials(a.name)}</span>
                          <span className="login-account-name">{a.name}</span>
                          {isLast && <span className="login-account-last">{t("lastAccount")}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
                {!showAccountGrid && accounts.length > 0 && (
                  <div className="login-field">
                    <span className="login-field-ico">👤</span>
                    <select
                      value={selectedId}
                      onChange={(e) => {
                        setSelectedId(e.target.value);
                        setPassword("");
                        setError("");
                      }}
                      className="login-select"
                      aria-label={t("selectAccount")}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="login-password">{t("password")}</label>
                <div className="login-field">
                  <span className="login-field-ico">🔒</span>
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={onCaps}
                    onKeyDown={onCaps}
                    onBlur={() => setCapsLock(false)}
                    placeholder={t("enterPassword")}
                    className="login-input"
                    autoComplete="current-password"
                    autoFocus={showAccountGrid}
                  />
                  <button
                    type="button"
                    className="login-eye"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                    title={showPassword ? t("hidePassword") : t("showPassword")}
                  >
                    {showPassword ? "🙈" : "👁"}
                  </button>
                </div>
                {capsLock && <div className="login-caps">⇪ {t("capsLockOn")}</div>}
              </div>

              <div className="login-options">
                <label className="login-check">
                  <input type="checkbox" checked={remember} onChange={toggleRemember} />
                  <span className="login-check-box" />
                  <span className="login-check-label">{t("rememberMe")}</span>
                </label>
                <label className="login-check" title={t("autoLoginHint")}>
                  <input type="checkbox" checked={autoLogin} onChange={toggleAutoLogin} disabled={!remember} />
                  <span className="login-check-box" />
                  <span className="login-check-label">{t("autoLogin")}</span>
                </label>
              </div>

              {error && <div className="login-error" role="alert">⚠ {error}</div>}

              <button type="submit" className="login-btn" disabled={submitting} aria-busy={submitting}>
                {submitting ? (
                  <><span className="login-spinner" /> {t("loggingIn")}</>
                ) : (
                  <>🔓 {t("login")}</>
                )}
              </button>

              {remember && autoLogin && selectedAccount && selectedAccount.password === "" && !submitting && (
                <button type="button" className="login-btn ghost" onClick={handleQuickLogin}>
                  ⚡ {t("quickLogin")}
                </button>
              )}

              <p className="login-secure">🛡 {t("secureLogin")}</p>
            </form>
          )}

          {licenseInfo && (() => {
            const raw = licenseInfo.expiry_date;
            const expiry = raw.includes(" ")
              ? new Date(raw.replace(" ", "T"))
              : new Date(raw + "T23:59:59");
            const isLifetime = expiry.getFullYear() >= 2099;
            const diffMs = expiry.getTime() - now;
            const isExpired = diffMs <= 0;
            const absDiffMs = Math.abs(diffMs);
            const days = Math.floor(absDiffMs / (1000 * 60 * 60 * 24));
            const hours = Math.floor((absDiffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((absDiffMs % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((absDiffMs % (1000 * 60)) / 1000);
            const isWarning = !isExpired && days <= 7;
            const parts: string[] = [];
            if (days > 0) parts.push(`${days} ${t("dayUnit")}`);
            if (hours > 0) parts.push(`${hours} ${t("hourUnit")}`);
            if (minutes > 0) parts.push(`${minutes} ${t("minuteUnit")}`);
            if (seconds > 0 || parts.length === 0) parts.push(`${seconds} ${t("secondUnit")}`);
            const timeText = parts.join(" ");
            const dot = isExpired ? "🔴" : isWarning ? "🟡" : "🟢";
            return (
              <div className={`login-license-pill ${isExpired ? "expired" : isWarning ? "warning" : "active"}`}>
                <span className="license-dot">{dot}</span>
                <span className="license-pill-label">
                  {isExpired ? t("licenseExpired") : isWarning ? t("licenseExpiring") : t("licenseActive")}
                </span>
                <span className="license-pill-detail">
                  {isLifetime && t("activatedForever")}
                  {!isLifetime && !isExpired && `${t("expiresIn")} ${timeText}`}
                  {!isLifetime && isExpired && `${t("expiredAgo")} ${timeText}`}
                  <span className="license-pill-date"> • {licenseInfo.expiry_date}</span>
                </span>
              </div>
            );
          })()}

          <div className="login-footer-bar">
            <span className="login-footer-version">
              {t("version")} {appVersion || "—"}
            </span>
            <span className="login-footer-clock">
              {new Date(now).toLocaleTimeString(getLang() === "ar" ? "ar-EG" : "en-GB")}
            </span>
            <button
              type="button"
              className="login-footer-lang"
              title={t("language")}
              onClick={() => {
                setLang(getLang() === "ar" ? "en" : "ar");
                window.location.reload();
              }}
            >
              🌐 {getLang() === "ar" ? "EN" : "ع"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
