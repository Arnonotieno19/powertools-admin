import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/common/StatusBadge";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import PermissionGuard from "@/components/auth/PermissionGuard";
import { wholesaleService } from "@/services/wholesaleService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Forms.module.css";
import orderStyles from "@/styles/Orders.module.css";
export default function WholesaleDetail() {
  const router = useRouter();
  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [action, setAction] = useState(null);
  const [tier, setTier] = useState("STANDARD_WHOLESALE");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    wholesaleService
      .getApplication(router.query.id)
      .then((data) => {
        if (active) {
          if (data) setItem(data);
          else setError("Wholesale application not found.");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.id]);
  async function confirm() {
    setSaving(true);
    const status =
      action === "APPROVE"
        ? "APPROVED"
        : action === "REJECT"
          ? "REJECTED"
          : "SUSPENDED";
    const updated = await wholesaleService.updateStatus(
      item.id,
      status,
      status === "APPROVED" ? tier : null,
    );
    setItem({ ...updated });
    setSaving(false);
    setAction(null);
  }
  return (
    <AdminLayout permission={PERMISSIONS.WHOLESALE_VIEW}>
      <PageHeader
        title={item?.business || "Wholesale application"}
        description="Business identity, expected purchasing and account approval."
      >
        <Button href="/wholesale" variant="outline">
          Back
        </Button>
      </PageHeader>
      {error ? (
        <ErrorState message={error} />
      ) : !item ? (
        <Loader label="Loading application…" />
      ) : (
        <>
          <div className={styles.detailGrid}>
            <section className={styles.panel}>
              <div className={styles.meta}>
                {[
                  ["Business Name", item.business],
                  ["Registration Number", item.registrationNumber],
                  ["KRA PIN", item.kraPin],
                  ["Contact", item.contact],
                  ["Email", item.email],
                  ["Phone", item.phone],
                  ["Location", item.location],
                  ["Expected Purchases", formatCurrency(item.expectedMonthly)],
                  [
                    "Submission Date",
                    new Date(item.submitted).toLocaleString("en-KE"),
                  ],
                  ["Pricing Tier", item.pricingTier || "Not assigned"],
                ].map(([key, value]) => (
                  <div className={styles.metaItem} key={key}>
                    <small>{key}</small>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>
            <aside className={styles.panel}>
              <h3>Application Status</h3>
              <div style={{ margin: "12px 0 20px" }}>
                <StatusBadge status={item.status} />
              </div>
              <h4>Documents</h4>
              <div className={styles.notice} style={{ marginTop: 9 }}>
                Business registration certificate
                <br />
                KRA PIN certificate
                <br />
                Director identification
                <br />
                <small>Document preview will use secure backend URLs.</small>
              </div>
              <PermissionGuard permission={PERMISSIONS.WHOLESALE_APPROVE}>
                <div className={styles.formActions} style={{ marginTop: 18 }}>
                  {item.status !== "APPROVED" && (
                    <Button onClick={() => setAction("APPROVE")}>
                      Approve
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => setAction("REJECT")}>
                    Reject
                  </Button>
                  <Button variant="danger" onClick={() => setAction("SUSPEND")}>
                    Suspend
                  </Button>
                </div>
              </PermissionGuard>
            </aside>
          </div>
          {action && (
            <div className={orderStyles.confirmOverlay}>
              <div
                className={orderStyles.confirm}
                role="dialog"
                aria-modal="true"
              >
                <h3>
                  {action[0] + action.slice(1).toLowerCase()} Wholesale Account
                </h3>
                <p>
                  {action === "APPROVE"
                    ? `Approve ${item.business} for wholesale pricing?`
                    : `Mark ${item.business} as ${action === "REJECT" ? "rejected" : "suspended"}?`}
                </p>
                {action === "APPROVE" && (
                  <div className={styles.field} style={{ marginBottom: 18 }}>
                    <label htmlFor="tier">Initial Pricing Tier</label>
                    <select
                      id="tier"
                      value={tier}
                      onChange={(e) => setTier(e.target.value)}
                    >
                      <option>STANDARD_WHOLESALE</option>
                      <option>BUSINESS_PRO</option>
                    </select>
                  </div>
                )}
                <div className={orderStyles.confirmActions}>
                  <Button variant="outline" onClick={() => setAction(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant={action === "SUSPEND" ? "danger" : "primary"}
                    onClick={confirm}
                    disabled={saving}
                  >
                    {saving ? "Updating…" : "Confirm"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}
