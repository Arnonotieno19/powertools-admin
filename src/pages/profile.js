import { useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import { ROLE_LABELS } from "@/config/roles";
import styles from "@/styles/Forms.module.css";

export default function Profile() {
  const user = useAuthStore((state) => state.user);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  async function requestPasswordChange() {
    setBusy(true); setError(""); setFeedback("");
    try {
      const response = await authService.forgotPassword(user?.email);
      setFeedback(response.message || "Password reset instructions were sent if the account exists.");
    } catch (err) { setError(err.message || "Password reset could not be requested."); }
    finally { setBusy(false); }
  }
  return (
    <AdminLayout>
      <PageHeader title="My Profile" description="View your staff account details and manage your password." />
      <section className={styles.panel}>
        <div className={styles.detailGrid}>
          <div className={styles.metaItem}><small>Name</small><strong>{user?.firstName} {user?.lastName}</strong></div>
          <div className={styles.metaItem}><small>Email</small><strong>{user?.email || "—"}</strong></div>
          <div className={styles.metaItem}><small>Role</small><strong>{ROLE_LABELS[user?.role] || user?.role || "—"}</strong></div>
          <div className={styles.metaItem}><small>Account status</small><strong>{user?.status || "Active"}</strong></div>
          <div className={styles.wide}><h2>Change password</h2><p>We will send a time-limited password reset link to your staff email address.</p><Button onClick={requestPasswordChange} disabled={busy || !user?.email}>{busy ? "Sending…" : "Send password reset link"}</Button></div>
          {feedback && <div className={styles.success} role="status">{feedback}</div>}
          {error && <div className={styles.danger} role="alert">{error}</div>}
        </div>
      </section>
    </AdminLayout>
  );
}
