import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { inventoryService } from "@/services/inventoryService";
import { purchaseOrderService } from "@/services/purchaseOrderService";
import { useAuthStore } from "@/store/authStore";
import { PERMISSIONS } from "@/config/permissions";
import WizardProgress from "./WizardProgress";
import SourceStep from "./SourceStep";
import ProductsStep from "./ProductsStep";
import QuantityStep from "./QuantityStep";
import ReviewStep from "./ReviewStep";
import CompleteStep from "./CompleteStep";
import styles from "@/styles/StockWizard.module.css";

const businessDate = () => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const makeInitialSource = () => ({
  supplierId: "",
  purchaseOrderId: "",
  receivedByStaffId: "",
  warehouseId: "",
  supplierReference: "",
  receivedDate: businessDate(),
  notes: "",
});
const makeIdempotencyKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const prepareProduct = (product) => ({
  productId: product.productId ?? product.id,
  variantId: product.variantId,
  sku: product.sku,
  name: product.name,
  brand: product.brand,
  imageUrl: product.imageUrl ?? product.image ?? product.images?.find((image) => image.primaryImage)?.url ?? product.images?.[0]?.url ?? "",
  productType: product.productType || "EXISTING",
  currentStock: product.currentStock ?? product.stock,
  currentAvailable: product.currentAvailable ?? product.currentStock ?? product.stock ?? 0,
  currentDamaged: product.currentDamaged ?? 0,
  orderedQuantity: product.orderedQuantity ?? null,
  previouslyReceived: product.previouslyReceived ?? null,
  remaining:
    product.orderedQuantity != null
      ? product.orderedQuantity - product.previouslyReceived
      : null,
  quantity: "",
  damagedQuantity: "0",
  rejectedQuantity: "0",
  damageReason: "",
  rejectionReason: "",
  unitCost: product.unitCost ?? product.costPrice ?? "",
  batchNumber: "",
  condition: "GOOD",
  notes: "",
});

export default function StockReceivingWizard() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const canInputCost = user?.permissions?.includes(
    PERMISSIONS.INVENTORY_COST_INPUT,
  );
  const canOverride = ["OWNER", "ADMIN"].includes(user?.role);
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState(1);
  const [source, setSource] = useState(makeInitialSource);
  const [items, setItems] = useState([]);
  const [receiver, setReceiver] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [selectedPurchaseOrder, setSelectedPurchaseOrder] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const [loadedPo, setLoadedPo] = useState("");
  const [error, setError] = useState("");
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [dirty, setDirty] = useState(false);
  const lookupReceivingProducts = useCallback(
    (query, signal) => inventoryService.getReceivingProducts(query, source.warehouseId, { signal }),
    [source.warehouseId],
  );
  const setReceivingStaff = useCallback((value, options = {}) => {
    setReceiver(value);
    setSource((current) => ({ ...current, receivedByStaffId: value?.id ? String(value.id) : "" }));
    if (!options.defaultSelection) setDirty(true);
    setError("");
  }, []);
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    inventoryService
      .getReceivingContext()
      .then((data) => {
        if (!active) return;
        setOptions(data);
        if (typeof router.query.purchaseOrderId === "string") {
          purchaseOrderService.getPurchaseOrder(router.query.purchaseOrderId).then((po) => {
            if (!active || !po) return;
            const warehouseId = po.warehouse?.id || po.warehouseId;
            setSource((current) => ({ ...current, supplierId: String(po.supplierId), purchaseOrderId: String(po.id), warehouseId: String(warehouseId) }));
            setSelectedSupplier({ id: po.supplierId, name: po.supplierName });
            setSelectedPurchaseOrder({ ...po, warehouseId, items: po.items });
            setItems(po.items.filter((item) => item.orderedQuantity > item.previouslyReceived).map(prepareProduct));
            setLoadedPo(String(po.id));
          }).catch((err) => { if (active) setLoadError(err.message); });
        }
      })
      .catch((err) => {
        if (active) setLoadError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.purchaseOrderId]);
  useEffect(() => {
    const warn = (event) => {
      if (dirty && step < 5) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, step]);
  const purchaseOrder = selectedPurchaseOrder;
  const changeSource = (key, value) => {
    const supplierChanged = key === "supplierId" && String(source.supplierId) !== String(value);
    if (supplierChanged) {
      setItems([]);
      setLoadedPo("");
      setSelectedPurchaseOrder(null);
    }
    setSource((current) => {
      const next = { ...current, [key]: value };
      if (supplierChanged) next.purchaseOrderId = "";
      return next;
    });
    setDirty(true);
    setError("");
  };
  const continueSource = () => {
    if (
      !source.supplierId ||
      !source.warehouseId ||
      !source.receivedDate || !source.receivedByStaffId
    ) {
      setError(
        "Select a supplier, warehouse, receiving staff member and received date.",
      );
      return;
    }
    if (
      source.purchaseOrderId &&
      String(loadedPo) !== String(source.purchaseOrderId)
    ) {
      if (!purchaseOrder) {
        setError("The selected purchase order is unavailable. Refresh the purchase-order lookup and select it again.");
        return;
      }
      if (!purchaseOrder.items) {
        setError("Purchase-order products are still loading. Please try again.");
        return;
      }
      setItems(purchaseOrder.items.map(prepareProduct));
      setLoadedPo(source.purchaseOrderId);
    }
    if (!source.purchaseOrderId && loadedPo) {
      setItems([]);
      setLoadedPo("");
    }
    setError("");
    setStep(2);
  };
  const addProduct = (product) => {
    const prepared = prepareProduct(product);
    setItems((current) => current.some((item) => String(item.variantId) === String(prepared.variantId) || item.sku?.toLowerCase() === prepared.sku?.toLowerCase()) ? current : [...current, prepared]);
    setDirty(true);
  };
  const removeProduct = (variantId) =>
    {
      setItems((current) => current.filter((item) => item.variantId !== variantId));
      setDirty(true);
    };
  const updateItem = (variantId, key, value) =>
    setItems((current) =>
      current.map((item) =>
        item.variantId === variantId ? { ...item, [key]: value } : item,
      ),
    );
  const continueProducts = () => {
    if (items.length === 0) {
      setError("Add at least one product before continuing.");
      return;
    }
    setError("");
    setStep(3);
  };
  const continueQuantities = () => {
    if (items.some((item) => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0)) {
      setError("Every selected SKU must have a positive whole delivered quantity.");
      return;
    }
    if (items.some((item) => {
      const delivered = Number(item.quantity), damaged = Number(item.damagedQuantity), rejected = Number(item.rejectedQuantity);
      return !Number.isInteger(damaged) || damaged < 0 || !Number.isInteger(rejected) || rejected < 0 || damaged + rejected > delivered;
    })) {
      setError("Damaged and rejected quantities must be whole numbers and cannot exceed delivered quantity.");
      return;
    }
    if (items.some((item) => Number(item.damagedQuantity) > 0 && !item.damageReason?.trim() || Number(item.rejectedQuantity) > 0 && !item.rejectionReason?.trim())) {
      setError("Enter a reason for each damaged or rejected quantity.");
      return;
    }
    if (
      items.some((item) => item.unitCost === "" || !Number.isFinite(Number(item.unitCost)) || Number(item.unitCost) < 0)
    ) {
      setError("Enter a valid unit cost for every selected SKU.");
      return;
    }
    const over = items.some(
      (item) =>
        item.remaining != null && Number(item.quantity) - Number(item.rejectedQuantity || 0) > item.remaining,
    );
    if (over && !canOverride) {
      setError("A quantity exceeds the remaining purchase-order quantity.");
      return;
    }
    if (over && canOverride && !overrideConfirmed) {
      setError(
        "Confirm the purchase-order quantity override before continuing.",
      );
      return;
    }
    setError("");
    setStep(4);
  };
  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const result = await inventoryService.receiveStock({
        supplierId: Number(source.supplierId),
        purchaseOrderId: source.purchaseOrderId
          ? Number(source.purchaseOrderId)
          : null,
        warehouseId: Number(source.warehouseId),
        supplierReference: source.supplierReference,
        receivedDate: source.receivedDate,
        receivedByStaffId: Number(source.receivedByStaffId),
        idempotencyKey,
        notes: source.notes,
        items: items.map((item) => ({
          variantId: item.variantId,
          quantity: Number(item.quantity) - Number(item.rejectedQuantity || 0),
          deliveredQuantity: Number(item.quantity),
          damagedQuantity: Number(item.damagedQuantity || 0),
          rejectedQuantity: Number(item.rejectedQuantity || 0),
          unitCost: canInputCost ? item.unitCost : null,
          condition: Number(item.damagedQuantity || 0) > 0 ? "DAMAGED" : "GOOD",
          batchNumber: item.batchNumber || null,
          damageReason: item.damageReason || null,
          rejectionReason: item.rejectionReason || null,
          notes: item.notes || null,
        })),
      });
      setReceipt(result);
      setDirty(false);
      setConfirming(false);
      setStep(5);
    } catch (err) {
      setError(err.message);
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  };
  const reset = () => {
    setStep(1);
    setSource(makeInitialSource());
    setItems([]);
    setReceiver(null);
    setSelectedSupplier(null);
    setSelectedPurchaseOrder(null);
    setIdempotencyKey(makeIdempotencyKey());
    setLoadedPo("");
    setReceipt(null);
    setOverrideConfirmed(false);
    setDirty(false);
    setError("");
  };
  const cancel = () => {
    if (
      !dirty ||
      window.confirm(
        "You have an unfinished stock receipt. Leave without saving?",
      )
    )
      router.push("/inventory");
  };
  if (loadError) return <ErrorState message={loadError} />;
  if (!options) return <Loader label="Preparing receiving workflow…" />;
  return (
    <section className={styles.wizard}>
      <WizardProgress current={step} />
      <div className={styles.body}>
        {step === 1 && (
          <SourceStep
            source={source}
            onChange={changeSource}
            options={options}
            user={user}
            receiver={receiver}
            selectedSupplier={selectedSupplier}
            onSupplier={setSelectedSupplier}
            onReceiver={setReceivingStaff}
            selectedPurchaseOrder={purchaseOrder}
            onPurchaseOrder={(value, poItems) => {
              setSelectedPurchaseOrder(value ? { ...value, items: poItems } : null);
              if (!value) setItems([]);
            }}
            error={error}
            onContinue={continueSource}
            onCancel={cancel}
          />
        )}{" "}
        {step === 2 && (
          <ProductsStep
            selected={items}
            onAdd={addProduct}
            onRemove={removeProduct}
            purchaseOrder={purchaseOrder}
            supplierName={selectedSupplier?.name}
            warehouseName={options.warehouses.find((item) => String(item.id) === String(source.warehouseId))?.name}
            receiptType={purchaseOrder ? `Purchase Order ${purchaseOrder.number}` : "Manual Receipt"}
            onSearchProducts={lookupReceivingProducts}
            warehouseId={source.warehouseId}
            error={error}
            onBack={() => {
              setError("");
              setStep(1);
            }}
            onContinue={continueProducts}
          />
        )}{" "}
        {step === 3 && (
          <QuantityStep
            items={items}
            onUpdate={updateItem}
            canInputCost={canInputCost}
            canOverride={canOverride}
            overrideConfirmed={overrideConfirmed}
            onOverride={setOverrideConfirmed}
            error={error}
            onBack={() => {
              setError("");
              setStep(2);
            }}
            onContinue={continueQuantities}
          />
        )}{" "}
        {step === 4 && (
          <ReviewStep
            source={source}
            items={items}
            options={options}
            supplierName={selectedSupplier?.name}
            purchaseOrder={purchaseOrder}
            receiver={receiver}
            canInputCost={canInputCost}
            error={error}
            onEditSource={() => {
              setError("");
              setStep(1);
            }}
            onEditQuantities={() => {
              setError("");
              setStep(3);
            }}
            onBack={() => {
              setError("");
              setStep(3);
            }}
            onConfirm={() => setConfirming(true)}
          />
        )}{" "}
        {step === 5 && receipt && (
          <CompleteStep receipt={receipt} onReset={reset} />
        )}
      </div>
      {confirming && (
        <div className={styles.confirmOverlay} role="presentation">
          <div
            className={styles.confirm}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <h3 id="confirm-title">Confirm Stock Receipt</h3>
            <p>
              Receive{" "}
              {items.reduce((sum, item) => sum + Number(item.quantity) - Number(item.rejectedQuantity || 0), 0)}{" "}
              units into{" "}
              {
                options.warehouses.find(
                  (item) => String(item.id) === String(source.warehouseId),
                )?.name
              }
              ?
            </p>
            <div className={styles.confirmActions}>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirming(false)}
              >
                Cancel
              </Button>
              <Button type="button" onClick={submit} disabled={submitting}>
                {submitting ? "Confirming…" : "Confirm"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
