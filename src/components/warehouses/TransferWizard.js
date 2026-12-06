import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import WizardProgress from "@/components/inventory/stock-receiving/WizardProgress";
import Button from "@/components/common/Button";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Loader from "@/components/common/Loader";
import { warehouseService } from "@/services/warehouseService";
import styles from "@/styles/StockWizard.module.css";
import formStyles from "@/styles/Forms.module.css";
export default function TransferWizard() {
  const router = useRouter();
  const [options, setOptions] = useState(null);
  const [step, setStep] = useState(1);
  const [sourceId, setSourceId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transfer, setTransfer] = useState(null);
  useEffect(() => {
    if (!router.isReady) return;
    warehouseService.getTransferOptions().then((data) => {
      setOptions(data);
      if (
        typeof router.query.source === "string" &&
        data.warehouses.some((item) => String(item.id) === router.query.source)
      )
        setSourceId(router.query.source);
    });
  }, [router.isReady, router.query.source]);
  const sourceInventory = useMemo(
    () =>
      options?.inventory.filter(
        (row) => String(row.warehouse.id) === String(sourceId),
      ) || [],
    [options, sourceId],
  );
  const availableProducts = useMemo(() => {
    const query = search.toLowerCase();
    return sourceInventory.filter(
      (row) =>
        row.available > 0 &&
        !items.some((item) => item.variantId === row.variantId) &&
        (!query || `${row.sku} ${row.product}`.toLowerCase().includes(query)),
    );
  }, [sourceInventory, items, search]);
  const nextSource = () => {
    if (!sourceId || !destinationId) {
      setError("Select source and destination warehouses.");
      return;
    }
    if (sourceId === destinationId) {
      setError("Source and destination warehouses must be different.");
      return;
    }
    setError("");
    setStep(2);
  };
  const add = (row) => {
    setItems((current) => [
      ...current,
      {
        variantId: row.variantId,
        sku: row.sku,
        name: row.product,
        available: row.available,
        quantity: 1,
      },
    ]);
    setSearch("");
  };
  const updateQty = (variantId, value) =>
    setItems((current) =>
      current.map((item) =>
        item.variantId === variantId ? { ...item, quantity: value } : item,
      ),
    );
  const nextProducts = () => {
    if (!items.length) {
      setError("Add at least one product.");
      return;
    }
    if (
      items.some(
        (item) =>
          Number(item.quantity) <= 0 || Number(item.quantity) > item.available,
      )
    ) {
      setError(
        "Each quantity must be positive and cannot exceed source availability.",
      );
      return;
    }
    setError("");
    setStep(3);
  };
  async function submit() {
    setSaving(true);
    try {
      const result = await warehouseService.createTransfer({
        sourceWarehouseId: Number(sourceId),
        destinationWarehouseId: Number(destinationId),
        notes,
        items: items.map((item) => ({
          variantId: item.variantId,
          quantity: Number(item.quantity),
        })),
      });
      setTransfer(result);
      setConfirming(false);
      setStep(4);
    } catch (err) {
      setError(err.message);
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  }
  const reset = () => {
    setStep(1);
    setSourceId("");
    setDestinationId("");
    setNotes("");
    setItems([]);
    setTransfer(null);
    setError("");
  };
  if (!options) return <Loader label="Preparing warehouse transfer…" />;
  const source = options.warehouses.find(
    (item) => String(item.id) === String(sourceId),
  );
  const destination = options.warehouses.find(
    (item) => String(item.id) === String(destinationId),
  );
  return (
    <section className={styles.wizard}>
      <WizardProgress
        current={step}
        labels={["Warehouses", "Products", "Review", "Complete"]}
      />
      <div className={styles.body}>
        {step === 1 && (
          <>
            <div className={styles.stepHeader}>
              <h2>Transfer Warehouses</h2>
              <p>Choose where stock is moving from and where it is going.</p>
            </div>
            {error && <div className={styles.validation}>{error}</div>}
            <div className={formStyles.grid}>
              <div className={formStyles.field}>
                <label htmlFor="source">Source Warehouse</label>
                <select
                  id="source"
                  value={sourceId}
                  onChange={(e) => {
                    setSourceId(e.target.value);
                    setItems([]);
                  }}
                >
                  <option value="">Select source</option>
                  {options.warehouses.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={formStyles.field}>
                <label htmlFor="destination">Destination Warehouse</label>
                <select
                  id="destination"
                  value={destinationId}
                  onChange={(e) => setDestinationId(e.target.value)}
                >
                  <option value="">Select destination</option>
                  {options.warehouses.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={`${formStyles.field} ${formStyles.wide}`}>
                <label htmlFor="transferNotes">Notes</label>
                <textarea
                  id="transferNotes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <div className={styles.actions}>
              <Button href="/warehouses/transfers" variant="outline">
                Cancel
              </Button>
              <Button onClick={nextSource}>Continue</Button>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <div className={styles.stepHeader}>
              <h2>Products & Quantities</h2>
              <p>Select available stock from {source?.name}.</p>
            </div>
            {error && <div className={styles.validation}>{error}</div>}
            <div className={styles.searchArea}>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU or product..."
              />
            </div>
            {search && (
              <div className={styles.productResults}>
                {availableProducts.map((row) => (
                  <button
                    className={styles.productOption}
                    key={row.variantId}
                    onClick={() => add(row)}
                  >
                    <span>
                      <strong>{row.product}</strong>
                      <small>
                        {row.sku} · {row.available} available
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
                    <th>Available</th>
                    <th>Transfer Quantity</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.variantId}>
                      <td>
                        <strong>{item.sku}</strong>
                      </td>
                      <td>{item.name}</td>
                      <td>{item.available}</td>
                      <td>
                        <input
                          className={styles.quantityInput}
                          type="number"
                          min="1"
                          max={item.available}
                          value={item.quantity}
                          onChange={(e) =>
                            updateQty(item.variantId, e.target.value)
                          }
                        />
                      </td>
                      <td>
                        <button
                          className={styles.remove}
                          onClick={() =>
                            setItems((current) =>
                              current.filter(
                                (row) => row.variantId !== item.variantId,
                              ),
                            )
                          }
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.actions}>
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button onClick={nextProducts}>Continue to Review</Button>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <div className={styles.stepHeader}>
              <h2>Review Transfer</h2>
              <p>Confirm the warehouse route and quantities.</p>
            </div>
            {error && <div className={styles.validation}>{error}</div>}
            <div className={styles.reviewGrid}>
              <div className={styles.reviewItem}>
                <small>Source</small>
                <strong>{source?.name}</strong>
              </div>
              <div className={styles.reviewItem}>
                <small>Destination</small>
                <strong>{destination?.name}</strong>
              </div>
              <div className={styles.reviewItem}>
                <small>Total Units</small>
                <strong>
                  {items.reduce((sum, item) => sum + Number(item.quantity), 0)}
                </strong>
              </div>
            </div>
            <div className={styles.selectedTable}>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Quantity</th>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.warning}>
              Confirming creates TRANSFER_OUT movements immediately. Destination
              quantities update only when the transfer is received.
            </div>
            <div className={styles.actions}>
              <Button variant="outline" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button onClick={() => setConfirming(true)}>
                Confirm Transfer
              </Button>
            </div>
          </>
        )}
        {step === 4 && transfer && (
          <div className={styles.completeState}>
            <div className={styles.completeIcon}>✓</div>
            <h2>Transfer Created</h2>
            <p>{transfer.transferNumber} is now in transit.</p>
            <div className={styles.receiptFacts}>
              <div className={styles.receiptFact}>
                <small>Source</small>
                <strong>{transfer.source}</strong>
              </div>
              <div className={styles.receiptFact}>
                <small>Destination</small>
                <strong>{transfer.destination}</strong>
              </div>
              <div className={styles.receiptFact}>
                <small>Items</small>
                <strong>{transfer.items.length}</strong>
              </div>
              <div className={styles.receiptFact}>
                <small>Units</small>
                <strong>{transfer.totalUnits}</strong>
              </div>
            </div>
            <div className={styles.completeActions}>
              <Button href="/warehouses/transfers">View Transfers</Button>
              <Button variant="outline" onClick={reset}>
                Create Another
              </Button>
            </div>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Confirm Warehouse Transfer"
        message={`Transfer ${items.reduce((sum, item) => sum + Number(item.quantity), 0)} units from ${source?.name} to ${destination?.name}?`}
        confirmLabel="Create Transfer"
        variant="primary"
        busy={saving}
        onCancel={() => setConfirming(false)}
        onConfirm={submit}
      />
    </section>
  );
}
