import Button from "@/components/common/Button";
import formStyles from "@/styles/Forms.module.css";
import styles from "@/styles/StockWizard.module.css";
export default function PoSourceStep({
  form,
  options,
  error,
  onChange,
  onContinue,
}) {
  return (
    <>
      <div className={styles.stepHeader}>
        <h2>Supplier & Destination</h2>
        <p>Select the supplier, receiving warehouse and delivery schedule.</p>
      </div>
      {error && <div className={styles.validation}>{error}</div>}
      <div className={formStyles.grid}>
        <div className={formStyles.field}>
          <label htmlFor="poSupplier">Supplier</label>
          <select
            id="poSupplier"
            value={form.supplierId}
            onChange={(e) => onChange("supplierId", e.target.value)}
          >
            <option value="">Select supplier</option>
            {options.suppliers.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className={formStyles.field}>
          <label htmlFor="poWarehouse">Receiving Warehouse</label>
          <select
            id="poWarehouse"
            value={form.warehouseId}
            onChange={(e) => onChange("warehouseId", e.target.value)}
          >
            <option value="">Select warehouse</option>
            {options.warehouses.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className={formStyles.field}>
          <label htmlFor="orderDate">Order Date</label>
          <input
            id="orderDate"
            type="date"
            value={form.orderDate}
            onChange={(e) => onChange("orderDate", e.target.value)}
          />
        </div>
        <div className={formStyles.field}>
          <label htmlFor="expectedDate">Expected Delivery Date</label>
          <input
            id="expectedDate"
            type="date"
            value={form.expectedDate}
            onChange={(e) => onChange("expectedDate", e.target.value)}
          />
        </div>
        <div className={formStyles.field}>
          <label htmlFor="supplierReference">Supplier Reference</label>
          <input
            id="supplierReference"
            value={form.supplierReference}
            onChange={(e) => onChange("supplierReference", e.target.value)}
            placeholder="Optional quotation reference"
          />
        </div>
        <div className={`${formStyles.field} ${formStyles.wide}`}>
          <label htmlFor="poNotes">Notes</label>
          <textarea
            id="poNotes"
            value={form.notes}
            onChange={(e) => onChange("notes", e.target.value)}
          />
        </div>
      </div>
      <div className={styles.actions}>
        <Button href="/purchase-orders" variant="outline">
          Cancel
        </Button>
        <Button onClick={onContinue}>Continue</Button>
      </div>
    </>
  );
}
