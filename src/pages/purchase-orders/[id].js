import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/common/StatusBadge";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import PermissionGuard from "@/components/auth/PermissionGuard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { purchaseOrderService } from "@/services/purchaseOrderService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Forms.module.css";
import tableStyles from "@/styles/Tables.module.css";
const actions = {
  DRAFT: {
    label: "Approve",
    status: "APPROVED",
    permission: PERMISSIONS.PURCHASE_ORDER_APPROVE,
  },
  APPROVED: {
    label: "Mark Sent",
    status: "SENT",
    permission: PERMISSIONS.PURCHASE_ORDER_UPDATE_STATUS,
  },
  RECEIVED: {
    label: "Close Purchase Order",
    status: "CLOSED",
    permission: PERMISSIONS.PURCHASE_ORDER_UPDATE_STATUS,
  },
};
export default function PurchaseOrderDetail() {
  const router = useRouter();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [action, setAction] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    purchaseOrderService
      .getPurchaseOrder(router.query.id)
      .then((data) => {
        if (active) {
          if (data) setOrder(data);
          else setError("Purchase order not found.");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.id]);
  async function confirm() {
    setSaving(true);
    const updated = await purchaseOrderService.updateStatus(
      order.id,
      action.status,
    );
    setOrder({ ...updated });
    setSaving(false);
    setAction(null);
  }
  const primary = order ? actions[order.status] : null;
  const canReceive =
    order && ["SENT", "PARTIALLY_RECEIVED"].includes(order.status);
  const canCancel =
    order && !["RECEIVED", "CLOSED", "CANCELLED"].includes(order.status);
  return (
    <AdminLayout permission={PERMISSIONS.PURCHASE_ORDER_VIEW}>
      <PageHeader
        title={order?.number || "Purchase Order"}
        description="Supplier order, receipt progress and status controls."
      >
        <Button href="/purchase-orders" variant="outline">
          Back
        </Button>
        <Button variant="dark" onClick={() => window.print()}>
          Print PO
        </Button>
        {canReceive && (
          <PermissionGuard permission={PERMISSIONS.INVENTORY_RECEIVE}>
            <Button href={`/inventory/stock-in?purchaseOrderId=${order.id}`}>
              Receive Stock
            </Button>
          </PermissionGuard>
        )}
      </PageHeader>
      {error ? (
        <ErrorState message={error} />
      ) : !order ? (
        <Loader label="Loading purchase order…" />
      ) : (
        <>
          <section className={styles.panel}>
            <div className={styles.meta}>
              {[
                ["Supplier", order.supplierName],
                ["Warehouse", order.warehouse.name],
                ["Created By", order.createdBy],
                ["Approved By", order.approvedBy || "Pending approval"],
                ["Order Date", order.orderDate],
                ["Expected Date", order.expectedDate],
                [
                  "Status",
                  <StatusBadge
                    key="purchase-order-status"
                    status={order.status}
                  />,
                ],
                ["Reference", order.supplierReference || "—"],
                ["Notes", order.notes || "—"],
              ].map(([key, value]) => (
                <div className={styles.metaItem} key={key}>
                  <small>{key}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </section>
          <section className={styles.panel} style={{ marginTop: 18 }}>
            <h3>Purchase Order Items</h3>
            <div className={tableStyles.wrap}>
              <table className={tableStyles.table}>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Ordered</th>
                    <th>Previously Received</th>
                    <th>Remaining</th>
                    <PermissionGuard
                      permission={PERMISSIONS.PROCUREMENT_COST_VIEW}
                    >
                      <th>Unit Cost</th>
                      <th>Line Total</th>
                    </PermissionGuard>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.variantId}>
                      <td>
                        <strong>{item.sku}</strong>
                      </td>
                      <td>{item.name}</td>
                      <td>{item.orderedQuantity}</td>
                      <td>{item.previouslyReceived}</td>
                      <td>
                        <strong>
                          {Math.max(
                            0,
                            item.orderedQuantity - item.previouslyReceived,
                          )}
                        </strong>
                      </td>
                      <PermissionGuard
                        permission={PERMISSIONS.PROCUREMENT_COST_VIEW}
                      >
                        <td>{formatCurrency(item.unitCost)}</td>
                        <td>
                          {formatCurrency(item.orderedQuantity * item.unitCost)}
                        </td>
                      </PermissionGuard>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PermissionGuard permission={PERMISSIONS.PROCUREMENT_COST_VIEW}>
              <div className={styles.meta} style={{ marginTop: 18 }}>
                {[
                  ["Subtotal", formatCurrency(order.totals.subtotal)],
                  ["Discount", formatCurrency(order.totals.discount)],
                  ["Tax", formatCurrency(order.totals.tax)],
                  ["Total", formatCurrency(order.totals.total)],
                ].map(([key, value]) => (
                  <div className={styles.metaItem} key={key}>
                    <small>{key}</small>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </PermissionGuard>
          </section>
          <div className={styles.formActions} style={{ marginTop: 18 }}>
            {primary && (
              <PermissionGuard permission={primary.permission}>
                <Button onClick={() => setAction(primary)}>
                  {primary.label}
                </Button>
              </PermissionGuard>
            )}
            {canCancel && (
              <PermissionGuard
                permission={PERMISSIONS.PURCHASE_ORDER_UPDATE_STATUS}
              >
                <Button
                  variant="danger"
                  onClick={() =>
                    setAction({
                      label: "Cancel Purchase Order",
                      status: "CANCELLED",
                    })
                  }
                >
                  Cancel
                </Button>
              </PermissionGuard>
            )}
          </div>
          <ConfirmDialog
            open={Boolean(action)}
            title={action?.label || "Update Purchase Order"}
            message={`${action?.label || "Update"} ${order.number}?`}
            confirmLabel={action?.label}
            variant={action?.status === "CANCELLED" ? "danger" : "primary"}
            busy={saving}
            onCancel={() => setAction(null)}
            onConfirm={confirm}
          />
        </>
      )}
    </AdminLayout>
  );
}
