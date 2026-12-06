import Button from "@/components/common/Button";
import styles from "@/styles/StockWizard.module.css";
export default function CompleteStep({ receipt, onReset }) {
  return (
    <div className={styles.completeState}>
      <div className={styles.completeIcon}>✓</div>
      <h2>Stock Received Successfully</h2>
  <p>The receipt and its stock movements were recorded by the backend.</p>
      <div className={styles.receiptFacts}>
        <div className={styles.receiptFact}>
          <small>Receipt</small>
          <strong>{receipt.receiptNumber}</strong>
        </div>
        <div className={styles.receiptFact}>
          <small>Warehouse</small>
          <strong>{receipt.warehouse.name}</strong>
        </div>
        <div className={styles.receiptFact}>
          <small>Total SKUs</small>
          <strong>{receipt.totalSkus}</strong>
        </div>
        <div className={styles.receiptFact}>
          <small>Total Units</small>
          <strong>{receipt.totalUnits}</strong>
        </div>
      </div>
      <div className={styles.completeActions}>
        <Button href={`/inventory/receipts/${receipt.id}`}>
          View Stock Receipt
        </Button>
        <Button href="/inventory" variant="outline">
          View Inventory
        </Button>
        <Button type="button" variant="outline" onClick={onReset}>
          Receive More Stock
        </Button>
        <Button type="button" variant="dark" onClick={() => window.print()}>
          Print / Download GRN
        </Button>
      </div>
    </div>
  );
}
