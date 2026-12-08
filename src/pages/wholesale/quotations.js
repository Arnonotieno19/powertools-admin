import { Fragment, useCallback, useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { wholesaleService } from "@/services/wholesaleService";
import { hasPermission, PERMISSIONS } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Tables.module.css";

const transitions = {
  PENDING: ["READY", "CANCELLED"],
  READY: ["CANCELLED", "EXPIRED"],
};

export default function WholesaleQuotations() {
  const user = useAuthStore((state) => state.user);
  const canManage = hasPermission(user, PERMISSIONS.WHOLESALE_APPROVE);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [expanded, setExpanded] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [pending, setPending] = useState(null);
  const [retry, setRetry] = useState(0);
  const refresh = useCallback(() => {
    let active = true;
    wholesaleService.getQuotations({ search: search.trim(), status, page: page - 1, size })
      .then((data) => { if (active) { setResult(data); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message || "Quotations could not be loaded."); });
    return () => { active = false; };
  }, [search, status, page, size]);
  useEffect(() => refresh(), [refresh, retry]);

  async function changeStatus(row, nextStatus) {
    setBusyId(row.id);
    setError("");
    try {
      const updated = await wholesaleService.updateQuotationStatus(row.id, nextStatus);
      setResult((current) => ({ ...current, content: current.content.map((item) => item.id === updated.id ? updated : item) }));
    } catch (requestError) {
      setError(requestError.message || "Quotation status could not be updated.");
    } finally {
      setBusyId(null);
      setPending(null);
    }
  }

  return (
    <AdminLayout permission={PERMISSIONS.WHOLESALE_VIEW}>
      <PageHeader title="Wholesale Quotations" description="Review quotation requests and manage valid quotation status transitions." />
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput placeholder="Search quotation, business, contact or email…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          <select className={styles.select} aria-label="Quotation status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            {["PENDING", "READY", "ACCEPTED", "EXPIRED", "CANCELLED"].map((value) => <option key={value}>{value}</option>)}
          </select>
          <button type="button" className={styles.action} onClick={() => { setSearch(""); setStatus(""); setPage(1); }}>Reset filters</button>
        </div>
        {error ? <ErrorState message={error} onRetry={() => setRetry((current) => current + 1)} /> : !result ? <Loader label="Loading quotations…" /> : !result.content.length ? <EmptyState title="No quotations found" /> : <>
          <div className={styles.wrap}>
            <table className={styles.table}>
              <thead><tr><th>Quotation</th><th>Business</th><th>Contact</th><th>Created</th><th>Valid until</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{result.content.map((quote) => <Fragment key={quote.id}>
                <tr key={quote.id}>
                  <td><strong>{quote.quotationNumber}</strong></td><td>{quote.businessName}</td><td>{quote.contactName}<div className={styles.muted}>{quote.email}</div></td>
                  <td>{quote.createdAt ? new Date(quote.createdAt).toLocaleDateString("en-KE") : "—"}</td><td>{quote.validUntil || "—"}</td><td>{formatCurrency(quote.total)}</td><td><StatusBadge status={quote.status} /></td>
                  <td><div className={styles.actions}><button type="button" className={styles.action} aria-expanded={expanded === quote.id} onClick={() => setExpanded(expanded === quote.id ? null : quote.id)}>{expanded === quote.id ? "Hide items" : "View items"}</button>{canManage && (transitions[quote.status] || []).map((next) => <button key={next} type="button" className={styles.action} disabled={busyId === quote.id} onClick={() => setPending({ quote, next })}>{next === "READY" ? "Issue" : next === "CANCELLED" ? "Cancel" : "Mark expired"}</button>)}</div></td>
                </tr>
                {expanded === quote.id && <tr key={`${quote.id}-items`}><td colSpan={8}><strong>Requested items</strong>{quote.notes && <p>{quote.notes}</p>}<div className={styles.wrap}><table className={styles.table}><thead><tr><th>Product</th><th>SKU</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{(quote.items || []).map((item) => <tr key={`${quote.id}-${item.variantId}`}><td>{item.name}</td><td>{item.sku}</td><td>{item.quantity}</td><td>{formatCurrency(item.unitPrice)}</td><td>{formatCurrency(item.lineTotal)}</td></tr>)}</tbody></table></div></td></tr>}
              </Fragment>)}</tbody>
            </table>
          </div>
          <div className={styles.summary}>{result.totalElements} quotations · Page {result.page + 1} of {result.totalPages}</div>
          <div className={styles.toolbar}><label className={styles.dateFilter}>Rows per page <select className={styles.select} value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(1); }}>{[30, 50, 75].map((value) => <option key={value}>{value}</option>)}</select></label></div>
          <Pagination page={page} pages={result.totalPages} onChange={setPage} />
        </>}
      </section>
      <ConfirmDialog open={Boolean(pending)} title={pending?.next === "READY" ? "Issue quotation" : pending?.next === "CANCELLED" ? "Cancel quotation" : "Mark quotation expired"} message={pending?.next === "READY" ? `Issue ${pending?.quote.quotationNumber} to ${pending?.quote.businessName}? The customer will be notified.` : `Change ${pending?.quote.quotationNumber} to ${pending?.next}?`} confirmLabel={pending?.next === "READY" ? "Issue quotation" : "Confirm"} variant={pending?.next === "CANCELLED" ? "danger" : "primary"} busy={busyId === pending?.quote.id} onCancel={() => setPending(null)} onConfirm={() => changeStatus(pending.quote, pending.next)} />
    </AdminLayout>
  );
}
