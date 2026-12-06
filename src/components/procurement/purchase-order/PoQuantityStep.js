import Button from "@/components/common/Button";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/StockWizard.module.css";
export const lineValues = (item) => {
  const base = Number(item.quantity || 0) * Number(item.unitCost || 0);
  const discount = (base * Number(item.discount || 0)) / 100;
  const taxable = base - discount;
  const tax = (taxable * Number(item.tax || 0)) / 100;
  return { base, discount, tax, total: taxable + tax };
};
export default function PoQuantityStep({
  items,
  canViewCosts,
  error,
  onUpdate,
  onBack,
  onContinue,
}) {
  const totals = items.reduce(
    (sum, item) => {
      const line = lineValues(item);
      return {
        subtotal: sum.subtotal + line.base,
        discount: sum.discount + line.discount,
        tax: sum.tax + line.tax,
        total: sum.total + line.total,
      };
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 },
  );
  return (
    <>
      <div className={styles.stepHeader}>
        <h2>Quantities & Costs</h2>
        <p>
          Enter requested quantities and supplier pricing. Profit and margin are
          not shown here.
        </p>
      </div>
      {error && <div className={styles.validation}>{error}</div>}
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
                  <th>Discount %</th>
                  <th>Tax %</th>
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
                <td>
                  <input
                    className={styles.quantityInput}
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) =>
                      onUpdate(item.variantId, "quantity", e.target.value)
                    }
                  />
                </td>
                {canViewCosts && (
                  <>
                    <td>
                      <input
                        className={styles.costInput}
                        type="number"
                        min="0"
                        value={item.unitCost}
                        onChange={(e) =>
                          onUpdate(item.variantId, "unitCost", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        className={styles.quantityInput}
                        type="number"
                        min="0"
                        max="100"
                        value={item.discount}
                        onChange={(e) =>
                          onUpdate(item.variantId, "discount", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        className={styles.quantityInput}
                        type="number"
                        min="0"
                        value={item.tax}
                        onChange={(e) =>
                          onUpdate(item.variantId, "tax", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <strong>{formatCurrency(lineValues(item).total)}</strong>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.summaryBar}>
        <div>
          <small>Total SKUs</small>
          <strong>{items.length}</strong>
        </div>
        <div>
          <small>Total Units</small>
          <strong>
            {items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
          </strong>
        </div>
        {canViewCosts && (
          <>
            <div>
              <small>Subtotal</small>
              <strong>{formatCurrency(totals.subtotal)}</strong>
            </div>
            <div>
              <small>Discount</small>
              <strong>{formatCurrency(totals.discount)}</strong>
            </div>
            <div>
              <small>Tax</small>
              <strong>{formatCurrency(totals.tax)}</strong>
            </div>
            <div>
              <small>Total</small>
              <strong>{formatCurrency(totals.total)}</strong>
            </div>
          </>
        )}
      </div>
      <div className={styles.actions}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onContinue}>Continue to Review</Button>
      </div>
    </>
  );
}
