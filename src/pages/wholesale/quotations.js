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
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import { productService } from "@/services/productService";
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
  const [emailQuote, setEmailQuote] = useState(null);
  const [recipients, setRecipients] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [productMatches, setProductMatches] = useState([]);
  const [draftItems, setDraftItems] = useState([]);
  const [draftNotes, setDraftNotes] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [emailHistory, setEmailHistory] = useState([]);
  const [historyFor, setHistoryFor] = useState(null);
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

  async function sendQuotation() {
    if (!emailQuote || emailBusy) return;
    const addresses = recipients.split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean);
    if (!addresses.length || addresses.some((value) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      setError("Enter one or more valid recipient email addresses.");
      return;
    }
    setEmailBusy(true); setError("");
    try {
      const response = await wholesaleService.sendQuotation(emailQuote.id, { recipients: addresses });
      const failed = (response || []).filter((item) => item.submissionStatus !== "SUBMITTED");
      setEmailQuote(null);
      if (failed.length) setError(`Email submission failed for ${failed.length} recipient(s).`);
    } catch (requestError) { setError(requestError.message || "Quotation email could not be submitted."); }
    finally { setEmailBusy(false); }
  }

  async function openCreate() {
    setCreateOpen(true);
    try {
      const page = await wholesaleService.getApplications({ page: 0, size: 75 });
      setAccounts((page.content || []).filter((item) => item.status !== "SUSPENDED" && item.status !== "REJECTED"));
    } catch (requestError) { setError(requestError.message); }
  }
  async function findProducts(value) {
    setProductSearch(value);
    if (!value.trim()) { setProductMatches([]); return; }
    try {
      const page = await productService.getProducts({ search: value.trim(), status: "ACTIVE", page: 0, size: 20 });
      setProductMatches((page.content || []).filter((item) => item.wholesaleEnabled && Number(item.wholesaleBasePrice) > 0));
    } catch (requestError) { setError(requestError.message); }
  }
  async function createQuotation() {
    if (!accountId || !draftItems.length || createBusy) return;
    setCreateBusy(true);
    try {
      await wholesaleService.createQuotation({ applicationId: Number(accountId), notes: draftNotes, items: draftItems.map(({ variantId, quantity }) => ({ variantId, quantity: Number(quantity) })) });
      setCreateOpen(false); setDraftItems([]); setDraftNotes(""); setAccountId("");
      const data = await wholesaleService.getQuotations({ search: search.trim(), status, page: page - 1, size });
      setResult(data);
    } catch (requestError) { setError(requestError.message || "Quotation could not be created."); }
    finally { setCreateBusy(false); }
  }
  async function toggleEmailHistory(quote) {
    if (historyFor === quote.id) { setHistoryFor(null); return; }
    try { setEmailHistory(await wholesaleService.getQuotationEmailHistory(quote.id)); setHistoryFor(quote.id); }
    catch (requestError) { setError(requestError.message || "Email history could not be loaded."); }
  }

  return (
    <AdminLayout permission={PERMISSIONS.WHOLESALE_VIEW}>
      <PageHeader title="Wholesale Quotations" description="Review quotation requests and manage valid quotation status transitions.">{canManage && <Button variant="contained" onClick={openCreate}>Generate Quotation</Button>}</PageHeader>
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
                  <td><div className={styles.actions}><button type="button" className={styles.action} aria-expanded={expanded === quote.id} onClick={() => setExpanded(expanded === quote.id ? null : quote.id)}>{expanded === quote.id ? "Hide items" : "View items"}</button><button type="button" className={styles.action} onClick={() => wholesaleService.downloadQuotation(quote.id, quote.quotationNumber).catch((err) => setError(err.message))}>Download PDF</button><button type="button" className={styles.action} onClick={() => toggleEmailHistory(quote)}>{historyFor === quote.id ? "Hide email history" : "Email history"}</button>{canManage && <button type="button" className={styles.action} onClick={() => { setEmailQuote(quote); setRecipients(quote.email || ""); }}>Send quotation</button>}{canManage && (transitions[quote.status] || []).map((next) => <button key={next} type="button" className={styles.action} disabled={busyId === quote.id} onClick={() => setPending({ quote, next })}>{next === "READY" ? "Issue" : next === "CANCELLED" ? "Cancel" : "Mark expired"}</button>)}</div></td>
                </tr>
                {expanded === quote.id && <tr key={`${quote.id}-items`}><td colSpan={8}><strong>Requested items</strong>{quote.notes && <p>{quote.notes}</p>}<div className={styles.wrap}><table className={styles.table}><thead><tr><th>Product</th><th>SKU</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{(quote.items || []).map((item) => <tr key={`${quote.id}-${item.variantId}`}><td>{item.name}</td><td>{item.sku}</td><td>{item.quantity}</td><td>{formatCurrency(item.unitPrice)}</td><td>{formatCurrency(item.lineTotal)}</td></tr>)}</tbody></table></div></td></tr>}
                {historyFor === quote.id && <tr key={`${quote.id}-email-history`}><td colSpan={8}><strong>Email submission history</strong><ul>{emailHistory.map((entry, index) => <li key={index}>{entry.recipient} · {entry.submissionStatus} · {entry.submittedAt ? new Date(entry.submittedAt).toLocaleString("en-KE") : ""}{entry.failureReason ? " · " + entry.failureReason : ""}</li>)}</ul></td></tr>}
              </Fragment>)}</tbody>
            </table>
          </div>
          <div className={styles.summary}>{result.totalElements} quotations · Page {result.page + 1} of {result.totalPages}</div>
          <div className={styles.toolbar}><label className={styles.dateFilter}>Rows per page <select className={styles.select} value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(1); }}>{[30, 50, 75].map((value) => <option key={value}>{value}</option>)}</select></label></div>
          <Pagination page={page} pages={result.totalPages} onChange={setPage} />
        </>}
      </section>
      <ConfirmDialog open={Boolean(pending)} title={pending?.next === "READY" ? "Issue quotation" : pending?.next === "CANCELLED" ? "Cancel quotation" : "Mark quotation expired"} message={pending?.next === "READY" ? `Issue ${pending?.quote.quotationNumber} to ${pending?.quote.businessName}? The customer will be notified.` : `Change ${pending?.quote.quotationNumber} to ${pending?.next}?`} confirmLabel={pending?.next === "READY" ? "Issue quotation" : "Confirm"} variant={pending?.next === "CANCELLED" ? "danger" : "primary"} busy={busyId === pending?.quote.id} onCancel={() => setPending(null)} onConfirm={() => changeStatus(pending.quote, pending.next)} />
      <Dialog open={Boolean(emailQuote)} onClose={() => !emailBusy && setEmailQuote(null)} fullWidth maxWidth="sm" aria-labelledby="admin-quotation-email-title">
        <DialogTitle id="admin-quotation-email-title">Send quotation {emailQuote?.quotationNumber}</DialogTitle>
        <DialogContent><TextField fullWidth multiline minRows={3} label="Recipient addresses" helperText="Separate recipients with commas, spaces, or semicolons. Each recipient receives an individual email." value={recipients} onChange={(event) => setRecipients(event.target.value)} /><p>The generated PDF will be attached. SMTP submission is not proof of recipient inbox delivery.</p></DialogContent>
        <DialogActions><Button onClick={() => setEmailQuote(null)} disabled={emailBusy}>Cancel</Button><Button onClick={sendQuotation} variant="contained" disabled={emailBusy}>{emailBusy ? "Sending…" : "Send quotation"}</Button></DialogActions>
      </Dialog>
      <Dialog open={createOpen} onClose={() => !createBusy && setCreateOpen(false)} fullWidth maxWidth="md" aria-labelledby="admin-quotation-create-title">
        <DialogTitle id="admin-quotation-create-title">Generate quotation</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px !important" }}>
          <TextField select fullWidth label="Wholesale customer" value={accountId} onChange={(event) => setAccountId(event.target.value)}>{accounts.map((account) => <MenuItem key={account.id} value={account.id}>{account.businessName || account.business} · {account.contactName || account.contact}</MenuItem>)}</TextField>
          <TextField fullWidth label="Find wholesale products" value={productSearch} onChange={(event) => findProducts(event.target.value)} />
          {productMatches.map((product) => <Button key={product.variantId} onClick={() => { setDraftItems((rows) => rows.some((row) => row.variantId === product.variantId) ? rows : [...rows, { ...product, quantity: Math.max(1, product.minimumWholesaleQuantity || 1) }]); setProductMatches([]); setProductSearch(""); }}>{product.name} · {product.sku} · MOQ {product.minimumWholesaleQuantity || "—"}</Button>)}
          {draftItems.map((item) => <div key={item.variantId} className={styles.toolbar}><strong>{item.name} · {item.sku}</strong><TextField type="number" label="Quantity" inputProps={{ min: item.minimumWholesaleQuantity || 1, step: 1 }} value={item.quantity} onChange={(event) => setDraftItems((rows) => rows.map((row) => row.variantId === item.variantId ? { ...row, quantity: Number(event.target.value) } : row))} /><Button onClick={() => setDraftItems((rows) => rows.filter((row) => row.variantId !== item.variantId))}>Remove</Button></div>)}
          <TextField fullWidth multiline minRows={2} label="Quotation notes" value={draftNotes} onChange={(event) => setDraftNotes(event.target.value)} />
        </DialogContent>
        <DialogActions><Button onClick={() => setCreateOpen(false)} disabled={createBusy}>Cancel</Button><Button onClick={createQuotation} variant="contained" disabled={!accountId || !draftItems.length || createBusy}>{createBusy ? "Generating…" : "Generate quotation"}</Button></DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
