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
import PermissionGuard from "@/components/auth/PermissionGuard";
import { purchaseOrderService } from "@/services/purchaseOrderService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Tables.module.css";
export default function PurchaseOrders() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    purchaseOrderService
      .getPurchaseOrders({ search, status, page: page - 1, size: 10 })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [search, status, page]);
  function exportCsv() {
    if (!result) return;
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
      ...result.content.map((order) => [
        order.number,
        order.supplierName,
        order.warehouse.name,
        order.items.length,
        order.orderDate,
        order.expectedDate,
        order.status,
        `${order.receivedUnits}/${order.orderedUnits}`,
      ]),
    ];
    const blob = new Blob([rows.map((row) => row.join(",")).join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "purchase-orders.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <AdminLayout permission={PERMISSIONS.PURCHASE_ORDER_VIEW}>
      <PageHeader
        title="Purchase Orders"
        description="Manage procurement and supplier orders."
      >
        <Button variant="outline" onClick={exportCsv}>
          Export
        </Button>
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
          </>
        )}
      </section>
    </AdminLayout>
  );
}
