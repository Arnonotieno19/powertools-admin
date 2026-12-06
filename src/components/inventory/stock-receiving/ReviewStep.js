import Image from "next/image";
import { Accordion, AccordionDetails, AccordionSummary, Alert } from "@mui/material";
import Button from "@/components/common/Button";
import styles from "@/styles/StockWizard.module.css";

const money = (value) => `KES ${Number(value || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const accepted = (item) => Number(item.quantity || 0) - Number(item.rejectedQuantity || 0);
const good = (item) => accepted(item) - Number(item.damagedQuantity || 0);

export default function ReviewStep({ source, items, options, supplierName, purchaseOrder, receiver, canInputCost, error, onBack, onEditSource, onEditQuantities, onConfirm }) {
  const warehouse = options.warehouses.find((item) => String(item.id) === String(source.warehouseId));
  const totals = items.reduce((t, item) => {
    const delivered = Number(item.quantity || 0), damaged = Number(item.damagedQuantity || 0), rejected = Number(item.rejectedQuantity || 0);
    t.delivered += delivered;
    t.accepted += accepted(item);
    t.good += good(item);
    t.damaged += damaged;
    t.rejected += rejected;
    t.cost += accepted(item) * Number(item.unitCost || 0);
    return t;
  }, { delivered: 0, accepted: 0, good: 0, damaged: 0, rejected: 0, cost: 0 });
  const hasDetails = !!source.notes?.trim() || items.some((item) => item.batchNumber?.trim() || item.notes?.trim() || item.damageReason?.trim() || item.rejectionReason?.trim());
  const details = items.filter((item) => item.batchNumber?.trim() || item.notes?.trim() || item.damageReason?.trim() || item.rejectionReason?.trim());
  const fields = [
    ["Supplier", supplierName],
    ["Receiving warehouse", warehouse?.name],
    ["Purchase order", purchaseOrder?.number || "Manual receipt"],
    ["Delivery reference", source.supplierReference],
    ["Date received", source.receivedDate],
    ["Received by", receiver?.fullName || receiver?.name],
  ];

  return <>
    <div className={styles.stepHeader}>
      <h2>Review Stock Receipt</h2>
      <p>Verify the receipt details and quantities before confirming.</p>
    </div>
    {error && <Alert severity="error" role="alert" sx={{ my: 1.5 }}>{error}</Alert>}

    <section className={styles.reviewSection} aria-labelledby="receipt-details-heading">
      <div className={styles.reviewSectionHead}>
        <h3 id="receipt-details-heading">Receipt details</h3>
        <button type="button" className={styles.reviewShortcut} onClick={onEditSource}>✎ Edit Source</button>
      </div>
      <dl className={styles.reviewFacts}>
        {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}
      </dl>
    </section>

    <section className={styles.reviewSection} aria-labelledby="products-received-heading">
      <div className={styles.reviewSectionHead}>
        <h3 id="products-received-heading">Products received <span className={styles.reviewCount}>({items.length} SKUs)</span></h3>
        <button type="button" className={styles.reviewShortcut} onClick={onEditQuantities}>✎ Edit Quantities</button>
      </div>
      <div className={styles.reviewTableWrap}>
        <table className={styles.reviewTable}>
          <thead><tr><th>Product / SKU</th><th className={styles.numeric}>Delivered</th><th className={styles.numeric}>Good</th><th className={styles.numeric}>Damaged</th><th className={styles.numeric}>Rejected</th><th className={styles.numeric}>Accepted</th>{canInputCost && <><th className={styles.numeric}>Unit cost (KES)</th><th className={styles.numeric}>Line total (KES)</th></>}</tr></thead>
          <tbody>{items.map((item) => <tr key={item.variantId}>
            <td data-label="Product / SKU"><div className={styles.reviewProduct}>{item.imageUrl ? <Image src={item.imageUrl} alt="" width={36} height={36} unoptimized /> : <span className={styles.reviewImageFallback} aria-hidden="true">▣</span>}<span><strong>{item.name}</strong><small>{item.sku}</small>{item.productType === "NEW" && <em>New Product</em>}{purchaseOrder && item.remaining != null && <small>PO outstanding: {item.remaining}</small>}</span></div></td>
            <td data-label="Delivered" className={styles.numeric}>{item.quantity}</td>
            <td data-label="Good" className={`${styles.numeric} ${styles.goodQuantity}`}>{good(item)}</td>
            <td data-label="Damaged" className={`${styles.numeric} ${Number(item.damagedQuantity) ? styles.badQuantity : ""}`}>{item.damagedQuantity || 0}</td>
            <td data-label="Rejected" className={`${styles.numeric} ${Number(item.rejectedQuantity) ? styles.badQuantity : ""}`}>{item.rejectedQuantity || 0}</td>
            <td data-label="Accepted" className={styles.numeric}>{accepted(item)}</td>
            {canInputCost && <><td data-label="Unit cost" className={styles.numeric}>{money(item.unitCost)}</td><td data-label="Line total" className={styles.numeric}>{money(accepted(item) * Number(item.unitCost || 0))}</td></>}
          </tr>)}</tbody>
        </table>
      </div>
      <div className={styles.reviewTotals}>
        {[["Total unique SKUs", items.length], ["Total delivered", totals.delivered], ["Total accepted", totals.accepted], ["Total good", totals.good], ["Total damaged", totals.damaged], ["Total rejected", totals.rejected]].map(([label, value]) => <div className={styles.reviewMetric} key={label}><span>{label}</span><strong>{value}</strong></div>)}
        {canInputCost && <div className={`${styles.reviewMetric} ${styles.reviewMoney}`}><span>Total receipt cost</span><strong>{money(totals.cost)}</strong></div>}
      </div>
    </section>

    {hasDetails && <Accordion disableGutters elevation={0} className={styles.reviewAccordion}>
      <AccordionSummary expandIcon={<span aria-hidden="true">⌄</span>} aria-controls="receipt-notes-content" id="receipt-notes-heading">Batch / lot and receiving notes</AccordionSummary>
      <AccordionDetails id="receipt-notes-content">
        {source.notes?.trim() && <div className={styles.reviewNote}><strong>General receiving notes</strong><p>{source.notes}</p></div>}
        {details.map((item) => <div className={styles.reviewNote} key={item.variantId}><strong>{item.sku}</strong>{item.batchNumber?.trim() && <p>Batch / lot: {item.batchNumber}</p>}{item.notes?.trim() && <p>Notes: {item.notes}</p>}{item.damageReason?.trim() && <p>Damage reason: {item.damageReason}</p>}{item.rejectionReason?.trim() && <p>Rejection reason: {item.rejectionReason}</p>}</div>)}
      </AccordionDetails>
    </Accordion>}

    <div className={styles.reviewNotice} role="note"><span aria-hidden="true">ⓘ</span><span>Confirming this receipt will update inventory at <strong>{warehouse?.name || "the selected warehouse"}</strong> and generate stock movement records. Rejected units will not be added to stock.</span></div>
    <div className={styles.actions}><Button type="button" variant="outline" onClick={onBack}>← Back</Button><Button type="button" onClick={onConfirm}>✓ Confirm Receipt</Button></div>
  </>;
}
