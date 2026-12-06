import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import WizardProgress from "@/components/inventory/stock-receiving/WizardProgress";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { purchaseOrderService } from "@/services/purchaseOrderService";
import { useAuthStore } from "@/store/authStore";
import { PERMISSIONS } from "@/config/permissions";
import PoSourceStep from "./PoSourceStep";
import PoProductsStep from "./PoProductsStep";
import PoQuantityStep from "./PoQuantityStep";
import PoReviewStep from "./PoReviewStep";
import PoCompleteStep from "./PoCompleteStep";
import styles from "@/styles/StockWizard.module.css";
const initial = {
  supplierId: "",
  warehouseId: "",
  orderDate: "2026-10-25",
  expectedDate: "",
  supplierReference: "",
  notes: "",
};
const prepare = (product) => ({
  variantId: product.variantId,
  sku: product.sku,
  name: product.name,
  currentStock: product.currentStock,
  reorderLevel: product.reorderLevel,
  suggestedQuantity: product.suggestedQuantity,
  quantity: product.suggestedQuantity,
  unitCost: product.costPrice,
  discount: 0,
  tax: 16,
});
export default function PurchaseOrderWizard() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const canViewCosts = user?.permissions?.includes(
    PERMISSIONS.PROCUREMENT_COST_VIEW,
  );
  const [options, setOptions] = useState(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(initial);
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [order, setOrder] = useState(null);
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    purchaseOrderService
      .getCreationOptions()
      .then((data) => {
        if (!active) return;
        setOptions(data);
        if (typeof router.query.supplierId === "string")
          setForm((current) => ({
            ...current,
            supplierId: router.query.supplierId,
          }));
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.supplierId]);
  const updateForm = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const add = (product) =>
    setItems((current) => [...current, prepare(product)]);
  const remove = (variantId) =>
    setItems((current) =>
      current.filter((item) => item.variantId !== variantId),
    );
  const updateItem = (variantId, key, value) =>
    setItems((current) =>
      current.map((item) =>
        item.variantId === variantId ? { ...item, [key]: value } : item,
      ),
    );
  const nextSource = () => {
    if (!form.supplierId || !form.warehouseId || !form.expectedDate) {
      setError(
        "Select a supplier and warehouse, then enter the expected delivery date.",
      );
      return;
    }
    if (form.expectedDate < form.orderDate) {
      setError("Expected delivery date cannot be before the order date.");
      return;
    }
    setError("");
    setStep(2);
  };
  const nextProducts = () => {
    if (!items.length) {
      setError("Add at least one product.");
      return;
    }
    setError("");
    setStep(3);
  };
  const nextQuantities = () => {
    if (items.some((item) => Number(item.quantity) <= 0)) {
      setError("Every item requires a positive quantity.");
      return;
    }
    if (
      canViewCosts &&
      items.some((item) => item.unitCost === "" || Number(item.unitCost) < 0)
    ) {
      setError("Enter a valid unit cost for every item.");
      return;
    }
    setError("");
    setStep(4);
  };
  async function submit() {
    setSaving(true);
    try {
      const result = await purchaseOrderService.createPurchaseOrder({
        ...form,
        supplierId: Number(form.supplierId),
        warehouseId: Number(form.warehouseId),
        items: items.map((item) => ({
          variantId: item.variantId,
          quantity: Number(item.quantity),
          unitCost: Number(item.unitCost || 0),
          discount: Number(item.discount || 0),
          tax: Number(item.tax || 0),
        })),
      });
      setOrder(result);
      setConfirming(false);
      setStep(5);
    } catch (err) {
      setError(err.message);
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  }
  const reset = () => {
    setStep(1);
    setForm(initial);
    setItems([]);
    setOrder(null);
    setError("");
  };
  if (!options && !error) return <Loader label="Preparing purchase order…" />;
  if (!options) return <ErrorState message={error} />;
  return (
    <section className={styles.wizard}>
      <WizardProgress
        current={step}
        labels={["Supplier", "Products", "Costs", "Review", "Complete"]}
      />
      <div className={styles.body}>
        {step === 1 && (
          <PoSourceStep
            form={form}
            options={options}
            error={error}
            onChange={updateForm}
            onContinue={nextSource}
          />
        )}{" "}
        {step === 2 && (
          <PoProductsStep
            products={options.products}
            selected={items}
            error={error}
            onAdd={add}
            onRemove={remove}
            onBack={() => {
              setError("");
              setStep(1);
            }}
            onContinue={nextProducts}
          />
        )}{" "}
        {step === 3 && (
          <PoQuantityStep
            items={items}
            canViewCosts={canViewCosts}
            error={error}
            onUpdate={updateItem}
            onBack={() => {
              setError("");
              setStep(2);
            }}
            onContinue={nextQuantities}
          />
        )}{" "}
        {step === 4 && (
          <PoReviewStep
            form={form}
            items={items}
            options={options}
            canViewCosts={canViewCosts}
            error={error}
            onBack={() => {
              setError("");
              setStep(3);
            }}
            onConfirm={() => setConfirming(true)}
          />
        )}{" "}
        {step === 5 && order && (
          <PoCompleteStep order={order} onReset={reset} />
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        title="Create Purchase Order"
        message={`Create a draft purchase order with ${items.length} product lines?`}
        confirmLabel="Create Purchase Order"
        variant="primary"
        busy={saving}
        onCancel={() => setConfirming(false)}
        onConfirm={submit}
      />
    </section>
  );
}
