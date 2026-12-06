import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import StatusBadge from "@/components/common/StatusBadge";
import PermissionGuard from "@/components/auth/PermissionGuard";
import SupplierForm from "@/components/suppliers/SupplierForm";
import { supplierService } from "@/services/supplierService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Forms.module.css";
import tableStyles from "@/styles/Tables.module.css";
export default function SupplierDetail() {
  const router = useRouter();
  const [supplier, setSupplier] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = router.query.edit === "1";
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    supplierService
      .getSupplier(router.query.id)
      .then((data) => {
        if (active) {
          if (data) setSupplier(data);
          else setError("Supplier not found.");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.id]);
  async function save(payload) {
    setSaving(true);
    const updated = await supplierService.updateSupplier(supplier.id, payload);
    setSupplier({ ...supplier, ...updated });
    setSaving(false);
    router.replace(`/suppliers/${supplier.id}`);
  }
  return (
    <AdminLayout permission={PERMISSIONS.SUPPLIER_VIEW}>
      <PageHeader
        title={supplier?.name || "Supplier"}
        description={
          editing
            ? "Update supplier contact and procurement terms."
            : "Supplier profile, products and procurement activity."
        }
      >
        <Button href="/suppliers" variant="outline">
          Back
        </Button>
        {!editing && (
          <PermissionGuard permission={PERMISSIONS.PURCHASE_ORDER_CREATE}>
            <Button href={`/purchase-orders/new?supplierId=${router.query.id}`}>
              Create Purchase Order
            </Button>
          </PermissionGuard>
        )}
        {!editing && (
          <PermissionGuard permission={PERMISSIONS.SUPPLIER_MANAGE}>
            <Button
              href={`/suppliers/${router.query.id}?edit=1`}
              variant="dark"
            >
              Edit
            </Button>
          </PermissionGuard>
        )}
      </PageHeader>
      {error ? (
        <ErrorState message={error} />
      ) : !supplier ? (
        <Loader label="Loading supplier…" />
      ) : editing ? (
        <PermissionGuard
          permission={PERMISSIONS.SUPPLIER_MANAGE}
          fallback={
            <ErrorState message="You do not have permission to edit suppliers." />
          }
        >
          <section className={styles.panel}>
            <SupplierForm supplier={supplier} onSave={save} saving={saving} />
          </section>
        </PermissionGuard>
      ) : (
        <>
          <section className={styles.panel}>
            <div className={styles.meta}>
              {[
                ["Contact Person", supplier.contactPerson],
                ["Phone", supplier.phone],
                ["Email", supplier.email],
                ["KRA PIN", supplier.kraPin],
                ["Address", supplier.address],
                ["Location", supplier.location],
                ["Payment Terms", supplier.paymentTerms],
                ["Lead Time", supplier.leadTime],
                [
                  "Status",
                  <StatusBadge
                    key="supplier-status"
                    status={supplier.status}
                  />,
                ],
                ["Notes", supplier.notes],
              ].map(([key, value]) => (
                <div className={styles.metaItem} key={key}>
                  <small>{key}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </section>
          <section className={styles.panel} style={{ marginTop: 18 }}>
            <h3>Products Supplied</h3>
            <div className={tableStyles.wrap}>
              <table className={tableStyles.table}>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Brand</th>
                    <th>Category</th>
                  </tr>
                </thead>
                <tbody>
                  {supplier.products.map((product) => (
                    <tr key={product.variantId}>
                      <td>
                        <strong>{product.sku}</strong>
                      </td>
                      <td>{product.name}</td>
                      <td>{product.brand}</td>
                      <td>{product.category}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className={styles.detailGrid} style={{ marginTop: 18 }}>
            <section className={styles.panel}>
              <h3>Recent Purchase Orders</h3>
              {supplier.purchaseOrders.map((order) => (
                <div
                  className={styles.metaItem}
                  style={{ marginTop: 10 }}
                  key={order.id}
                >
                  <small>
                    {order.orderDate} · {order.status.replaceAll("_", " ")}
                  </small>
                  <strong>{order.number}</strong>
                </div>
              ))}
            </section>
            <section className={styles.panel}>
              <h3>Recent Deliveries & Stock Receipts</h3>
              {supplier.receipts.length ? (
                supplier.receipts.map((receipt) => (
                  <div
                    className={styles.metaItem}
                    style={{ marginTop: 10 }}
                    key={receipt.id}
                  >
                    <small>{receipt.receivedAt}</small>
                    <strong>
                      {receipt.receiptNumber} · {receipt.totalUnits} units
                    </strong>
                  </div>
                ))
              ) : (
                <p style={{ color: "var(--muted)", marginTop: 10 }}>
                  No recent receipts.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
