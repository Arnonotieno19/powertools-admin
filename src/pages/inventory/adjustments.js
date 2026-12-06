import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { inventoryService } from "@/services/inventoryService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Forms.module.css";

const initial = {
  warehouseId: "",
  variantId: "",
  adjustmentType: "ADD",
  quantity: "",
  reason: "Physical stock count correction",
  reference: "",
  notes: "",
};
export default function Adjustments() {
  const [options, setOptions] = useState(null);
  const [form, setForm] = useState(initial);
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    inventoryService
      .getReceivingOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const review = (e) => {
    e.preventDefault();
    if (
      !form.warehouseId ||
      !form.variantId ||
      Number(form.quantity) <= 0 ||
      !form.reason
    ) {
      setError(
        "Select a warehouse and product, then enter a positive quantity and reason.",
      );
      return;
    }
    setError("");
    setReviewing(true);
  };
  async function confirm() {
    setSaving(true);
    const result = await inventoryService.createAdjustment({
      ...form,
      warehouseId: Number(form.warehouseId),
      variantId: Number(form.variantId),
      quantity: Number(form.quantity),
    });
    setMessage(
      `${result.adjustmentNumber} created. A stock movement was added to the ledger.`,
    );
    setReviewing(false);
    setForm(initial);
    setSaving(false);
  }
  if (!options && !error)
    return (
      <AdminLayout permission={PERMISSIONS.INVENTORY_ADJUST}>
        <Loader label="Preparing adjustment form…" />
      </AdminLayout>
    );
  const product = options?.products.find(
    (item) => item.variantId === Number(form.variantId),
  );
  const warehouse = options?.warehouses.find(
    (item) => item.id === Number(form.warehouseId),
  );
  return (
    <AdminLayout permission={PERMISSIONS.INVENTORY_ADJUST}>
      <PageHeader
        title="Stock Adjustment"
        description="Record corrections and exceptions as auditable stock movements."
      >
        <Button href="/inventory" variant="outline">
          Back
        </Button>
      </PageHeader>
      {error && !options ? (
        <ErrorState message={error} />
      ) : (
        <section className={styles.panel}>
          {message && <div className={styles.success}>{message}</div>}
          {error && <div className={styles.danger}>{error}</div>}
          {reviewing ? (
            <>
              <h3>Review Adjustment</h3>
              <p className={styles.notice} style={{ margin: "14px 0" }}>
                This action will create a stock movement. It will not overwrite
                the stock quantity directly.
              </p>
              <div className={styles.meta}>
                {[
                  ["Warehouse", warehouse?.name],
                  ["Product", `${product?.sku} — ${product?.name}`],
                  ["Type", form.adjustmentType],
                  ["Quantity", form.quantity],
                  ["Reason", form.reason],
                  ["Reference", form.reference || "Generated automatically"],
                ].map(([key, value]) => (
                  <div className={styles.metaItem} key={key}>
                    <small>{key}</small>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className={styles.formActions} style={{ marginTop: 18 }}>
                <Button variant="outline" onClick={() => setReviewing(false)}>
                  Back to Edit
                </Button>
                <Button onClick={confirm} disabled={saving}>
                  {saving ? "Applying…" : "Confirm Adjustment"}
                </Button>
              </div>
            </>
          ) : (
            <form className={styles.form} onSubmit={review}>
              <div className={styles.grid}>
                <div className={styles.field}>
                  <label htmlFor="warehouse">Warehouse</label>
                  <select
                    id="warehouse"
                    value={form.warehouseId}
                    onChange={(e) => update("warehouseId", e.target.value)}
                  >
                    <option value="">Select warehouse</option>
                    {options?.warehouses.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="product">Product / SKU</label>
                  <select
                    id="product"
                    value={form.variantId}
                    onChange={(e) => update("variantId", e.target.value)}
                  >
                    <option value="">Select product</option>
                    {options?.products.map((item) => (
                      <option value={item.variantId} key={item.variantId}>
                        {item.sku} — {item.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="type">Adjustment Type</label>
                  <select
                    id="type"
                    value={form.adjustmentType}
                    onChange={(e) => update("adjustmentType", e.target.value)}
                  >
                    {["ADD", "REMOVE", "DAMAGED", "CORRECTION", "RETURNED"].map(
                      (item) => (
                        <option key={item}>{item}</option>
                      ),
                    )}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="quantity">Quantity</label>
                  <input
                    id="quantity"
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) => update("quantity", e.target.value)}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="reason">Reason</label>
                  <select
                    id="reason"
                    value={form.reason}
                    onChange={(e) => update("reason", e.target.value)}
                  >
                    {[
                      "Physical stock count correction",
                      "Damaged during handling",
                      "Customer return",
                      "Internal transfer correction",
                      "Manual correction",
                      "Other",
                    ].map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="reference">Reference</label>
                  <input
                    id="reference"
                    value={form.reference}
                    onChange={(e) => update("reference", e.target.value)}
                    placeholder="Optional source reference"
                  />
                </div>
                <div className={`${styles.field} ${styles.wide}`}>
                  <label htmlFor="notes">Notes</label>
                  <textarea
                    id="notes"
                    value={form.notes}
                    onChange={(e) => update("notes", e.target.value)}
                  />
                </div>
              </div>
              <Button>Review Adjustment</Button>
            </form>
          )}
        </section>
      )}
    </AdminLayout>
  );
}
