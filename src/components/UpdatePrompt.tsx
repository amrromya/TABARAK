import { useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { api } from "../api";
import { t } from "../i18n";
import type { OnlineUpdateInfo } from "../types";
import { Modal } from "./ui";

/** إشعار التحديث بعد تسجيل الدخول: تحديث الآن (مع إعادة تشغيل تلقائية) أو لاحقاً */
export function UpdatePrompt({
  info,
  onDismiss,
}: {
  info: OnlineUpdateInfo;
  onDismiss: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"download" | "install" | null>(null);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const updateNow = async () => {
    if (busy || !info.download_url || !info.file_name) return;
    setBusy(true);
    setError(null);
    setPhase("download");
    setPercent(0);
    let unlisten: (() => void) | null = null;
    try {
      unlisten = await listen<{ percent: number }>("update-download-progress", (e) => {
        setPercent(e.payload.percent || 0);
      });
      const filePath = await api.downloadOnlineUpdate(info.download_url, info.file_name);
      unlisten();
      unlisten = null;
      setPhase("install");
      await api.applyOnlineUpdate(filePath);
      // الخلفية تُثبّت التحديث ثم تُعيد تشغيل البرنامج تلقائياً
    } catch (err) {
      if (unlisten) unlisten();
      setError(String(err));
      setBusy(false);
      setPhase(null);
      setPercent(0);
    }
  };

  return (
    <Modal
      title={`🆕 ${t("updateAvailableTitle")}`}
      onClose={busy ? () => {} : onDismiss}
      closeOnOverlay={false}
      width="500px"
      zIndex={10000}
    >
      <div className="update-prompt">
        <div className="update-version-row">
          <span className="update-version-current">
            {t("currentVersionPrefix")} <b>{info.current_version}</b>
          </span>
          <span className="update-version-arrow">←</span>
          <span className="update-version-new">
            {t("newVersionPrefix")} <b>v{info.latest_version}</b>
          </span>
        </div>

        {info.body && (
          <div className="update-notes">
            <div className="update-notes-title">{t("newVersionAvailable")}</div>
            <div className="update-notes-body">{info.body}</div>
          </div>
        )}

        <p className="update-reopen-note">{t("updateReopenNote")}</p>

        {busy && (
          <div className="update-progress">
            <div className="update-progress-text">
              {phase === "install" ? t("updateRestarting") : `${t("downloadingFile")} ${percent}%`}
            </div>
            <div className="update-progress-track">
              <div
                className="update-progress-fill"
                style={{ width: `${phase === "install" ? 100 : percent}%` }}
              />
            </div>
          </div>
        )}

        {error && <div className="update-error">{error}</div>}

        <div className="form-actions update-actions">
          <button
            type="button"
            className="btn primary"
            disabled={busy || !info.download_url}
            onClick={updateNow}
          >
            {busy ? t("updating") : `⬆️ ${t("updateNow")}`}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={onDismiss}
          >
            {t("updateLater")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
