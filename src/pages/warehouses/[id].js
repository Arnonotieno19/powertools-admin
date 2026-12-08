import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import PageSizeControl from "@/components/common/PageSizeControl";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import EmptyState from "@/components/common/EmptyState";
import { warehouseService } from "@/services/warehouseService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Forms.module.css";
import tableStyles from "@/styles/Tables.module.css";
export default function WarehouseDetail() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [warehouse, setWarehouse] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    warehouseService
      .getWarehouse(router.query.id, {
        search,
        status,
        page: page - 1,
        size,
      })
      .then((data) => {
        if (active) {
          if (data) setWarehouse(data);
          else setError("Warehouse not found.");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.id, search, status, page, size]);
  return (
    <AdminLayout permission={PERMISSIONS.WAREHOUSE_VIEW}>
      <PageHeader
        title={warehouse?.name || "Warehouse"}
        description="Location details and warehouse-specific inventory."
      >
        <Button href="/warehouses" variant="outline">
          Back
        </Button>
        <Button href={`/warehouses/transfers/new?source=${router.query.id}`}>
          Create Transfer
        </Button>
      </PageHeader>
      {error ? (
        <ErrorState message={error} />
      ) : !warehouse ? (
        <Loader label="Loading warehouse…" />
      ) : (
        <>
          <section className={styles.panel}>
            <div className={styles.meta}>
              {[
                ["Code", warehouse.code],
                ["Location", warehouse.location],
                ["Address", warehouse.address],
                ["Manager", warehouse.manager],
                ["Phone", warehouse.phone],
                [
                  "Status",
                  <StatusBadge
                    key="warehouse-status"
                    status={warehouse.status}
                  />,
                ],
              ].map(([key, value]) => (
                <div className={styles.metaItem} key={key}>
                  <small>{key}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <div className={styles.meta} style={{ marginTop: 14 }}>
              {[
                ["Total SKUs", warehouse.totalSkus],
                ["Available Units", warehouse.availableUnits],
                ["Reserved Units", warehouse.reservedUnits],
                ["Damaged Units", warehouse.damagedUnits],
                ["Low Stock", warehouse.lowStock],
                ["Out of Stock", warehouse.outOfStock],
              ].map(([key, value]) => (
                <div className={styles.metaItem} key={key}>
                  <small>{key}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </section>
          <section className={tableStyles.panel} style={{ marginTop: 18 }}>
            <div className={tableStyles.toolbar}>
              <SearchInput
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search SKU or product..."
              />
              <select
                className={tableStyles.select}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All stock statuses</option>
                <option>IN_STOCK</option>
                <option>LOW_STOCK</option>
                <option>OUT_OF_STOCK</option>
              </select>
            </div>
            {warehouse.inventory.content.length === 0 ? (
              <EmptyState title="No matching inventory" />
            ) : (
              <>
                <div className={tableStyles.wrap}>
                  <table className={tableStyles.table}>
                    <thead>
                      <tr>
                        <th>SKU</th>
                        <th>Product</th>
                        <th>Available</th>
                        <th>Reserved</th>
                        <th>Damaged</th>
                        <th>Reorder Level</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {warehouse.inventory.content.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.sku}</strong>
                          </td>
                          <td>{item.product}</td>
                          <td>{item.available}</td>
                          <td>{item.reserved}</td>
                          <td>{item.damaged}</td>
                          <td>{item.reorderLevel}</td>
                          <td>
                            <StatusBadge status={item.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={page}
                  pages={warehouse.inventory.totalPages}
                  onChange={setPage}
                />
                <PageSizeControl value={size} onChange={(next) => { setSize(next); setPage(1); }} />
              </>
            )}
          </section>
        </>
      )}
    </AdminLayout>
  );
}
