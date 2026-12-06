import { useEffect, useState } from "react";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import Pagination from "@/components/common/Pagination";
import { paymentService } from "@/services/paymentService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Tables.module.css";
export default function Payments() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const load = () =>
    paymentService
      .list({ status, page: page - 1, size: 20 })
      .then(setResult)
      .catch((e) => setError(e.message));
  useEffect(() => {
    let active = true;
    paymentService
      .list({ status, page: page - 1, size: 20 })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [status, page]);
  async function reconcile(id) {
    setBusy(id);
    setError("");
    try {
      await paymentService.reconcile(id);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <AdminLayout permission={PERMISSIONS.PAYMENT_VIEW}>
      <PageHeader
        title="Payments"
        description="Live M-Pesa requests, callback outcomes and transaction reconciliation."
      />
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <select
            className={styles.select}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {["PENDING", "INITIATED", "PAID", "FAILED", "CANCELLED"].map(
              (item) => (
                <option key={item}>{item}</option>
              ),
            )}
          </select>
        </div>
        {error ? <div className={styles.feedback}>{error}</div> : null}
        {!result ? (
          <Loader label="Loading payments…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No payment records" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Phone</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Receipt</th>
                    <th>Daraja Result</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((payment) => (
                    <tr key={payment.id}>
                      <td>
                        <Link href={`/orders/${payment.orderId}`}>
                          <strong>{payment.orderNumber}</strong>
                        </Link>
                      </td>
                      <td>{payment.customer}</td>
                      <td>{payment.phoneNumber}</td>
                      <td>{formatCurrency(payment.amount)}</td>
                      <td>
                        <StatusBadge status={payment.status} />
                      </td>
                      <td>{payment.receipt || "—"}</td>
                      <td>
                        {payment.resultDescription ||
                          "Awaiting provider response"}
                      </td>
                      <td>
                        {payment.checkoutRequestId &&
                        payment.status !== "PAID" ? (
                          <button
                            className={styles.action}
                            disabled={busy === payment.id}
                            onClick={() => reconcile(payment.id)}
                          >
                            {busy === payment.id ? "Checking…" : "Reconcile"}
                          </button>
                        ) : (
                          "—"
                        )}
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
          </>
        )}
      </section>
    </AdminLayout>
  );
}
