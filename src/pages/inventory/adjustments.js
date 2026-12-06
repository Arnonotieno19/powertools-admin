import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import CatalogPagination from "@/components/common/CatalogPagination";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import usePageSizePreference from "@/hooks/usePageSizePreference";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { inventoryService } from "@/services/inventoryService";
import { warehouseService } from "@/services/warehouseService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/StockAdjustments.module.css";

const TYPES = [
  ["ADD", "Add Stock"],
  ["REMOVE", "Remove Stock"],
  ["DAMAGED", "Mark as Damaged"],
  ["CORRECTION", "Physical Stock Correction"],
  ["RETURNED", "Returned Stock"],
];
const REASONS = [
  "Physical stock count correction",
  "Damaged during handling",
  "Customer return",
  "Internal transfer correction",
  "Manual correction",
  "Other",
];
const fmtDate = (value) => value ? new Date(value).toLocaleString() : "Never adjusted";

export default function Adjustments() {
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [state, setState] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = usePageSizePreference("adjustmentRowsPerPage", 10);
  const [result, setResult] = useState(null);
  const [summary, setSummary] = useState(null);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);
  const [modalError, setModalError] = useState("");
  const [step, setStep] = useState("edit");
  const timer = useRef();
  const request = useRef(0);
  const balanceRequest = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true); setError("");
    const params = { search: search.trim(), warehouse, adjustmentState: state, page, size: pageSize };
    try {
      const [listing, stats] = await Promise.all([
        inventoryService.getAdjustmentInventory(params),
        inventoryService.getAdjustmentSummary({ search: params.search, warehouse, adjustmentState: state }),
      ]);
      if (current === request.current) { setResult(listing); setSummary(stats); setLoading(false); }
    } catch (e) {
      if (current === request.current) { setError(e.message || "Could not load adjustments."); setLoading(false); }
    }
  }, [search, warehouse, state, page, pageSize]);

  useEffect(() => { clearTimeout(timer.current); timer.current = setTimeout(load, search ? 300 : 0); return () => clearTimeout(timer.current); }, [load, search]);
  useEffect(() => {
    let active = true;
    warehouseService.getWarehouses({ page: 0, size: 100, status: "ACTIVE" })
      .then((data) => { if (active) setWarehouses(data.content || []); })
      .catch(() => { if (active) setWarehouses([]); });
    return () => { active = false; };
  }, []);

  const changeFilter = (setter) => (event) => { setter(event.target.value); setPage(0); };
  async function openAdjustment(row) {
    const id = ++balanceRequest.current;
    setModal(row); setStep("edit"); setModalError(""); setNotice("");
    setForm({ adjustmentType: "ADD", quantity: "", reason: REASONS[0], reference: "", notes: "" });
    try {
      const latest = await inventoryService.getInventoryBalance(row.variantId, row.warehouse.id);
      const balance = (latest.content || []).find((item) => item.variantId === row.variantId && item.warehouse.id === row.warehouse.id);
      if (!balance) throw new Error("The latest warehouse balance could not be found. Refresh the listing and retry.");
      if (balanceRequest.current === id) setModal({ ...row, inventory: balance });
    } catch (e) { if (balanceRequest.current === id) setModalError(e.message || "Could not retrieve the latest stock balance."); }
  }
  function closeModal() { balanceRequest.current += 1; setModal(null); }
  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const projected = () => {
    if (!modal?.inventory || !form) return null;
    const b = modal.inventory, q = Number(form.quantity);
    const after = { physical: b.physicalStock, reserved: b.reserved, damaged: b.damaged };
    let errorText = "";
    if (form.quantity === "" || !Number.isSafeInteger(q) || q < 0 || (form.adjustmentType !== "CORRECTION" && q === 0)) errorText = "Enter a valid whole quantity.";
    if (!errorText) {
      if (["ADD", "RETURNED"].includes(form.adjustmentType)) after.physical += q;
      if (form.adjustmentType === "REMOVE") after.physical -= q;
      if (form.adjustmentType === "DAMAGED") after.damaged += q;
      if (form.adjustmentType === "CORRECTION") after.physical = q;
      if (after.physical < 0 || after.physical < after.reserved + after.damaged) errorText = "This adjustment would invalidate reserved or damaged stock.";
      if (form.adjustmentType === "REMOVE" && q > b.available) errorText = `Only ${b.available} available units can be removed.`;
      if (form.adjustmentType === "DAMAGED" && q > b.available) errorText = `Only ${b.available} available units can be marked damaged.`;
      if (form.adjustmentType === "CORRECTION" && q === b.physicalStock) errorText = "Counted stock matches the current physical balance.";
      if (form.reason === "Other" && !form.notes.trim()) errorText = "Add notes when selecting Other.";
    }
    return { errorText, after: { ...after, available: after.physical - after.reserved - after.damaged }, before: { physical: b.physicalStock, reserved: b.reserved, available: b.available, damaged: b.damaged } };
  };
  const preview = projected();
  async function confirm() {
    if (!modal?.inventory || !form || preview?.errorText) return;
    setSaving(true); setModalError("");
    try {
      const quantity = Number(form.quantity);
      const saved = await inventoryService.createAdjustment({
        variantId: modal.variantId, warehouseId: modal.warehouse.id,
        adjustmentType: form.adjustmentType, quantity, reason: form.reason,
        reference: form.reference || null, notes: form.notes || null,
      });
      setModal(null); setNotice(`${saved.adjustmentNumber || "Adjustment"} recorded successfully.`); await load();
    } catch (e) { setModalError(e.message || "Adjustment failed. Your entries are still available to retry."); }
    finally { setSaving(false); }
  }
  const stats = summary || {};
  return <AdminLayout permission={PERMISSIONS.INVENTORY_VIEW}>
    <PageHeader title="Stock Adjustments" description="Review warehouse stock and record auditable corrections and exceptions.">
      <Link className={styles.back} href="/inventory">← Inventory</Link>
    </PageHeader>
    <div className={styles.summary}>
      {[["Stock records", stats.stockRecords], ["Previously adjusted", stats.previouslyAdjusted], ["Adjustment events", stats.adjustmentEvents], ["Records with damage", stats.recordsWithDamage]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{loading && !summary ? "—" : value ?? 0}</strong></div>)}
    </div>
    <section className={styles.panel}>
      <div className={styles.toolbar}>
        <input aria-label="Search products" value={search} onChange={changeFilter(setSearch)} placeholder="Search product, SKU, ID or brand…" />
        <select aria-label="Warehouse" value={warehouse} onChange={changeFilter(setWarehouse)}><option value="">All warehouses</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <select aria-label="Adjustment state" value={state} onChange={changeFilter(setState)}><option value="">All adjustment states</option><option value="yes">Previously adjusted</option><option value="no">Never adjusted</option><option value="damage">Has damaged stock</option></select>
        <button className={styles.neutral} onClick={() => { setSearch(""); setWarehouse(""); setState(""); setPage(0); }}>↻ Reset filters</button>
      </div>
      {notice && <div className={styles.success} role="status">{notice}</div>}
      {error ? <><ErrorState message={error} /><div className={styles.retryRow}><button className={styles.neutral} onClick={load}>↻ Retry</button></div></> : loading && !result ? <Loader label="Loading warehouse inventory…" /> : result?.content?.length ? <>
        <div className={styles.desktopTable}><table><thead><tr><th>Product / SKU</th><th>Warehouse</th><th className={styles.num}>Physical</th><th className={styles.num}>Reserved</th><th className={styles.num}>Available</th><th className={styles.num}>Damaged</th><th className={styles.num}>Adjustments</th><th>Last adjustment</th><th>Actions</th></tr></thead><tbody>{result.content.map((row) => <tr key={row.id}><td><strong>{row.product}</strong><small>{row.sku}</small></td><td>{row.warehouse.name}</td><td className={styles.num}>{row.physicalStock}</td><td className={styles.num}>{row.reserved}</td><td className={styles.num}><strong>{row.available}</strong></td><td className={`${styles.num} ${row.damaged ? styles.danger : ""}`}>{row.damaged}</td><td className={styles.num}>{row.adjustmentCount}</td><td>{row.lastAdjustmentType ? <><strong>{row.lastAdjustmentType.replaceAll("_", " ")}</strong><small>{fmtDate(row.lastAdjustmentAt)}</small></> : "Never adjusted"}</td><td><div className={styles.actions}><PermissionGuard permission={PERMISSIONS.INVENTORY_ADJUST}><button className={styles.orange} onClick={() => openAdjustment(row)}>☷ Adjust Stock</button></PermissionGuard><CatalogActionButton action="movements" href={`/inventory/movements?productId=${row.productId}&warehouseId=${row.warehouse.id}`} /></div></td></tr>)}</tbody></table></div>
        <div className={styles.mobileRows}>{result.content.map((row) => <article key={row.id}><strong>{row.product}</strong><small>{row.sku} · {row.warehouse.name}</small><dl><div><dt>Physical</dt><dd>{row.physicalStock}</dd></div><div><dt>Reserved</dt><dd>{row.reserved}</dd></div><div><dt>Available</dt><dd>{row.available}</dd></div><div><dt>Damaged</dt><dd>{row.damaged}</dd></div><div><dt>Adjustments</dt><dd>{row.adjustmentCount}</dd></div><div><dt>Last adjustment</dt><dd>{row.lastAdjustmentType ? `${row.lastAdjustmentType.replaceAll("_", " ")} · ${fmtDate(row.lastAdjustmentAt)}` : "Never adjusted"}</dd></div></dl><div className={styles.actions}><PermissionGuard permission={PERMISSIONS.INVENTORY_ADJUST}><button className={styles.orange} onClick={() => openAdjustment(row)}>☷ Adjust Stock</button></PermissionGuard><CatalogActionButton action="movements" href={`/inventory/movements?productId=${row.productId}&warehouseId=${row.warehouse.id}`} /></div></article>)}</div>
        <CatalogPagination count={result.totalElements} page={page} rowsPerPage={pageSize} onPageChange={(_, next) => setPage(next)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />
      </> : <div className={styles.empty}>No matching inventory records. Try changing your search or filters.</div>}
    </section>
    {modal && <dialog open className={styles.dialog} aria-labelledby="adjustTitle" onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }} onKeyDown={(e) => { if (e.key === "Escape") closeModal(); }}><div className={styles.modal} role="dialog" aria-modal="true"><div className={styles.modalHead}><div><h2 id="adjustTitle">{step === "edit" ? "Adjust Stock" : "Review Adjustment"}</h2><p>{modal.sku} · {modal.warehouse.name}</p></div><button className={styles.close} aria-label="Close" onClick={closeModal}>×</button></div>
      <div className={styles.modalBody}><strong>{modal.product}</strong>{!modal.inventory ? <div className={styles.loading}>Loading latest warehouse balances…</div> : step === "edit" ? <>
        <div className={styles.balances}>{[["Physical", preview?.before.physical], ["Reserved", preview?.before.reserved], ["Available", preview?.before.available], ["Damaged", preview?.before.damaged]].map(([k, v]) => <div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
        <div className={styles.fields}><label>Adjustment type *<select value={form.adjustmentType} onChange={(e) => updateForm("adjustmentType", e.target.value)}>{TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>{form.adjustmentType === "CORRECTION" ? "Counted physical stock *" : "Quantity *"}<input type="number" min="0" step="1" value={form.quantity} onChange={(e) => updateForm("quantity", e.target.value)} /></label><label>Reason *<select value={form.reason} onChange={(e) => updateForm("reason", e.target.value)}>{REASONS.map((x) => <option key={x}>{x}</option>)}</select></label><label>Reference<input value={form.reference} onChange={(e) => updateForm("reference", e.target.value)} /></label><label className={styles.full}>Notes<textarea value={form.notes} onChange={(e) => updateForm("notes", e.target.value)} /></label></div>
        {preview && <div className={styles.projection}>{preview.errorText || `Projected: Physical ${preview.before.physical} → ${preview.after.physical} · Available ${preview.before.available} → ${preview.after.available} · Damaged ${preview.before.damaged} → ${preview.after.damaged}`}</div>}
      </> : <><p>{TYPES.find(([v]) => v === form.adjustmentType)?.[1]} · {form.reason}</p><p>Quantity: {form.quantity} · Reference: {form.reference || "—"}</p><p>{form.notes || "No notes provided."}</p><table className={styles.balanceTable}><thead><tr><th>Balance</th><th>Before</th><th>After</th></tr></thead><tbody>{[["Physical", preview.before.physical, preview.after.physical], ["Reserved", preview.before.reserved, preview.after.reserved], ["Available", preview.before.available, preview.after.available], ["Damaged", preview.before.damaged, preview.after.damaged]].map(([n, before, after]) => <tr key={n}><td>{n}</td><td>{before}</td><td>{after}</td></tr>)}</tbody></table><div className={styles.projection}>Confirming records an adjustment and a stock movement for this warehouse.</div></>}
      {modalError && <div className={styles.error} role="alert">{modalError}</div>}
      </div><div className={styles.modalFoot}>{step === "review" && <button className={styles.neutral} disabled={saving} onClick={() => setStep("edit")}>← Back</button>}<button className={styles.neutral} disabled={saving} onClick={closeModal}>Cancel</button>{step === "edit" ? <button className={styles.orange} disabled={!modal.inventory || !!preview?.errorText} onClick={() => setStep("review")}>Review Adjustment →</button> : <button className={styles.orange} disabled={saving} onClick={confirm}>{saving ? "Applying…" : "✓ Confirm Adjustment"}</button>}</div></div></dialog>}
  </AdminLayout>;
}
