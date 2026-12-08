import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { orderService } from "@/services/orderService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { fetchAllFiltered, downloadXlsx, downloadPdf, exportMetadata } from "@/utils/dataExport";
import { downloadCsv } from "@/utils/csv";

const statuses = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "PENDING_PAYMENT",
  "PAID",
  "PROCESSING",
  "PACKED",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
];
export default function Orders() {
  const router = useRouter();
  const routeStatus =
    typeof router.query.status === "string" ? router.query.status : "";
  const deliveryView = router.pathname === "/orders/deliveries" || router.query.view === "deliveries";
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [orderType, setOrderType] = useState("");
  const [customerAccountType, setCustomerAccountType] = useState("");
  const [checkoutChannel, setCheckoutChannel] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [size, setSize] = useState(30);
  const [retry, setRetry] = useState(0);
  const [statusOverride, setStatus] = useState(null);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const status = statusOverride ?? (deliveryView && !["READY_FOR_DISPATCH", "SHIPPED", "DELIVERED"].includes(routeStatus) ? "" : routeStatus);
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let active = true;
    (deliveryView ? orderService.getDeliveries : orderService.getOrders)
      .call(orderService, { search: searchQuery, status, paymentStatus, orderType, customerAccountType, checkoutChannel, from, to, page: page - 1, size })
      .then((data) => {
        if (active) { setResult(data); setError(""); }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [searchQuery, status, paymentStatus, orderType, customerAccountType, checkoutChannel, from, to, page, size, retry, deliveryView]);
  const resetFilters = () => {
    setSearch("");
    setSearchQuery("");
    setStatus("");
    setPaymentStatus("");
    setOrderType("");
    setCustomerAccountType("");
    setCheckoutChannel("");
    setFrom("");
    setTo("");
    setPage(1);
  };
  const exportColumns = [["orderNumber", "Order"], ["customer", "Customer"], ["customerAccountType", "Customer account type"], ["checkoutChannel", "Checkout channel"], ["phone", "Phone"], ["type", "Order classification"], ["items", "Item quantity"], ["date", "Date"], ["paymentStatus", "Payment status"], ["status", "Fulfilment status"], ["delivery", "Delivery"], ["total", "Total KES"]];
  async function exportAll(format) {
    setExportBusy(true);
    try {
      const filters = { search: searchQuery, status, paymentStatus, orderType, customerAccountType, checkoutChannel, from, to };
      const records = await fetchAllFiltered(orderService.getOrders, filters);
      const metadata = exportMetadata(filters);
      if (format === "xlsx") await downloadXlsx("wajuzi-orders-filtered.xlsx", "Orders", exportColumns, records, metadata);
      else if (format === "pdf") downloadPdf("wajuzi-orders-filtered.pdf", "Orders", exportColumns, records, metadata);
      else downloadCsv("wajuzi-orders-filtered.csv", [["Order", "Customer", "Customer account type", "Checkout channel", "Phone", "Order classification", "Item quantity", "Date", "Payment status", "Fulfilment status", "Delivery", "Total KES"], ...records.map(order => [order.orderNumber, order.customer, order.customerAccountType, order.checkoutChannel, order.phone, order.type, order.items, order.date, order.paymentStatus, order.status, order.delivery, order.total])]);
    } catch (e) { setError(e.message || "The complete filtered order export failed."); }
    finally { setExportBusy(false); }
  }
  return (
    <AdminLayout permission={PERMISSIONS.ORDER_VIEW}>
      <PageHeader
        title={deliveryView ? "Deliveries" : "Orders"}
        description={deliveryView ? "Track orders ready for dispatch, in transit and delivered." : "Process retail and wholesale orders through fulfilment."}
      >
        <Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("csv")}>{exportBusy ? "Preparing export…" : "Export filtered CSV"}</Button>
        <Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("xlsx")}>Export XLSX</Button>
        <Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("pdf")}>Export PDF</Button>
      </PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            placeholder="Search order, customer or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            className={styles.select}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {(deliveryView ? ["READY_FOR_DISPATCH", "SHIPPED", "DELIVERED"] : statuses).map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select className={styles.select} value={paymentStatus} aria-label="Payment status" onChange={(e) => { setPaymentStatus(e.target.value); setPage(1); }}>
            <option value="">All payment statuses</option>
            {["PENDING", "INITIATED", "PENDING_VERIFICATION", "PARTIALLY_PAID", "PAID", "FAILED", "CANCELLED", "REFUNDED", "PARTIALLY_REFUNDED"].map((item) => <option key={item}>{item}</option>)}
          </select>
          {!deliveryView && <select className={styles.select} value={orderType} aria-label="Order classification" onChange={(e) => { setOrderType(e.target.value); setPage(1); }}><option value="">All classifications</option>{["RETAIL", "WHOLESALE", "MIXED"].map((item) => <option key={item} value={item}>{item === "MIXED" ? "Mixed" : item === "WHOLESALE" ? "Wholesale" : "Retail"}</option>)}</select>}
          {!deliveryView && <select className={styles.select} value={customerAccountType} aria-label="Customer account type" onChange={(e) => { setCustomerAccountType(e.target.value); setPage(1); }}><option value="">All customer types</option><option value="RETAIL">Retail customer</option><option value="WHOLESALE">Wholesale customer</option></select>}
          {!deliveryView && <select className={styles.select} value={checkoutChannel} aria-label="Checkout channel" onChange={(e) => { setCheckoutChannel(e.target.value); setPage(1); }}><option value="">All checkout channels</option><option value="ONLINE">Online checkout</option><option value="WHATSAPP">WhatsApp</option></select>}
          <label className={styles.dateFilter}>From <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></label>
          <label className={styles.dateFilter}>To <input type="date" min={from || undefined} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></label>
          <button type="button" className={styles.action} onClick={resetFilters}>Reset filters</button>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={() => setRetry((value) => value + 1)} />
        ) : !result ? (
          <Loader label="Loading orders…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No orders found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Account type</th>
                    <th>Type</th>
                    <th>Channel</th>
                    <th>Items</th>
                    <th>Date</th>
                    <th>Payment</th>
                    <th>Fulfilment</th>
                    <th>Delivery</th>
                    <th>Assigned Staff</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.orderNumber}</strong>
                      </td>
                      <td>
                        {order.customer}
                        <div className={styles.muted}>{order.phone}</div>
                      </td>
                      <td>{order.customerAccountType === "WHOLESALE" ? "Wholesale" : "Retail"}</td>
                      <td>
                        {order.type === "MIXED" ? "Mixed" : order.type === "WHOLESALE" ? "Wholesale" : "Retail"}
                      </td>
                      <td>{order.checkoutChannel === "WHATSAPP" ? "WhatsApp" : "Online"}</td>
                      <td>{order.items}</td>
                      <td>{order.date}</td>
                      <td>
                        <StatusBadge status={order.paymentStatus} />
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>{order.delivery}</td>
                      <td>{order.assignedStaff}</td>
                      <td>
                        <Link
                          className={`${styles.action} ${styles.viewOrder}`}
                          href={`/orders/${order.id}`}
                        >
                          <VisibilityOutlinedIcon fontSize="small" /> View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.summary}>
              {result.totalElements} orders · Page {result.page + 1} of{" "}
              {result.totalPages}
            </div>
            <div className={styles.toolbar}>
              <label className={styles.dateFilter}>Rows per page <select className={styles.select} value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(1); }}><option value={30}>30</option><option value={50}>50</option><option value={75}>75</option></select></label>
            </div>
            <Pagination
              page={page}
              pages={result.totalPages}
              onChange={setPage}
            />
          </>
        )}
      </section>
    </AdminLayout>
  );
}
