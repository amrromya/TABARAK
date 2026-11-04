import { useEffect, useState } from "react";
import { LoginScreen } from "./LoginScreen";
import type { Account } from "../types";

const ACCOUNTS_KEY = "tabarak_accounts";

function getAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function AutoLogin({ onLogin }: { onLogin: (account: Account) => void }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const tryAutoLogin = () => {
      try {
        const hash = window.location.hash;
        console.log("AutoLogin hash:", hash);
        if (hash && hash.includes("account=")) {
          const params = new URLSearchParams(hash.substring(1));
          const accountJson = params.get("account");
          console.log("AutoLogin accountJson:", accountJson);
          if (accountJson) {
            const pendingAccount = JSON.parse(accountJson) as Account;
            window.location.hash = "";
            onLogin(pendingAccount);
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.error("Failed to parse account from hash:", e);
      }

      const accounts = getAccounts();
      console.log("AutoLogin fallback accounts:", accounts.length);
      if (accounts.length > 0) {
        onLogin(accounts[0]);
        setLoading(false);
        return;
      }

      setLoading(false);
    };

    const timer = setTimeout(tryAutoLogin, 50);
    return () => clearTimeout(timer);
  }, [onLogin]);

  if (loading) {
    return (
      <div className="splash splash-compact">
        <div className="splash-orb splash-orb-1" />
        <div className="splash-orb splash-orb-2" />
        <div className="splash-inner">
          <div className="splash-logo-wrap">
            <div className="splash-logo-ring" />
            <div className="splash-logo">
              <img src="/app.png" alt="تبارك" className="splash-logo-img" />
            </div>
          </div>
          <div className="splash-progress">
            <div className="splash-progress-bar" />
          </div>
          <p className="splash-status">جاري التحقق…</p>
        </div>
      </div>
    );
  }

  return <LoginScreen onLogin={onLogin} />;
}
