import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import CatalogPagination from "@/components/common/CatalogPagination";
import usePageSizePreference from "@/hooks/usePageSizePreference";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { inventoryService } from "@/services/inventoryService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";

export default function Inventory() {
  const router = useRouter();
  const routeStatus =
    typeof router.query.status === "string" ? router.query.status : "";
  const [filters, setFilters] = useState({
    search: "",
    warehouse: "",
    category: "",
  });
  const [status, setStatus] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = usePageSizePreference(
    "inventoryRowsPerPage",
    10,
  );
  const [result, setResult] = useState(null);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const effectiveStatus = status ?? routeStatus;
  useEffect(() => {
    let active = true;
    inventoryService
      .getInventory({
        ...filters,
        status: effectiveStatus,
        page,
        size: pageSize,
      })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [filters, effectiveStatus, page, pageSize]);
  useEffect(() => {
    let active = true;
    inventoryService.getReceivingOptions().then((data) => {
      if (active) setOptions(data);
    });
    return () => {
      active = false;
    };
  }, []);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(0);
  };
  return (
    <AdminLayout permission={PERMISSIONS.INVENTORY_VIEW}>
      <PageHeader
        title="Inventory"
        description="Physical, reserved and available stock across every warehouse."
      >
        <PermissionGuard permission={PERMISSIONS.INVENTORY_RECEIVE}>
          <CatalogActionButton action="package" href="/inventory/stock-in" />
        </PermissionGuard>
        <PermissionGuard permission={PERMISSIONS.INVENTORY_ADJUST}>
          <CatalogActionButton action="sliders" href="/inventory/adjustments" />
        </PermissionGuard>
      </PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
            placeholder="Search SKU or product..."
          />
          <select
            className={styles.select}
            value={filters.warehouse}
            onChange={(e) => update("warehouse", e.target.value)}
          >
            <option value="">All warehouses</option>
            {options?.warehouses.map((warehouse) => (
              <option value={warehouse.id} key={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
          <select
            className={styles.select}
            value={filters.category}
            onChange={(e) => update("category", e.target.value)}
          >
            <option value="">All categories</option>
            {[
              ...new Set(
                options?.products.map((product) => product.category) || [],
              ),
            ].map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          <select
            className={styles.select}
            value={effectiveStatus}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All stock states</option>
            <option>IN_STOCK</option>
            <option>LOW_STOCK</option>
            <option>OUT_OF_STOCK</option>
          </select>
        </div>
        {error ? (
          <ErrorState message={error} />
        ) : !result ? (
          <Loader label="Loading inventory…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No inventory records found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Warehouse</th>
                    <th>Physical Stock</th>
                    <th>Reserved</th>
                    <th>Available</th>
                    <th>Damaged</th>
                    <th>Reorder Level</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.sku}</strong>
                      </td>
                      <td>
                        {row.product}
                        <div className={styles.muted}>{row.category}</div>
                      </td>
                      <td>{row.warehouse.name}</td>
                      <td>{row.physicalStock}</td>
                      <td>{row.reserved}</td>
                      <td>
                        <strong>{row.available}</strong>
                      </td>
                      <td>{row.damaged}</td>
                      <td>{row.reorderLevel}</td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td>
                        <CatalogActionButton
                          action="movements"
                          href={`/inventory/movements?productId=${row.productId}&warehouseId=${row.warehouse.id}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.mobileProducts}>
              {result.content.map((row) => (
                <article className={styles.mobileProductCard} key={row.id}>
                  <div className={styles.mobileProductTop}>
                    <div className={styles.mobileProductTitle}>
                      <strong>{row.product}</strong>
                      <span>SKU: {row.sku}</span>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                  <dl className={styles.mobileProductDetails}>
                    <div>
                      <dt>Category</dt>
                      <dd>{row.category}</dd>
                    </div>
                    <div>
                      <dt>Warehouse</dt>
                      <dd>{row.warehouse.name}</dd>
                    </div>
                    <div>
                      <dt>Physical stock</dt>
                      <dd>{row.physicalStock}</dd>
                    </div>
                    <div>
                      <dt>Reserved</dt>
                      <dd>{row.reserved}</dd>
                    </div>
                    <div>
                      <dt>Available</dt>
                      <dd>{row.available}</dd>
                    </div>
                    <div>
                      <dt>Damaged</dt>
                      <dd>{row.damaged}</dd>
                    </div>
                    <div>
                      <dt>Reorder level</dt>
                      <dd>{row.reorderLevel}</dd>
                    </div>
                  </dl>
                  <div className={styles.mobileProductActions}>
                    <CatalogActionButton
                      action="movements"
                      href={`/inventory/movements?productId=${row.productId}&warehouseId=${row.warehouse.id}`}
                    />
                  </div>
                </article>
              ))}
            </div>
            <CatalogPagination
              count={result.totalElements}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              onRowsPerPageChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(0);
              }}
              page={page}
              rowsPerPage={pageSize}
            />
          </>
        )}
      </section>
    </AdminLayout>
  );
}
