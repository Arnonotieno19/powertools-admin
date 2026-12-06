import Button from "@/components/common/Button";
import { formatCurrency } from "@/utils/format";
import { lineValues } from "./PoQuantityStep";
import styles from "@/styles/StockWizard.module.css";
export default function PoReviewStep({
  form,
  items,
  options,
  canViewCosts,
  error,
  onBack,
  onConfirm,
}) {
  const supplier = options.suppliers.find(
    (item) => String(item.id) === String(form.supplierId),
  );
  const warehouse = options.warehouses.find(
    (item) => String(item.id) === String(form.warehouseId),
  );
  return (
    <>
      <div className={styles.stepHeader}>
        <h2>Review Purchase Order</h2>
        <p>
          Confirm the destination, products and quantities before creating the
          draft.
        </p>
      </div>
      {error && <div className={styles.validation}>{error}</div>}
      <div className={styles.reviewGrid}>
        {[
          ["Supplier", supplier?.name],
          ["Warehouse", warehouse?.name],
          ["Order Date", form.orderDate],
          ["Expected Delivery", form.expectedDate],
          ["Reference", form.supplierReference || "—"],
          ["Notes", form.notes || "—"],
        ].map(([label, value]) => (
          <div className={styles.reviewItem} key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className={styles.selectedTable}>
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th>Quantity</th>
              {canViewCosts && (
                <>
                  <th>Unit Cost</th>
                  <th>Line Total</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.variantId}>
                <td>
                  <strong>{item.sku}</strong>
                </td>
                <td>{item.name}</td>
                <td>{item.quantity}</td>
                {canViewCosts && (
                  <>
                    <td>{formatCurrency(item.unitCost)}</td>
                    <td>{formatCurrency(lineValues(item).total)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.warning}>
        <strong>Create Purchase Order</strong>
        <div>
          The new purchase order will start in DRAFT status and require approval
          before it is sent.
        </div>
      </div>
      <div className={styles.actions}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onConfirm}>Create Purchase Order</Button>
      </div>
    </>
  );
}
