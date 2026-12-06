import Button from "@/components/common/Button";
import styles from "@/styles/StockWizard.module.css";
export default function PoCompleteStep({ order, onReset }) {
  return (
    <div className={styles.completeState}>
      <div className={styles.completeIcon}>✓</div>
      <h2>Purchase Order Created</h2>
      <p>The order is ready for approval.</p>
      <div className={styles.receiptFacts}>
        <div className={styles.receiptFact}>
          <small>PO Number</small>
          <strong>{order.number}</strong>
        </div>
        <div className={styles.receiptFact}>
          <small>Supplier</small>
          <strong>{order.supplierName}</strong>
        </div>
        <div className={styles.receiptFact}>
          <small>Warehouse</small>
          <strong>{order.warehouse.name}</strong>
        </div>
        <div className={styles.receiptFact}>
          <small>Items</small>
          <strong>{order.items.length}</strong>
        </div>
      </div>
      <div className={styles.completeActions}>
        <Button href={`/purchase-orders/${order.id}`}>
          View Purchase Order
        </Button>
        <Button variant="dark" onClick={() => window.print()}>
          Print PO
        </Button>
        <Button variant="outline" onClick={onReset}>
          Create Another
        </Button>
        <Button href="/purchase-orders" variant="outline">
          Return to Purchase Orders
        </Button>
      </div>
    </div>
  );
}
