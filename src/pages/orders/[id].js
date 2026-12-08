import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/common/StatusBadge";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import PermissionGuard from "@/components/auth/PermissionGuard";
import { orderService } from "@/services/orderService";
import { PERMISSIONS } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Forms.module.css";
import tableStyles from "@/styles/Tables.module.css";
import orderStyles from "@/styles/Orders.module.css";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";

const stages = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "PENDING_PAYMENT",
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "PACKED",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
];
const transitions = {
  PENDING_CONFIRMATION: ["CONFIRMED", "Confirm Order"],
  CONFIRMED: ["PENDING_PAYMENT", "Request Payment"],
  PAID: ["PROCESSING", "Start Processing"],
  PROCESSING: ["PACKED", "Mark Packed"],
  PACKED: ["READY_FOR_DISPATCH", "Ready for Dispatch"],
  READY_FOR_DISPATCH: ["SHIPPED", "Mark Shipped"],
  SHIPPED: ["DELIVERED", "Mark Delivered"],
  DELIVERED: ["COMPLETED", "Complete Order"],
};
export default function OrderDetail() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    orderService
      .getOrder(router.query.id)
      .then((data) => {
        if (active) {
          if (data) setOrder(data);
          else setError("Order not found.");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.id]);
  const transition = order ? transitions[order.status] : null;
  async function progress() {
    setSaving(true);
    const updated = await orderService.updateStatus(order.id, transition[0]);
    setOrder({
      ...updated,
      timeline: [...updated.timeline],
      notes: [...updated.notes],
    });
    setSaving(false);
    setConfirming(false);
  }
  async function addNote(e) {
    e.preventDefault();
    if (!note.trim()) return;
    await orderService.addNote(
      order.id,
      note.trim(),
      `${user.firstName} ${user.lastName}`,
    );
    setOrder((current) => ({ ...current, notes: [...current.notes] }));
    setNote("");
  }
  const history = new Map(
    order?.timeline.map((item) => [item.stage, item]) || [],
  );
  const normalizedCurrent =
    order?.status === "PENDING_PAYMENT"
      ? "ORDER_PLACED"
      : order?.status === "PAID"
        ? "PAYMENT_CONFIRMED"
        : order?.status;
  const currentIndex = Math.max(0, stages.indexOf(normalizedCurrent));
  const lines = order?.orderItems || [];
  const retailSubtotal = lines.filter((item) => item.purchaseMode !== "WHOLESALE").reduce((total, item) => total + Number(item.unitPrice || 0) * Number(item.quantity || 0), 0);
  const wholesaleSubtotal = lines.filter((item) => item.purchaseMode === "WHOLESALE").reduce((total, item) => total + Number(item.unitPrice || 0) * Number(item.quantity || 0), 0);
  const productSubtotal = retailSubtotal + wholesaleSubtotal;
  const retailDiscount = productSubtotal ? Number(order?.discount || 0) * retailSubtotal / productSubtotal : 0;
  const wholesaleDiscount = Number(order?.discount || 0) - retailDiscount;
  return (
    <AdminLayout permission={PERMISSIONS.ORDER_VIEW}>
      <PageHeader
        title={order?.orderNumber || "Order details"}
        description="Customer delivery, fulfilment timeline and operational notes."
      >
        <Button href="/orders" variant="outline">
          Back to Orders
        </Button>
      </PageHeader>
      {error ? (
        <ErrorState message={error} />
      ) : !order ? (
        <Loader label="Loading order…" />
      ) : (
        <>
          <div className={styles.detailGrid}>
            <section className={styles.panel}>
              <div className={orderStyles.customerGrid}>
                {[
                  ["Placed Date", order.date],
                  ["Customer", order.customer],
                  ["Phone", order.phone],
                    ["Customer Account Type", order.customerAccountType === "WHOLESALE" ? "Wholesale" : "Retail"],
                    ["Order Classification", order.type === "MIXED" ? "Mixed retail and wholesale" : order.type === "WHOLESALE" ? "Wholesale" : "Retail"],
                  ["Checkout Channel", order.checkoutChannel === "WHATSAPP" ? "WhatsApp · unpaid until verified" : "Online"],
                  ["Delivery Method", order.delivery],
                  ["Delivery Address", order.address],
                ].map(([key, value]) => (
                  <div className={orderStyles.customerItem} key={key}>
                    <small>{key}</small>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <h3 style={{ marginTop: 22 }}>Products</h3>
              <div className={tableStyles.wrap}>
                <table className={tableStyles.table}>
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>SKU</th>
                      <th>Product</th>
                      <th>Purchasing Mode</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.orderItems.map((item) => (
                      <tr key={`${item.variantId}-${item.purchaseMode || "RETAIL"}`}>
                        <td>
                          <span className={orderStyles.productImage}><Inventory2OutlinedIcon fontSize="small" /></span>
                        </td>
                        <td>
                          <strong>{item.sku}</strong>
                        </td>
                        <td>{item.name}</td>
                        <td>{item.purchaseMode === "WHOLESALE" ? "Wholesale" : "Retail"}</td>
                        <td>{item.quantity}</td>
                        <td>{formatCurrency(item.unitPrice)}</td>
                        <td>
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <section className={orderStyles.financialSummary} aria-label="Order financial summary">
                <h3>Financial Summary</h3>
                <div><span>Retail product subtotal</span><strong>{formatCurrency(retailSubtotal)}</strong></div>
                <div><span>Wholesale product subtotal</span><strong>{formatCurrency(wholesaleSubtotal)}</strong></div>
                <div><span>Retail allocated discount</span><strong>-{formatCurrency(retailDiscount)}</strong></div>
                <div><span>Wholesale allocated discount</span><strong>-{formatCurrency(wholesaleDiscount)}</strong></div>
                <div><span>Tax</span><strong>{formatCurrency(order.tax || 0)}</strong></div>
                <div><span>Delivery</span><strong>{formatCurrency(order.deliveryFee || 0)}</strong></div>
                <div><span>Order total</span><strong>{formatCurrency(order.total)}</strong></div>
                <div><span>Amount paid</span><strong>{formatCurrency(order.paymentStatus === "PAID" ? order.total : 0)}</strong></div>
              </section>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: 16,
                }}
              >
                <span>Payment Status</span>
                <StatusBadge status={order.paymentStatus} />
              </div>
            </section>
            <aside className={styles.panel}>
              <h3>Fulfilment Timeline</h3>
              {order.phone ? <a className={orderStyles.statusAction} href={(() => {
                const digits = String(order.phone).replace(/\D/g, "");
                const normalized = digits.startsWith("0") ? "254" + digits.slice(1) : digits.startsWith("254") ? digits : "254" + digits;
                return "https://wa.me/" + normalized + "?text=" + encodeURIComponent("Hello " + order.customer + ", regarding order " + order.orderNumber + ".");
              })()} target="_blank" rel="noreferrer">Contact customer via WhatsApp</a> : null}
              <div className={orderStyles.timeline}>
                {stages.map((stage, index) => {
                  const event = history.get(stage);
                  const className =
                    index < currentIndex
                      ? orderStyles.timelineDone
                      : index === currentIndex
                        ? orderStyles.timelineCurrent
                        : "";
                  return (
                    <div
                      className={`${orderStyles.timelineStep} ${className}`}
                      key={stage}
                    >
                      <strong>{stage.replaceAll("_", " ")}</strong>
                      <small>
                        {event
                          ? `${new Date(event.timestamp).toLocaleString("en-KE")} · ${event.staff}`
                          : "Pending"}
                      </small>
                    </div>
                  );
                })}
              </div>
              {transition && (
                <PermissionGuard permission={PERMISSIONS.ORDER_PROCESS}>
                  <div className={orderStyles.statusAction}>
                    <h4>Next action</h4>
                    <p>
                      Move this order forward to{" "}
                      {transition[0].replaceAll("_", " ")}.
                    </p>
                    <Button onClick={() => setConfirming(true)}>
                      {transition[1]}
                    </Button>
                  </div>
                </PermissionGuard>
              )}
            </aside>
          </div>
          <section className={styles.panel} style={{ marginTop: 18 }}>
            <h3>Staff Notes</h3>
            <div className={orderStyles.notes}>
              {order.notes.map((entry) => (
                <article className={orderStyles.note} key={entry.id}>
                  <div className={orderStyles.noteHead}>
                    <strong>{entry.author}</strong>
                    <span>{entry.timestamp}</span>
                  </div>
                  <p>{entry.message}</p>
                </article>
              ))}
            </div>
            <PermissionGuard permission={PERMISSIONS.ORDER_NOTES_CREATE}>
              <form className={orderStyles.noteForm} onSubmit={addNote}>
                <label htmlFor="staff-note">Add operational note</label>
                <textarea
                  id="staff-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Customer requested delivery after 3 PM."
                />
                <div>
                  <Button disabled={!note.trim()}>Add Note</Button>
                </div>
              </form>
            </PermissionGuard>
          </section>
          {confirming && (
            <div className={orderStyles.confirmOverlay}>
              <div
                className={orderStyles.confirm}
                role="dialog"
                aria-modal="true"
              >
                <h3>Confirm Status Change</h3>
                <p>
                  Mark order {order.orderNumber} as{" "}
                  {transition[0].replaceAll("_", " ")}?
                </p>
                <div className={orderStyles.confirmActions}>
                  <Button
                    variant="outline"
                    onClick={() => setConfirming(false)}
                  >
                    Cancel
                  </Button>
                  <Button onClick={progress} disabled={saving}>
                    {saving ? "Updating…" : "Confirm"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}
