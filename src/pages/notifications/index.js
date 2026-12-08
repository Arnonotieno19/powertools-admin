import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import Button from "@/components/common/Button";
import { notificationService } from "@/services/notificationService";
import styles from "@/styles/Tables.module.css";

export default function Notifications() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    notificationService.list().then(setItems).catch((err) => setError(err.message || "Notifications could not be loaded."));
  }, []);
  useEffect(() => {
    let active = true;
    notificationService.list().then((data) => { if (active) setItems(data); })
      .catch((err) => { if (active) setError(err.message || "Notifications could not be loaded."); });
    return () => { active = false; };
  }, []);

  async function markRead(item) {
    try {
      if (!item.readAt) await notificationService.markRead(item.id);
      setItems((current) => current.map((row) => row.id === item.id ? { ...row, readAt: row.readAt || new Date().toISOString() } : row));
    } catch (err) { setError(err.message || "Could not update this notification."); }
  }
  async function markAllRead() {
    try {
      await notificationService.markAllRead();
      setItems((current) => current.map((row) => ({ ...row, readAt: row.readAt || new Date().toISOString() })));
    } catch (err) { setError(err.message || "Could not update notifications."); }
  }

  return (
    <AdminLayout>
      <PageHeader title="Notifications" description="Review operational notifications for your staff account.">
        {items?.some((item) => !item.readAt) && <Button onClick={markAllRead}>Mark all as read</Button>}
      </PageHeader>
      <section className={styles.panel}>
        {error ? <ErrorState message={error} onRetry={load} /> : !items ? <Loader label="Loading notifications…" /> : items.length === 0 ? <EmptyState title="No notifications yet" /> : (
          <div className={styles.wrap}>
            <table className={styles.table}>
              <thead><tr><th>Status</th><th>Notification</th><th>Details</th><th>Received</th><th>Action</th></tr></thead>
              <tbody>{items.map((item) => (
                <tr key={item.id}>
                  <td>{item.readAt ? "Read" : <strong>Unread</strong>}</td>
                  <td><strong>{item.title}</strong></td>
                  <td>{item.message}</td>
                  <td>{new Date(item.createdAt).toLocaleString("en-KE")}</td>
                  <td><button className={styles.action} type="button" onClick={() => markRead(item)} disabled={Boolean(item.readAt)}>{item.readAt ? "Read" : "Mark read"}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <p className={styles.summary}><Link href="/orders">Open Orders</Link> to review order-related notifications.</p>
      </section>
    </AdminLayout>
  );
}
