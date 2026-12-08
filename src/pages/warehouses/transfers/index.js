import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import PageSizeControl from "@/components/common/PageSizeControl";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import PermissionGuard from "@/components/auth/PermissionGuard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { warehouseService } from "@/services/warehouseService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
export default function Transfers() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [result, setResult] = useState(null);
  const [receiving, setReceiving] = useState(null);
  useEffect(() => {
    let active = true;
    warehouseService
      .getTransfers({ search, status, page: page - 1, size })
      .then((data) => {
        if (active) setResult(data);
      });
    return () => {
      active = false;
    };
  }, [search, status, page, size]);
  async function confirmReceive() {
    const updated = await warehouseService.receiveTransfer(receiving.id);
    setResult((current) => ({
      ...current,
      content: current.content.map((item) =>
        item.id === updated.id ? updated : item,
      ),
    }));
    setReceiving(null);
  }
  return (
    <AdminLayout permission={PERMISSIONS.TRANSFER_VIEW}>
      <PageHeader
        title="Warehouse Transfers"
        description="Track stock moving between Wajuzi Power Tools locations."
      >
        <PermissionGuard permission={PERMISSIONS.TRANSFER_CREATE}>
          <Button href="/warehouses/transfers/new">Create Transfer</Button>
        </PermissionGuard>
      </PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search transfer or warehouse..."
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
            <option>DRAFT</option>
            <option>IN_TRANSIT</option>
            <option>RECEIVED</option>
            <option>CANCELLED</option>
          </select>
        </div>
        {!result ? (
          <Loader label="Loading transfers…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No transfers found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Transfer Number</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Items</th>
                    <th>Units</th>
                    <th>Created By</th>
                    <th>Created Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((transfer) => (
                    <tr key={transfer.id}>
                      <td>
                        <strong>{transfer.transferNumber}</strong>
                      </td>
                      <td>{transfer.source}</td>
                      <td>{transfer.destination}</td>
                      <td>{transfer.items.length}</td>
                      <td>{transfer.totalUnits}</td>
                      <td>{transfer.createdBy}</td>
                      <td>
                        {new Date(transfer.createdDate).toLocaleDateString(
                          "en-KE",
                        )}
                      </td>
                      <td>
                        <StatusBadge status={transfer.status} />
                      </td>
                      <td>
                        {transfer.status === "IN_TRANSIT" && (
                          <PermissionGuard
                            permission={PERMISSIONS.TRANSFER_RECEIVE}
                          >
                            <button
                              className={styles.action}
                              onClick={() => setReceiving(transfer)}
                            >
                              Receive
                            </button>
                          </PermissionGuard>
                        )}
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
        open={Boolean(receiving)}
        title="Receive Warehouse Transfer"
        message={`Receive ${receiving?.transferNumber} into ${receiving?.destination}? This will create TRANSFER_IN movements.`}
        confirmLabel="Receive Transfer"
        variant="primary"
        onCancel={() => setReceiving(null)}
        onConfirm={confirmReceive}
      />
    </AdminLayout>
  );
}
