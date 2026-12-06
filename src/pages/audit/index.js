import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import Pagination from "@/components/common/Pagination";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import { auditService } from "@/services/auditService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
export default function Audit() {
  const [filters, setFilters] = useState({
    search: "",
    date: "",
    user: "",
    role: "",
    action: "",
    entity: "",
  });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    auditService
      .getAuditLogs({ ...filters, page: page - 1, size: 20 })
      .then((data) => {
        if (active) setResult(data);
      });
    return () => {
      active = false;
    };
  }, [filters, page]);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  return (
    <AdminLayout permission={PERMISSIONS.AUDIT_VIEW}>
      <PageHeader
        title="Audit Logs"
        description="Immutable staff and system activity. Audit data is read-only."
      />
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
            placeholder="Search order, SKU, user or record..."
          />
          <input
            className={styles.select}
            type="date"
            value={filters.date}
            onChange={(e) => update("date", e.target.value)}
          />
          <select
            className={styles.select}
            value={filters.user}
            onChange={(e) => update("user", e.target.value)}
          >
            <option value="">All users</option>
            <option>Arnon Otieno</option>
            <option>Faith Wambui</option>
            <option>David Ouma</option>
            <option>Mercy Njeri</option>
          </select>
          <select
            className={styles.select}
            value={filters.role}
            onChange={(e) => update("role", e.target.value)}
          >
            <option value="">All roles</option>
            <option>OWNER</option>
            <option>ADMIN</option>
            <option>INVENTORY_STAFF</option>
            <option>ORDER_STAFF</option>
          </select>
          <select
            className={styles.select}
            value={filters.action}
            onChange={(e) => update("action", e.target.value)}
          >
            <option value="">All actions</option>
            <option>Received Stock</option>
            <option>Adjusted Inventory</option>
            <option>Updated Order</option>
            <option>Created Purchase Order</option>
            <option>Created Transfer</option>
          </select>
          <select
            className={styles.select}
            value={filters.entity}
            onChange={(e) => update("entity", e.target.value)}
          >
            <option value="">All entities</option>
            <option>StockReceipt</option>
            <option>Product</option>
            <option>Order</option>
            <option>PurchaseOrder</option>
            <option>WarehouseTransfer</option>
            <option>StaffUser</option>
          </select>
        </div>
        {!result ? (
          <Loader label="Loading audit records…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No audit records found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>User</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Record</th>
                    <th>Description</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((row) => (
                    <tr key={row.id}>
                      <td>{new Date(row.timestamp).toLocaleString("en-KE")}</td>
                      <td>
                        <strong>{row.user}</strong>
                      </td>
                      <td>{row.role.replaceAll("_", " ")}</td>
                      <td>{row.action}</td>
                      <td>{row.entity}</td>
                      <td>{row.record}</td>
                      <td>{row.description}</td>
                      <td>{row.ip}</td>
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
