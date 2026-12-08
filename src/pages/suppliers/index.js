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
import ConfirmDialog from "@/components/common/ConfirmDialog";
import PageSizeControl from "@/components/common/PageSizeControl";
import { supplierService } from "@/services/supplierService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
export default function Suppliers() {
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    location: "",
  });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [disable, setDisable] = useState(null);
  useEffect(() => {
    let active = true;
    supplierService
      .getSuppliers({ ...filters, page: page - 1, size })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [filters, page, size]);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  async function confirmDisable() {
    const updated = await supplierService.updateStatus(disable.id, "DISABLED");
    setResult((current) => ({
      ...current,
      content: current.content.map((item) =>
        item.id === updated.id ? { ...item, ...updated } : item,
      ),
    }));
    setDisable(null);
  }
  return (
    <AdminLayout permission={PERMISSIONS.SUPPLIER_VIEW}>
      <PageHeader
        title="Suppliers"
        description="Manage product sources, contacts and procurement relationships."
      >
        <PermissionGuard permission={PERMISSIONS.SUPPLIER_MANAGE}>
          <Button href="/suppliers/new">+ Add Supplier</Button>
        </PermissionGuard>
      </PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            placeholder="Search supplier, contact or email..."
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
          />
          <select
            className={styles.select}
            value={filters.status}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="">All statuses</option>
            <option>ACTIVE</option>
            <option>DISABLED</option>
          </select>
          <select
            className={styles.select}
            value={filters.location}
            onChange={(e) => update("location", e.target.value)}
          >
            <option value="">All locations</option>
            {["Nairobi", "Mombasa", "Kiambu", "Kisumu"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        {error ? (
          <ErrorState message={error} />
        ) : !result ? (
          <Loader label="Loading suppliers…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No suppliers found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Contact Person</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Location</th>
                    <th>Payment Terms</th>
                    <th>Products Supplied</th>
                    <th>Status</th>
                    <th>Last Purchase</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((supplier) => (
                    <tr key={supplier.id}>
                      <td>
                        <strong>{supplier.name}</strong>
                      </td>
                      <td>{supplier.contactPerson}</td>
                      <td>{supplier.phone}</td>
                      <td>{supplier.email}</td>
                      <td>{supplier.location}</td>
                      <td>{supplier.paymentTerms}</td>
                      <td>{supplier.productsSupplied}</td>
                      <td>
                        <StatusBadge status={supplier.status} />
                      </td>
                      <td>{supplier.lastPurchase || "—"}</td>
                      <td>
                        <div className={styles.actions}>
                          <Link
                            className={styles.action}
                            href={`/suppliers/${supplier.id}`}
                          >
                            View
                          </Link>
                          <PermissionGuard
                            permission={PERMISSIONS.SUPPLIER_MANAGE}
                          >
                            <Link
                              className={styles.action}
                              href={`/suppliers/${supplier.id}?edit=1`}
                            >
                              Edit
                            </Link>
                            <Link
                              className={styles.action}
                              href={`/purchase-orders/new?supplierId=${supplier.id}`}
                            >
                              Create PO
                            </Link>
                            {supplier.status !== "DISABLED" && (
                              <button
                                className={styles.action}
                                onClick={() => setDisable(supplier)}
                              >
                                Disable
                              </button>
                            )}
                          </PermissionGuard>
                        </div>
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
      <ConfirmDialog
        open={Boolean(disable)}
        title="Disable Supplier"
        message={`Disable ${disable?.name}? Existing purchase orders and receipts will remain available.`}
        confirmLabel="Disable"
        onCancel={() => setDisable(null)}
        onConfirm={confirmDisable}
      />
    </AdminLayout>
  );
}
