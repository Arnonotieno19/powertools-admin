import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import Pagination from "@/components/common/Pagination";
import { orderService } from "@/services/orderService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
export default function Returns() {
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    let active = true;
    orderService
      .getReturns({ search, status, page: page - 1, size: 10 })
      .then((data) => {
        if (active) setResult(data);
      });
    return () => {
      active = false;
    };
  }, [search, status, page]);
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
    replace(await orderService.updateReturnStatus(selected.id, nextStatus));
  }
  async function refund() {
    replace(await orderService.refundReturn(selected.id));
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
        {!result ? (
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
            {["APPROVED", "REJECTED", "RECEIVED", "INSPECTED", "REPLACED"].map(
              (nextStatus) => (
                <Button
                  key={nextStatus}
                  variant={nextStatus === "REJECTED" ? "danger" : "outline"}
                  onClick={() => update(nextStatus)}
                >
                  {nextStatus.replaceAll("_", " ")}
                </Button>
              ),
            )}
            {selected.status === "INSPECTED" ? (
              <Button onClick={refund}>Send M-Pesa Refund</Button>
            ) : null}
            <Button variant="dark" onClick={() => setSelected(null)}>
              Close
            </Button>
          </div>
        </section>
      )}
    </AdminLayout>
  );
}
