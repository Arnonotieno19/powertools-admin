import { useEffect, useState } from "react";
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
import PageSizeControl from "@/components/common/PageSizeControl";
import PermissionGuard from "@/components/auth/PermissionGuard";
import { purchaseOrderService } from "@/services/purchaseOrderService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import { downloadCsv } from "@/utils/csv";
import { fetchAllFiltered, downloadXlsx, downloadPdf, exportMetadata } from "@/utils/dataExport";
import styles from "@/styles/Tables.module.css";
export default function PurchaseOrders() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  useEffect(() => {
    let active = true;
    purchaseOrderService
      .getPurchaseOrders({ search, status, page: page - 1, size })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [search, status, page, size]);
  const exportColumns = [["number", "PO Number"], ["supplierName", "Supplier"], ["warehouseName", "Warehouse"], ["itemCount", "Items"], ["orderDate", "Order Date"], ["expectedDate", "Expected Date"], ["status", "Status"], ["receivedSummary", "Received"]];
  function mapRows(rows) { return rows.map(order => ({ ...order, warehouseName: order.warehouse?.name || "", itemCount: order.items?.length || 0, receivedSummary: `${order.receivedUnits}/${order.orderedUnits}` })); }
  async function exportAll(format) {
    setExportBusy(true);
    try {
      const records = mapRows(await fetchAllFiltered(purchaseOrderService.getPurchaseOrders, { search, status }));
      if (!records.length) return;
      const metadata = exportMetadata({ search, status });
      if (format === "csv") {
        const rows = [
      [
        "PO Number",
        "Supplier",
        "Warehouse",
        "Items",
        "Order Date",
        "Expected Date",
        "Status",
        "Received",
      ],
      ...records.map((order) => [
        order.number,
        order.supplierName,
        order.warehouseName,
        order.items.length,
        order.orderDate,
        order.expectedDate,
        order.status,
        `${order.receivedUnits}/${order.orderedUnits}`,
      ]),
        ];
        downloadCsv("wajuzi-purchase-orders-filtered.csv", rows);
      } else if (format === "xlsx") await downloadXlsx("wajuzi-purchase-orders-filtered.xlsx", "Purchase Orders", exportColumns, records, metadata);
      else downloadPdf("wajuzi-purchase-orders-filtered.pdf", "Purchase Orders", exportColumns, records, metadata);
    } catch (e) { setError(e.message || "The complete filtered purchase order export failed."); }
    finally { setExportBusy(false); }
  }
  return (
    <AdminLayout permission={PERMISSIONS.PURCHASE_ORDER_VIEW}>
      <PageHeader
        title="Purchase Orders"
        description="Manage procurement and supplier orders."
      >
        <Button variant="outline" onClick={() => exportAll("csv")} disabled={!result?.totalElements || exportBusy}>
          {exportBusy ? "Preparing export…" : "Export all filtered CSV"}
        </Button>
        <Button variant="outline" onClick={() => exportAll("xlsx")} disabled={!result?.totalElements || exportBusy}>Export XLSX</Button>
        <Button variant="outline" onClick={() => exportAll("pdf")} disabled={!result?.totalElements || exportBusy}>Export PDF</Button>
        <PermissionGuard permission={PERMISSIONS.PURCHASE_ORDER_CREATE}>
          <Button href="/purchase-orders/new">Create Purchase Order</Button>
        </PermissionGuard>
      </PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            placeholder="Search PO number or supplier..."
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
            {[
              "DRAFT",
              "APPROVED",
              "SENT",
              "PARTIALLY_RECEIVED",
              "RECEIVED",
              "CLOSED",
              "CANCELLED",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        {error ? (
          <ErrorState message={error} />
        ) : !result ? (
          <Loader label="Loading purchase orders…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No purchase orders found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>PO Number</th>
                    <th>Supplier</th>
                    <th>Warehouse</th>
                    <th>Items</th>
                    <th>Order Date</th>
                    <th>Expected Date</th>
                    <PermissionGuard
                      permission={PERMISSIONS.PROCUREMENT_COST_VIEW}
                    >
                      <th>Total</th>
                    </PermissionGuard>
                    <th>Status</th>
                    <th>Received</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.number}</strong>
                      </td>
                      <td>{order.supplierName}</td>
                      <td>{order.warehouse.name}</td>
                      <td>{order.items.length}</td>
                      <td>{order.orderDate}</td>
                      <td>{order.expectedDate}</td>
                      <PermissionGuard
                        permission={PERMISSIONS.PROCUREMENT_COST_VIEW}
                      >
                        <td>{formatCurrency(order.totals.total)}</td>
                      </PermissionGuard>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>
                        {order.receivedUnits} / {order.orderedUnits}
                      </td>
                      <td>
                        <Link
                          className={styles.action}
                          href={`/purchase-orders/${order.id}`}
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pages={result.totalPages}
              onChange={setPage}
            />
            <PageSizeControl value={size} onChange={(next) => { setSize(next); setPage(1); }} />
          </>
        )}
      </section>
    </AdminLayout>
  );
}
