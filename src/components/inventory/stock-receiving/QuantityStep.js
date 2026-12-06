import { useMemo, useState } from "react";
import Image from "next/image";
import Button from "@/components/common/Button";
import styles from "@/styles/StockWizard.module.css";

const money = (value) => `KES ${(Number.isFinite(value) ? value : 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function QuantityStep({ items, onUpdate, canInputCost, canOverride, overrideConfirmed, onOverride, error, onBack, onContinue }) {
  const [expanded, setExpanded] = useState(() => Object.fromEntries(items
    .filter((item) => Number(item.damagedQuantity) > 0 || Number(item.rejectedQuantity) > 0)
    .map((item) => [String(item.variantId), true])));
  const totals = useMemo(() => items.reduce((sum, item) => {
    const delivered = Number(item.quantity) || 0;
    const damaged = Number(item.damagedQuantity) || 0;
    const rejected = Number(item.rejectedQuantity) || 0;
    const accepted = Math.max(0, delivered - rejected);
    const good = Math.max(0, delivered - damaged - rejected);
    const cost = Number(item.unitCost);
    sum.delivered += delivered;
    sum.accepted += accepted;
    sum.good += good;
    sum.damaged += damaged;
    sum.rejected += rejected;
    if (Number.isFinite(cost)) sum.cost += accepted * cost;
    return sum;
  }, { delivered: 0, accepted: 0, good: 0, damaged: 0, rejected: 0, cost: 0 }), [items]);
  const overage = items.some((item) => item.remaining != null && (Number(item.quantity) || 0) - (Number(item.rejectedQuantity) || 0) > item.remaining);

  const lineValues = (item) => {
    const delivered = Number(item.quantity) || 0;
    const damaged = Number(item.damagedQuantity) || 0;
    const rejected = Number(item.rejectedQuantity) || 0;
    const accepted = Math.max(0, delivered - rejected);
    const good = Math.max(0, delivered - damaged - rejected);
    return { delivered, damaged, rejected, accepted, good, physicalAfter: Number(item.currentStock || 0) + accepted, availableAfter: Number(item.currentAvailable ?? item.currentStock ?? 0) + good };
  };
  const isValid = (item) => {
    const { delivered, damaged, rejected } = lineValues(item);
    const costValid = !canInputCost || (item.unitCost !== "" && item.unitCost != null && Number.isFinite(Number(item.unitCost)) && Number(item.unitCost) >= 0);
    const reasonsValid = (damaged === 0 || !!item.damageReason?.trim()) && (rejected === 0 || !!item.rejectionReason?.trim());
    return Number.isInteger(delivered) && delivered > 0 && Number.isInteger(damaged) && damaged >= 0 && Number.isInteger(rejected) && rejected >= 0 && damaged + rejected <= delivered && costValid && reasonsValid;
  };

  return <>
    <div className={styles.stepHeader}><h2>Quantities &amp; Costs</h2><p>Enter delivered quantities, acquisition costs and receiving condition for each product.</p></div>
    {error && <div className={styles.validation} role="alert">{error}</div>}
    <div className={styles.selectedTable}>
      <table className={styles.quantityTable}>
        <thead><tr><th>Product / SKU</th><th>Current physical stock</th><th>Delivered *</th><th>Unit cost (KES) *</th><th>Damaged retained</th><th>Rejected</th><th>Line total (KES)</th><th>Batch / Notes</th></tr></thead>
        <tbody>{items.map((item) => {
          const v = lineValues(item);
          const invalid = !isValid(item);
          const lineTotal = v.accepted * Number(item.unitCost || 0);
          const key = String(item.variantId);
          return <FragmentRows key={key} item={item} values={v} lineTotal={lineTotal} invalid={invalid} expanded={!!expanded[key]} canInputCost={canInputCost} onUpdate={(id, field, value) => { onUpdate(id, field, value); if (["damagedQuantity", "rejectedQuantity"].includes(field) && Number(value) > 0) setExpanded((s) => ({ ...s, [key]: true })); }} onToggle={() => setExpanded((s) => ({ ...s, [key]: !s[key] }))} />;
        })}</tbody>
      </table>
    </div>
    {overage && canOverride && <label className={styles.override}><input type="checkbox" checked={overrideConfirmed} onChange={(e) => onOverride(e.target.checked)} /><span>I confirm that this accepted quantity exceeds the remaining purchase-order quantity and authorize the override.</span></label>}
    <div className={styles.quantitySummary} aria-live="polite">
      {[['Total SKUs', items.length], ['Delivered units', totals.delivered], ['Accepted units', totals.accepted], ['Good units', totals.good], ['Damaged retained', totals.damaged], ['Rejected units', totals.rejected], ...(canInputCost ? [['Receipt acquisition cost', `KES ${money(totals.cost)}`]] : [])].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}
    </div>
    <p className={styles.quantityNotice}>Accepted quantity (delivered less rejected) increases physical stock. Damaged units are retained in physical stock and tracked as damaged, so they do not increase available stock. Rejected units do not enter stock. Receipt cost uses accepted quantity × unit acquisition cost. These projections do not change stock until the receipt is confirmed.</p>
    <div className={styles.actions}><Button type="button" variant="outline" onClick={onBack}>Back</Button><Button type="button" onClick={onContinue} disabled={items.length === 0 || items.some((item) => !isValid(item)) || (overage && (!canOverride || !overrideConfirmed))}>Continue to Review</Button></div>
  </>;
}

function FragmentRows({ item, values, lineTotal, invalid, expanded, canInputCost, onUpdate, onToggle }) {
  const key = String(item.variantId);
  const update = (field) => (event) => onUpdate(item.variantId, field, event.target.value);
  return <>
    <tr className={styles.quantityLine}>
      <td data-label="Product / SKU"><div className={styles.quantityProduct}>{item.imageUrl ? <Image src={item.imageUrl} alt="" width={42} height={42} unoptimized /> : <span className={styles.quantityThumb} aria-hidden="true">▣</span>}<div><strong>{item.name}</strong><small>{item.sku}</small><small>{item.brand || ""}</small></div></div></td>
      <td data-label="Current physical stock"><strong>{item.currentStock ?? 0}</strong><small className={styles.projected}>After: {values.physicalAfter} physical</small><small className={styles.projected}>Damaged: {Number(item.currentDamaged || 0) + values.damaged}</small><small className={styles.projected}>Available: {values.availableAfter}</small></td>
      <td data-label="Delivered"><input aria-label={`Delivered quantity for ${item.sku}`} type="number" min="1" step="1" value={item.quantity} onChange={update("quantity")} aria-invalid={invalid && !(Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0)} />{item.remaining != null && <small>PO remaining: {item.remaining}</small>}{item.quantity !== "" && (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) && <small className={styles.quantityError}>Enter a positive whole number.</small>}</td>
      <td data-label="Unit cost (KES)"><input aria-label={`Unit acquisition cost for ${item.sku}`} type="number" min="0" step="0.01" value={item.unitCost ?? ""} readOnly={!canInputCost} onChange={update("unitCost")} aria-invalid={canInputCost && (item.unitCost === "" || Number(item.unitCost) < 0)} />{canInputCost && item.unitCost === "" && <small className={styles.quantityError}>Enter a non-negative cost.</small>}</td>
      <td data-label="Damaged retained"><input aria-label={`Damaged quantity for ${item.sku}`} type="number" min="0" step="1" value={item.damagedQuantity} onChange={update("damagedQuantity")} /></td>
      <td data-label="Rejected"><input aria-label={`Rejected quantity for ${item.sku}`} type="number" min="0" step="1" value={item.rejectedQuantity} onChange={update("rejectedQuantity")} />{(Number(item.damagedQuantity) + Number(item.rejectedQuantity) > values.delivered || !Number.isInteger(Number(item.damagedQuantity)) || !Number.isInteger(Number(item.rejectedQuantity))) && <small className={styles.quantityError}>Use whole quantities; damaged + rejected cannot exceed delivered.</small>}</td>
      <td data-label="Line total"><strong>{item.unitCost === "" || item.unitCost == null ? "—" : money(lineTotal)}</strong><small className={styles.projected}>{values.good} good units</small></td>
      <td data-label="Batch / Notes"><button type="button" className={styles.quantityExpand} aria-expanded={expanded} onClick={onToggle}>{expanded ? "− Hide details" : "+ Batch / notes"}</button></td>
    </tr>
    {expanded && <tr className={styles.quantityDetails}><td colSpan={8}><div className={styles.quantityDetailGrid}>
      <label>Batch / lot<input value={item.batchNumber || ""} onChange={update("batchNumber")} placeholder="Optional" /></label>
      <label>Damage reason<input value={item.damageReason || ""} onChange={update("damageReason")} placeholder={values.damaged ? "Reason required" : "Optional"} /></label>
      <label>Rejection reason<input value={item.rejectionReason || ""} onChange={update("rejectionReason")} placeholder={values.rejected ? "Reason required" : "Optional"} /></label>
      <label className={styles.quantityNotes}>Receiving notes<input value={item.notes || ""} onChange={update("notes")} placeholder="Optional" /></label>
      {(values.damaged > 0 && !item.damageReason?.trim() || values.rejected > 0 && !item.rejectionReason?.trim()) && <small className={styles.quantityError}>Add a reason for damaged or rejected units.</small>}
    </div></td></tr>}
  </>;
}
