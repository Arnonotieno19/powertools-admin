import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { settingsService } from "@/services/settingsService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Settings.module.css";
const tabs = [
  "Business",
  "Commerce",
  "Inventory",
  "Orders",
  "Payments",
  "Notifications",
  "Integrations",
  "Security",
];
const titles = {
  defaultVat: "Default VAT (%)",
  retailPricingEnabled: "Retail Pricing Enabled",
  wholesaleEnabled: "Wholesale Enabled",
  reviewsEnabled: "Reviews Enabled",
  wishlistEnabled: "Wishlist Enabled",
  allowBackorders: "Allow Backorders",
  defaultReorderLevel: "Default Reorder Level",
  allowNegativeStock: "Allow Negative Stock",
  stockReservationTimeout: "Stock Reservation Timeout (minutes)",
  requireAdjustmentReason: "Require Adjustment Reason",
  requireGrnReference: "Require GRN Reference",
  orderNumberPrefix: "Order Number Prefix",
  autoConfirmPaidOrders: "Auto Confirm Paid Orders",
  allowCustomerCancellation: "Allow Customer Cancellation",
  cancellationWindow: "Cancellation Window (minutes)",
  requireDispatchConfirmation: "Require Dispatch Confirmation",
  mpesaEnabled: "M-Pesa Enabled",
  requireStrongPasswords: "Require Strong Passwords",
  requirePasswordChangeForNewStaff: "Require Password Change for New Staff",
  loginAttemptLimit: "Login Attempt Limit",
  auditLoggingEnabled: "Audit Logging Enabled",
  sessionTimeout: "Session Timeout (minutes)",
};
const title = (key) =>
  titles[key] ||
  key
    .replaceAll(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase());
export default function Settings() {
  const [active, setActive] = useState("Business");
  const [settings, setSettings] = useState(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const readOnlySection = active === "Payments" || active === "Integrations";
  useEffect(() => {
    let active = true;
    settingsService.getSettings().then((data) => { if (active) { setSettings(data); setError(""); } }).catch((requestError) => { if (active) setError(requestError.message || "Settings could not be loaded."); });
    return () => { active = false; };
  }, [loadAttempt]);
  function change(key, value) {
    setSaved("");
    setSettings((current) => ({
      ...current,
      [active]: { ...current[active], [key]: value },
    }));
  }
  async function save() {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const updated = await settingsService.updateSettings({ [active]: settings[active] });
      setSettings(updated);
      setSaved(`${active} settings saved.`);
    } catch (requestError) {
      setError(requestError.message || `${active} settings could not be saved. Your changes are still on this page.`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminLayout permission={PERMISSIONS.SETTINGS_MANAGE}>
      <PageHeader
        title="System Settings"
        description="Manage supported operational defaults. Backend-owned secrets are never stored here."
      >
        <Button onClick={save} disabled={!settings || busy || readOnlySection}>
          {busy ? "Saving…" : "Save Changes"}
        </Button>
      </PageHeader>
      <nav className={styles.tabs}>
        {tabs.map((tab) => (
          <button
            key={tab}
            className={`${styles.tab} ${active === tab ? styles.active : ""}`}
            onClick={() => {
              setActive(tab);
              setSaved("");
            }}
          >
            {tab}
          </button>
        ))}
      </nav>
      {error && !settings ? (
        <ErrorState message={error} onRetry={() => setLoadAttempt((attempt) => attempt + 1)} />
      ) : !settings ? (
        <Loader label="Loading settings…" />
      ) : (
        <section className={styles.panel}>
          {error && <div className={styles.failure} role="alert">{error}</div>}
          {saved && <div className={styles.success}>{saved}</div>}
          {active === "Payments" && (
            <div className={styles.notice}>
              Sensitive payment credentials will be configured securely on the
              backend. Masked values below are status placeholders only.
            </div>
          )}
          {readOnlySection && <div className={styles.notice}>This section is read-only. Configure these integrations through the protected production environment settings.</div>}
          {active === "Integrations" ? (
            <IntegrationSettings values={settings.Integrations} />
          ) : (
            <div className={styles.grid}>
              {Object.entries(settings[active]).map(([key, value]) =>
                Array.isArray(value) ? (
                  <fieldset className={styles.channels} key={key}>
                    <legend>{title(key)}</legend>
                    {["Email", "SMS", "WhatsApp"].map((channel) => (
                      <label key={channel}>
                        <input
                          type="checkbox"
                          checked={value.includes(channel)}
                          onChange={(event) =>
                            change(
                              key,
                              event.target.checked
                                ? [...value, channel]
                                : value.filter((item) => item !== channel),
                            )
                          }
                        />
                        {channel}
                      </label>
                    ))}
                  </fieldset>
                ) : typeof value === "boolean" ? (
                  <label className={styles.toggle} key={key}>
                    <span>
                      <strong>{title(key)}</strong>
                      <small>{value ? "Enabled" : "Disabled"}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={value}
                      onChange={(event) => change(key, event.target.checked)}
                    />
                  </label>
                ) : (
                  <label className={styles.field} key={key}>
                    <span>{title(key)}</span>
                    {key === "country" ||
                    key === "currency" ||
                    key === "timezone" ||
                    key === "environment" ? (
                      <select
                        value={value}
                        onChange={(event) => change(key, event.target.value)}
                      >
                        {(key === "country"
                          ? ["Kenya"]
                          : key === "currency"
                            ? ["KES"]
                            : key === "timezone"
                              ? ["Africa/Nairobi"]
                              : ["Sandbox", "Production"]
                        ).map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={typeof value === "number" ? "number" : "text"}
                        value={value}
                        readOnly={key === "shortcode" || key === "callbackUrl"}
                        onChange={(event) =>
                          change(
                            key,
                            typeof value === "number"
                              ? Number(event.target.value)
                              : event.target.value,
                          )
                        }
                      />
                    )}
                  </label>
                ),
              )}
            </div>
          )}
        </section>
      )}
    </AdminLayout>
  );
}
function IntegrationSettings({ values }) {
  return (
    <div className={styles.integrationGrid}>
      {Object.entries(values).map(([name, status]) => (
        <article key={name}>
          <div>
            <strong>{name}</strong>
            <small>Backend integration</small>
          </div>
          <span
            className={
              status === "Configured" ? styles.configured : styles.notConfigured
            }
          >
            {status}
          </span>
        </article>
      ))}
    </div>
  );
}
