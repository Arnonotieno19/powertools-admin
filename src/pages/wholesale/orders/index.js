import { useEffect, useState } from "react";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { orderService } from "@/services/orderService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";

const statuses = ["PENDING_PAYMENT", "PAID", "PROCESSING", "PACKED", "READY_FOR_DISPATCH", "SHIPPED", "DELIVERED", "CANCELLED"];
export default function WholesaleOrders() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { const timer = setTimeout(() => setQuery(search.trim()), 300); return () => clearTimeout(timer); }, [search]);
  useEffect(() => {
    let active = true;
    orderService.getWholesaleOrders({ search: query, status, paymentStatus, from, to, page: page - 1, size })
      .then(data => { if (active) { setResult(data); setError(""); } })
      .catch(err => { if (active) setError(err.message || "Wholesale orders could not be loaded."); });
    return () => { active = false; };
  }, [query, status, paymentStatus, from, to, page, size, retry]);
  function reset() { setSearch(""); setQuery(""); setStatus(""); setPaymentStatus(""); setFrom(""); setTo(""); setPage(1); }
  return <AdminLayout permission={PERMISSIONS.WHOLESALE_ORDER_VIEW}>
    <PageHeader title="Wholesale Orders" description="Review and process wholesale orders. This workspace contains wholesale orders only." />
    <section className={styles.panel}>
      <div className={styles.toolbar}>
        <SearchInput placeholder="Search order, business contact or phone…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select className={styles.select} aria-label="Fulfilment status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">All fulfilment statuses</option>{statuses.map(x => <option key={x}>{x}</option>)}</select>
        <select className={styles.select} aria-label="Payment status" value={paymentStatus} onChange={e => { setPaymentStatus(e.target.value); setPage(1); }}><option value="">All payment statuses</option>{["PENDING", "INITIATED", "PAID", "FAILED", "CANCELLED"].map(x => <option key={x}>{x}</option>)}</select>
        <label className={styles.dateFilter}>From <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }} /></label>
        <label className={styles.dateFilter}>To <input type="date" min={from || undefined} value={to} onChange={e => { setTo(e.target.value); setPage(1); }} /></label>
        <button className={styles.action} type="button" onClick={reset}>Reset filters</button>
      </div>
      {error ? <ErrorState message={error} onRetry={() => setRetry(v => v + 1)} /> : !result ? <Loader label="Loading wholesale orders…" /> : result.content.length === 0 ? <EmptyState title="No wholesale orders found" /> : <>
        <div className={styles.wrap}><table className={styles.table}><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Date</th><th>Payment</th><th>Fulfilment</th><th>Total</th><th>Actions</th></tr></thead><tbody>
          {result.content.map(order => <tr key={order.id}><td><strong>{order.orderNumber}</strong></td><td>{order.customer}<div className={styles.muted}>{order.phone}</div></td><td>{order.items}</td><td>{order.date}</td><td><StatusBadge status={order.paymentStatus} /></td><td><StatusBadge status={order.status} /></td><td>KES {Number(order.total || 0).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</td><td><Link className={`${styles.action} ${styles.viewOrder}`} href={`/wholesale/orders/${order.id}`}>View and process</Link></td></tr>)}
        </tbody></table></div>
        <div className={styles.summary}>{result.totalElements} wholesale orders · Page {result.page + 1} of {result.totalPages}</div>
        <div className={styles.toolbar}><label className={styles.dateFilter}>Rows per page <select className={styles.select} value={size} onChange={e => { setSize(Number(e.target.value)); setPage(1); }}><option>30</option><option>50</option><option>75</option></select></label></div>
        <Pagination page={page} pages={result.totalPages} onChange={setPage} />
      </>}
    </section>
  </AdminLayout>;
}
