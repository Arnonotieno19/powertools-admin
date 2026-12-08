import { useEffect, useState } from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/common/StatusBadge";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import SearchInput from "@/components/common/SearchInput";
import Pagination from "@/components/common/Pagination";
import { paymentService } from "@/services/paymentService";
import { PERMISSIONS } from "@/config/permissions";
import { hasPermission } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency } from "@/utils/format";
import { downloadCsv } from "@/utils/csv";
import { fetchAllFiltered, downloadXlsx, downloadPdf, exportMetadata } from "@/utils/dataExport";
import styles from "@/styles/Tables.module.css";
export default function Payments() {
  const user = useAuthStore((state) => state.user);
  const canRecord = hasPermission(user, PERMISSIONS.PAYMENT_RECORD);
  const canVerify = hasPermission(user, PERMISSIONS.PAYMENT_VERIFY);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [size, setSize] = useState(30);
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualBusy, setManualBusy] = useState(false);
  const [manual, setManual] = useState({ orderId: "", method: "MPESA", amount: "", transactionReference: "", paymentDate: new Date().toISOString().slice(0, 16), notes: "" });
  const load = () =>
    paymentService
      .list({ status, search: searchQuery, method, from, to, page: page - 1, size })
      .then((data) => { setResult(data); setError(""); })
      .catch((e) => setError(e.message));
  useEffect(() => {
    const timer = window.setTimeout(() => { setSearchQuery(search.trim()); setPage(1); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let active = true;
    paymentService
      .list({ status, search: searchQuery, method, from, to, page: page - 1, size })
      .then((data) => {
        if (active) { setResult(data); setError(""); }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [status, searchQuery, method, from, to, page, size, retry]);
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
  async function recordManual(event) {
    event.preventDefault();
    if (manualBusy) return;
    setManualBusy(true); setError("");
    try {
      await paymentService.recordManual({ ...manual, orderId: Number(manual.orderId), amount: Number(manual.amount), paymentDate: new Date(manual.paymentDate).toISOString() });
      setManualOpen(false);
      setManual({ orderId: "", method: "MPESA", amount: "", transactionReference: "", paymentDate: new Date().toISOString().slice(0, 16), notes: "" });
      await load();
    } catch (e) { setError(e.message); }
    finally { setManualBusy(false); }
  }
  async function verifyManual(id) {
    setBusy(id); setError("");
    try { await paymentService.verifyManual(id); await load(); }
    catch (e) { setError(e.message); }
    finally { setBusy(null); }
  }
  const exportColumns = [["orderNumber", "Order"], ["customer", "Customer"], ["phoneNumber", "Phone"], ["paymentMethod", "Method"], ["checkoutRequestId", "Provider reference"], ["amount", "Amount KES"], ["status", "Status"], ["receipt", "Receipt"], ["resultDescription", "Provider result"], ["createdAt", "Created"]];
  async function exportAll(format) {
    setExportBusy(true);
    try {
      const filters = { status, search: searchQuery, method, from, to };
      const rows = await fetchAllFiltered(paymentService.list, filters);
      if (!rows.length) return;
      const metadata = exportMetadata(filters);
      if (format === "csv") downloadCsv("wajuzi-payments-filtered.csv", [
      ["Order", "Customer", "Phone", "Method", "Provider reference", "Amount", "Status", "Receipt", "Provider result", "Created"],
      ...rows.map((payment) => [payment.orderNumber, payment.customer, payment.phoneNumber,
        payment.paymentMethod || payment.provider, payment.checkoutRequestId, payment.amount, payment.status,
        payment.receipt, payment.resultDescription, payment.createdAt]),
      ]);
      else if (format === "xlsx") await downloadXlsx("wajuzi-payments-filtered.xlsx", "Payments", exportColumns, rows, metadata);
      else downloadPdf("wajuzi-payments-filtered.pdf", "Payments", exportColumns, rows, metadata);
    } catch (e) { setError(e.message || "The complete filtered payment export failed."); }
    finally { setExportBusy(false); }
  }
  return (
    <AdminLayout permission={PERMISSIONS.PAYMENT_VIEW}>
      <PageHeader
        title="Payments"
        description="Live M-Pesa requests, callback outcomes and transaction reconciliation."
      >{canRecord && <Button onClick={() => setManualOpen(true)}>Record Manual Payment</Button>}<Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("csv")}>{exportBusy ? "Preparing export…" : "Export all filtered CSV"}</Button><Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("xlsx")}>Export XLSX</Button><Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("pdf")}>Export PDF</Button></PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput placeholder="Search order, receipt, transaction or customer…" value={search} onChange={(event) => setSearch(event.target.value)} />
          <select
            className={styles.select}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {["PENDING", "INITIATED", "PENDING_VERIFICATION", "PARTIALLY_PAID", "PAID", "FAILED", "CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED"].map(
              (item) => (
                <option key={item}>{item}</option>
              ),
            )}
          </select>
          <select className={styles.select} aria-label="Payment method" value={method} onChange={(event) => { setMethod(event.target.value); setPage(1); }}><option value="">All payment methods</option><option value="MPESA">M-Pesa</option></select>
          <label className={styles.dateFilter}>From <input type="date" value={from} max={to || undefined} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label>
          <label className={styles.dateFilter}>To <input type="date" value={to} min={from || undefined} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label>
          <button className={styles.action} type="button" onClick={() => { setSearch(""); setSearchQuery(""); setStatus(""); setMethod(""); setFrom(""); setTo(""); setPage(1); }}>Reset filters</button>
        </div>
        {error ? <ErrorState message={error} onRetry={() => setRetry((value) => value + 1)} /> : null}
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
                    <th>Method</th>
                    <th>Provider reference</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Receipt</th>
                    <th>Daraja Result</th>
                    <th>Created</th>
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
                      <td>{payment.paymentMethod || payment.provider || "—"}</td>
                      <td>{payment.checkoutRequestId || payment.transactionReference || "—"}</td>
                      <td>{formatCurrency(payment.amount)}</td>
                      <td>
                        <StatusBadge status={payment.status} />
                      </td>
                      <td>{payment.receipt || "—"}</td>
                      <td>
                        {payment.resultDescription ||
                          "Awaiting provider response"}
                      </td>
                      <td>{payment.createdAt ? new Date(payment.createdAt).toLocaleString("en-KE") : "—"}</td>
                      <td>
                        {payment.provider === "MANUAL" && payment.status === "PENDING_VERIFICATION" && canVerify ? <button className={styles.action} disabled={busy === payment.id} onClick={() => verifyManual(payment.id)}>{busy === payment.id ? "Verifying…" : "Verify payment"}</button> : payment.checkoutRequestId &&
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
            <div className={styles.toolbar}><label className={styles.dateFilter}>Rows per page <select className={styles.select} value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(1); }}><option value={30}>30</option><option value={50}>50</option><option value={75}>75</option></select></label><span>{result.totalElements} transactions</span></div>
          </>
        )}
      </section>
      <Dialog open={manualOpen} onClose={() => !manualBusy && setManualOpen(false)} fullWidth maxWidth="sm" aria-labelledby="record-payment-title">
        <form onSubmit={recordManual}>
          <DialogTitle id="record-payment-title">Record manual payment</DialogTitle>
          <DialogContent sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2, pt: "12px !important" }}>
            <TextField required type="number" label="Order ID" inputProps={{ min: 1, step: 1 }} value={manual.orderId} onChange={(e) => setManual({ ...manual, orderId: e.target.value })} />
            <TextField required select label="Payment method" value={manual.method} onChange={(e) => setManual({ ...manual, method: e.target.value })}>{["MPESA", "BANK_TRANSFER", "CASH", "CARD", "OTHER"].map((method) => <MenuItem key={method} value={method}>{method.replace("_", " ")}</MenuItem>)}</TextField>
            <TextField required type="number" label="Amount received (KES)" inputProps={{ min: 0.01, step: 0.01 }} value={manual.amount} onChange={(e) => setManual({ ...manual, amount: e.target.value })} />
            <TextField required label="Transaction reference" value={manual.transactionReference} onChange={(e) => setManual({ ...manual, transactionReference: e.target.value })} />
            <TextField required type="datetime-local" label="Payment date" InputLabelProps={{ shrink: true }} value={manual.paymentDate} onChange={(e) => setManual({ ...manual, paymentDate: e.target.value })} />
            <TextField label="Notes" multiline maxRows={3} value={manual.notes} onChange={(e) => setManual({ ...manual, notes: e.target.value })} />
          </DialogContent>
          <DialogActions><Button type="button" onClick={() => setManualOpen(false)} disabled={manualBusy}>Cancel</Button><Button type="submit" variant="contained" disabled={manualBusy}>{manualBusy ? "Saving…" : "Record for verification"}</Button></DialogActions>
        </form>
      </Dialog>
    </AdminLayout>
  );
}
