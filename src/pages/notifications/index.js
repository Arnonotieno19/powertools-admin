import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import Button from "@/components/common/Button";
import Pagination from "@/components/common/Pagination";
import { notificationService } from "@/services/notificationService";
import styles from "@/styles/Tables.module.css";

export default function Notifications() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const load = useCallback(() => {
    setError("");
    notificationService.listPage({ page: page - 1, size: 30 }).then(setItems).catch((err) => setError(err.message || "Notifications could not be loaded."));
  }, [page]);
  useEffect(() => {
    let active = true;
    notificationService.listPage({ page: page - 1, size: 30 }).then((data) => { if (active) setItems(data); })
      .catch((err) => { if (active) setError(err.message || "Notifications could not be loaded."); });
    return () => { active = false; };
  }, [page]);

  async function markRead(item) {
    try {
      if (!item.readAt) await notificationService.markRead(item.id);
      setItems((current) => ({ ...current, content: current.content.map((row) => row.id === item.id ? { ...row, readAt: row.readAt || new Date().toISOString() } : row) }));
    } catch (err) { setError(err.message || "Could not update this notification."); }
  }
  async function markAllRead() {
    try {
      await notificationService.markAllRead();
      setItems((current) => ({ ...current, content: current.content.map((row) => ({ ...row, readAt: row.readAt || new Date().toISOString() })) }));
    } catch (err) { setError(err.message || "Could not update notifications."); }
  }

  return (
    <AdminLayout>
      <PageHeader title="Notifications" description="Review operational notifications for your staff account.">
        {items?.page === page - 1 && items.content.some((item) => !item.readAt) && <Button onClick={markAllRead}>Mark all as read</Button>}
      </PageHeader>
      <section className={styles.panel}>
        {error ? <ErrorState message={error} onRetry={load} /> : !items || items.page !== page - 1 ? <Loader label="Loading notifications…" /> : items.content.length === 0 ? <EmptyState title="No notifications yet" /> : (
          <div className={styles.wrap}>
            <table className={styles.table}>
              <thead><tr><th>Status</th><th>Notification</th><th>Details</th><th>Received</th><th>Action</th></tr></thead>
              <tbody>{items.content.map((item) => (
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
        {items?.totalPages > 1 && <Pagination page={page} pages={items.totalPages} onChange={(nextPage) => { setError(""); setPage(nextPage); }} />}
        <p className={styles.summary}><Link href="/orders">Open Orders</Link> to review order-related notifications.</p>
      </section>
    </AdminLayout>
  );
}
