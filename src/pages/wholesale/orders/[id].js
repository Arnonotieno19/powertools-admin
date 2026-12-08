import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/common/StatusBadge";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { orderService } from "@/services/orderService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";

const nextStatus = { PAID: "PROCESSING", PROCESSING: "PACKED", PACKED: "READY_FOR_DISPATCH", READY_FOR_DISPATCH: "SHIPPED", SHIPPED: "DELIVERED" };
export default function WholesaleOrderDetails() {
  const router = useRouter();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [delivery, setDelivery] = useState({ assignedStaff: "", courier: "", trackingNumber: "", proofUrl: "", proofNote: "" });
  useEffect(() => {
    if (!router.isReady || !router.query.id) return undefined;
    let active = true;
    orderService.getWholesaleOrder(router.query.id).then(data => { if (active) { setOrder(data); setDelivery({ assignedStaff: data.deliveryDetails?.assignedStaff || "", courier: data.deliveryDetails?.courier || "", trackingNumber: data.deliveryDetails?.trackingNumber || "", proofUrl: data.deliveryDetails?.proofUrl || "", proofNote: data.deliveryDetails?.proofNote || "" }); setError(""); } }).catch(e => { if (active) setError(e.message || "Wholesale order could not be loaded."); });
    return () => { active = false; };
  }, [router.isReady, router.query.id, reloadKey]);
  const load = () => setReloadKey(value => value + 1);
  async function advance() {
    if (!order || !nextStatus[order.status]) return;
    setBusy(true); setError("");
    try { setOrder(await orderService.updateWholesaleStatus(order.id, nextStatus[order.status], note || undefined)); setNote(""); setMessage(`Order moved to ${nextStatus[order.status].replaceAll("_", " ")}.`); }
    catch (e) { setError(e.message || "The wholesale order could not be updated."); }
    finally { setBusy(false); }
  }
  async function addNote(event) { event.preventDefault(); if (!note.trim()) return; setBusy(true); setError(""); try { await orderService.addWholesaleNote(order.id, note.trim()); setNote(""); setMessage("Note added."); load(); } catch (e) { setError(e.message || "Note could not be added."); } finally { setBusy(false); } }
  async function saveDelivery(event) { event.preventDefault(); setBusy(true); setError(""); try { setOrder(await orderService.updateWholesaleDelivery(order.id, delivery)); setMessage("Wholesale delivery details saved."); } catch (e) { setError(e.message || "Delivery details could not be saved."); } finally { setBusy(false); } }
  return <AdminLayout permission={PERMISSIONS.WHOLESALE_ORDER_VIEW}>
    <PageHeader title={order ? `Wholesale order ${order.orderNumber}` : "Wholesale order"} description="Wholesale order details and fulfilment history."><Button variant="outline" href="/wholesale/orders">Back to Wholesale Orders</Button></PageHeader>
    {error && <ErrorState message={error} onRetry={load} />}
    {!order && !error ? <Loader label="Loading wholesale order…" /> : order && <>
      {message && <p role="status">{message}</p>}
      <section className={styles.panel} style={{ padding: 20 }}>
        <h2>Order overview</h2><p><strong>Customer:</strong> {order.customer} · {order.phone}</p><p><strong>Date:</strong> {order.date}</p><p><strong>Fulfilment:</strong> <StatusBadge status={order.status} /> <strong>Payment:</strong> <StatusBadge status={order.paymentStatus} /></p><p><strong>Delivery:</strong> {order.delivery}</p><p><strong>Address:</strong> {order.address}</p><p><strong>Total:</strong> KES {Number(order.total || 0).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</p>
        {nextStatus[order.status] && <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}><label style={{ flex: "1 1 280px" }}>Optional status note<textarea value={note} onChange={e => setNote(e.target.value)} rows={2} /></label><Button disabled={busy} onClick={advance}>{busy ? "Saving…" : `Move to ${nextStatus[order.status].replaceAll("_", " ")}`}</Button></div>}
      </section>
      <section className={styles.panel} style={{ padding: 20, marginTop: 16 }}><h2>Items</h2><div className={styles.wrap}><table className={styles.table}><thead><tr><th>Product</th><th>SKU</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{(order.orderItems || []).map((item, index) => <tr key={`${item.variantId}-${index}`}><td>{item.name}</td><td>{item.sku}</td><td>{item.quantity}</td><td>KES {Number(item.unitPrice || 0).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</td><td>KES {Number(item.subtotal || 0).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</td></tr>)}</tbody></table></div></section>
      <section className={styles.panel} style={{ padding: 20, marginTop: 16 }}><h2>Order timeline</h2>{(order.timeline || []).length ? order.timeline.map((item, index) => <p key={`${item.stage}-${index}`}><strong>{item.stage.replaceAll("_", " ")}</strong> · {item.timestamp ? new Date(item.timestamp).toLocaleString("en-KE") : ""} {item.staff ? `· ${item.staff}` : ""} {item.note ? `— ${item.note}` : ""}</p>) : <p>No recorded timeline events.</p>}</section>
      <section className={styles.panel} style={{ padding: 20, marginTop: 16 }}><h2>Delivery details</h2><form onSubmit={saveDelivery} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12 }}>
        {[["assignedStaff", "Assigned staff"], ["courier", "Courier"], ["trackingNumber", "Tracking number"], ["proofUrl", "Proof URL"]].map(([key, label]) => <label key={key}>{label}<input value={delivery[key]} onChange={e => setDelivery(current => ({ ...current, [key]: e.target.value }))} /></label>)}
        <label style={{ gridColumn: "1 / -1" }}>Delivery note<textarea value={delivery.proofNote} onChange={e => setDelivery(current => ({ ...current, proofNote: e.target.value }))} rows={2} /></label><div><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save delivery details"}</Button></div>
      </form></section>
      <section className={styles.panel} style={{ padding: 20, marginTop: 16 }}><h2>Internal notes</h2>{(order.notes || []).map(item => <p key={item.id}><strong>{item.author}</strong> · {item.timestamp ? new Date(item.timestamp).toLocaleString("en-KE") : ""}<br />{item.message}</p>)}<form onSubmit={addNote}><label>New note<textarea value={note} onChange={e => setNote(e.target.value)} rows={3} /></label><Button type="submit" disabled={busy || !note.trim()}>Add note</Button></form></section>
    </>}
  </AdminLayout>;
}
