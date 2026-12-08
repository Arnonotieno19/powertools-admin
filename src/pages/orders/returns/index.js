import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import Pagination from "@/components/common/Pagination";
import PageSizeControl from "@/components/common/PageSizeControl";
import ErrorState from "@/components/common/ErrorState";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { orderService } from "@/services/orderService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
const transitions = { REQUESTED: ["APPROVED", "REJECTED"], APPROVED: ["RECEIVED"], RECEIVED: ["INSPECTED", "REJECTED"], INSPECTED: ["REPLACED"] };
export default function Returns() {
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [refundConfirm, setRefundConfirm] = useState(false);
  useEffect(() => {
    let active = true;
    orderService
      .getReturns({ search, status, page: page - 1, size })
      .then((data) => {
        if (active) { setResult(data); setError(""); }
      }).catch((requestError) => { if (active) setError(requestError.message || "Returns could not be loaded."); });
    return () => {
      active = false;
    };
  }, [search, status, page, size, retry]);
  const replace = (item) => {
    setResult((current) => ({
      ...current,
      content: current.content.map((entry) =>
        entry.id === item.id ? item : entry,
      ),
    }));
    setSelected(item);
  };
  async function update(nextStatus) {
    setBusy(true); setError("");
    try { replace(await orderService.updateReturnStatus(selected.id, nextStatus)); }
    catch (requestError) { setError(requestError.message || "The return status could not be updated."); }
    finally { setBusy(false); }
  }
  async function refund() {
    setBusy(true); setError("");
    try { replace(await orderService.refundReturn(selected.id)); setRefundConfirm(false); }
    catch (requestError) { setError(requestError.message || "The refund could not be submitted."); }
    finally { setBusy(false); }
  }
  return (
    <AdminLayout permission={PERMISSIONS.ORDER_VIEW}>
      <PageHeader
        title="Returns"
        description="Review returns, inspect received goods, issue replacements and process M-Pesa refunds."
      />
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            placeholder="Search order, customer or product..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            className={styles.select}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {[
              "REQUESTED",
              "APPROVED",
              "REJECTED",
              "RECEIVED",
              "INSPECTED",
              "REPLACED",
              "REFUND_PENDING",
              "REFUNDED",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        {error && !selected ? <ErrorState message={error} onRetry={() => setRetry((value) => value + 1)} /> : !result ? (
          <Loader label="Loading returns…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No return requests" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Reason</th>
                    <th>Requested Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.orderNumber}</strong>
                      </td>
                      <td>{item.customer}</td>
                      <td>{item.product}</td>
                      <td>{item.reason}</td>
                      <td>{item.requestedDate}</td>
                      <td>
                        <StatusBadge status={item.status} />
                      </td>
                      <td>
                        <button
                          className={styles.action}
                          onClick={() => setSelected(item)}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pages={result.totalPages}
              onChange={setPage}
            />
            <PageSizeControl value={size} onChange={(next) => { setSize(next); setPage(1); }} />
          </>
        )}
      </section>
      {selected && (
        <section
          style={{
            marginTop: 18,
            background: "#fff",
            border: "1px solid var(--border)",
            padding: 18,
          }}
        >
          <h3>Review {selected.orderNumber}</h3>
          <p style={{ color: "var(--muted)", margin: "6px 0 14px" }}>
            {selected.reason}. Current status:{" "}
            {selected.status.replaceAll("_", " ")}.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(transitions[selected.status] || []).map(
              (nextStatus) => (
                <Button
                  key={nextStatus}
                  variant={nextStatus === "REJECTED" ? "danger" : "outline"}
                  disabled={busy}
                  onClick={() => update(nextStatus)}
                >
                  {nextStatus.replaceAll("_", " ")}
                </Button>
              ),
            )}
            {["INSPECTED", "REFUND_PENDING"].includes(selected.status) ? (
              <Button onClick={() => setRefundConfirm(true)} disabled={busy}>{selected.status === "REFUND_PENDING" ? "Retry M-Pesa Refund" : "Send M-Pesa Refund"}</Button>
            ) : null}
            <Button variant="dark" onClick={() => setSelected(null)}>
              Close
            </Button>
          </div>
        </section>
      )}
      {error && selected && <div role="alert" className={styles.errorFeedback}>{error}</div>}
      <ConfirmDialog open={refundConfirm} title="Submit M-Pesa refund" message={`Send the eligible refund for ${selected?.orderNumber}? The amount is based on the recorded order item price and returned quantity.`} confirmLabel="Send refund" variant="primary" busy={busy} onCancel={() => setRefundConfirm(false)} onConfirm={refund} />
    </AdminLayout>
  );
}
