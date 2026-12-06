import { useMemo, useState } from "react";
import Button from "@/components/common/Button";
import styles from "@/styles/StockWizard.module.css";
export default function PoProductsStep({
  products,
  selected,
  error,
  onAdd,
  onRemove,
  onBack,
  onContinue,
}) {
  const [search, setSearch] = useState("");
  const query = search.toLowerCase();
  const results = useMemo(
    () =>
      products.filter(
        (product) =>
          !selected.some((item) => item.variantId === product.variantId) &&
          (!query ||
            `${product.name} ${product.sku} ${product.brand}`
              .toLowerCase()
              .includes(query)),
      ),
    [products, selected, query],
  );
  return (
    <>
      <div className={styles.stepHeader}>
        <h2>Select Products</h2>
        <p>Add one or more product variants to the purchase order.</p>
      </div>
      {error && <div className={styles.validation}>{error}</div>}
      <div className={styles.searchArea}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product name, SKU or brand..."
          aria-label="Search products"
        />
      </div>
      {search && (
        <div className={styles.productResults}>
          {results.slice(0, 8).map((product) => (
            <button
              type="button"
              className={styles.productOption}
              key={product.variantId}
              onClick={() => {
                onAdd(product);
                setSearch("");
              }}
            >
              <span>
                <strong>{product.name}</strong>
                <small>
                  {product.sku} · {product.brand}
                </small>
              </span>
              <span>+ Add</span>
            </button>
          ))}
        </div>
      )}
      <div className={styles.selectedTable}>
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th>Current Stock</th>
              <th>Reorder Level</th>
              <th>Suggested Qty</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {selected.map((item) => (
              <tr key={item.variantId}>
                <td>
                  <strong>{item.sku}</strong>
                </td>
                <td>{item.name}</td>
                <td>{item.currentStock}</td>
                <td>{item.reorderLevel}</td>
                <td>{item.suggestedQuantity}</td>
                <td>
                  <button
                    className={styles.remove}
                    onClick={() => onRemove(item.variantId)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            {selected.length === 0 && (
              <tr>
                <td colSpan="6">No products selected.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className={styles.actions}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onContinue}>Continue</Button>
      </div>
    </>
  );
}
