import { useEffect, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import Pagination from "@/components/common/Pagination";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { auditService } from "@/services/auditService";
import { downloadCsv } from "@/utils/csv";
import { fetchAllFiltered, downloadXlsx, downloadPdf, exportMetadata } from "@/utils/dataExport";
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
  const [error, setError] = useState("");
  const [size, setSize] = useState(30);
  const [requestKey, setRequestKey] = useState(0);
  const [exportBusy, setExportBusy] = useState(false);
  useEffect(() => {
    let active = true;
    auditService
      .getAuditLogs({ ...filters, page: page - 1, size })
      .then((data) => { if (active) { setResult(data); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError.message || "Audit records could not be loaded."); });
    return () => {
      active = false;
    };
  }, [filters, page, size, requestKey]);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  const exportColumns = [["timestamp", "Timestamp"], ["user", "User"], ["role", "Role"], ["action", "Action"], ["entity", "Entity"], ["record", "Record"], ["description", "Description"], ["ip", "IP"]];
  async function exportAll(format) {
    setExportBusy(true);
    try {
      const rows = await fetchAllFiltered(auditService.getAuditLogs, filters);
      if (!rows.length) return;
      const metadata = exportMetadata(filters);
      if (format === "csv") downloadCsv("wajuzi-audit-filtered.csv", [
      ["Timestamp", "User", "Role", "Action", "Entity", "Record", "Description", "IP"],
      ...rows.map((row) => [row.timestamp, row.user, row.role, row.action, row.entity, row.record, row.description, row.ip]),
      ]);
      else if (format === "xlsx") await downloadXlsx("wajuzi-audit-filtered.xlsx", "Audit Logs", exportColumns, rows, metadata);
      else downloadPdf("wajuzi-audit-filtered.pdf", "Audit Logs", exportColumns, rows, metadata);
    } catch (e) { setError(e.message || "The complete filtered audit export failed."); }
    finally { setExportBusy(false); }
  }
  return (
    <AdminLayout permission={PERMISSIONS.AUDIT_VIEW}>
      <PageHeader
        title="Audit Logs"
        description="Immutable staff and system activity. Audit data is read-only."
      ><Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("csv")}>{exportBusy ? "Preparing export…" : "Export all filtered CSV"}</Button><Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("xlsx")}>Export XLSX</Button><Button variant="outline" disabled={!result?.totalElements || exportBusy} onClick={() => exportAll("pdf")}>Export PDF</Button></PageHeader>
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
          <input className={styles.select} aria-label="Staff name" placeholder="Exact staff name" value={filters.user} onChange={(e) => update("user", e.target.value)} />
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
            <option>WHOLESALE_ORDER_STAFF</option>
          </select>
          <input className={styles.select} aria-label="Action name" placeholder="Exact action" value={filters.action} onChange={(e) => update("action", e.target.value)} />
          <input className={styles.select} aria-label="Entity type" placeholder="Exact entity" value={filters.entity} onChange={(e) => update("entity", e.target.value)} />
          <button type="button" onClick={() => { setFilters({ search: "", date: "", user: "", role: "", action: "", entity: "" }); setPage(1); }}>Reset filters</button>
        </div>
        {error ? <ErrorState message={error} onRetry={() => setRequestKey((key) => key + 1)} /> : !result ? (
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
            <label className={styles.pageSize}>Rows per page <select value={size} onChange={(event) => { setSize(Number(event.target.value)); setPage(1); }}>{[30, 50, 75].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          </>
        )}
      </section>
    </AdminLayout>
  );
}
