import { useMediaQuery, Pagination, TablePagination } from "@mui/material";

function PageActions({ count, page, rowsPerPage, onPageChange }) {
  const mobile = useMediaQuery("(max-width: 560px)");
  const pages = Math.max(1, Math.ceil(count / rowsPerPage));
  if (count === 0 || pages <= 1) return null;
  return (
    <Pagination
      boundaryCount={1}
      count={pages}
      onChange={(event, nextPage) => onPageChange(event, nextPage - 1)}
      page={page + 1}
      siblingCount={mobile ? 0 : 1}
      size="small"
      showFirstButton
      showLastButton
      sx={{
        "& .MuiPaginationItem-root": { borderRadius: "4px", color: "#475569" },
        "& .MuiPaginationItem-root.Mui-selected": {
          backgroundColor: "#ff9900",
          color: "#171717",
        },
        "& .MuiPaginationItem-root.Mui-selected:hover": {
          backgroundColor: "#ec8d00",
        },
      }}
    />
  );
}

export default function CatalogPagination({
  count,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
}) {
  return (
    <TablePagination
      component="div"
      count={count}
      page={page}
      rowsPerPage={rowsPerPage}
      rowsPerPageOptions={[30, 50, 75]}
      onPageChange={onPageChange}
      onRowsPerPageChange={onRowsPerPageChange}
      labelRowsPerPage="Rows per page"
      labelDisplayedRows={({ from, to, count: total }) =>
        `Showing ${total === 0 ? 0 : from}–${to} of ${total} records`
      }
      ActionsComponent={PageActions}
      sx={{
        borderTop: "1px solid #e3e7eb",
        minHeight: 56,
        ".MuiTablePagination-toolbar": {
          minHeight: 56,
          px: 2,
          gap: 1,
          flexWrap: "wrap",
          justifyContent: "flex-start",
        },
        ".MuiTablePagination-spacer": { display: "none" },
        ".MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows": {
          color: "#647285",
          fontSize: "12px",
          margin: "0 8px 0 0",
        },
        ".MuiTablePagination-displayedRows": { marginLeft: "auto" },
        ".MuiTablePagination-select": {
          borderRadius: "4px",
          border: "1px solid #d6dce3",
          padding: "5px 24px 5px 8px",
        },
        ".MuiTablePagination-actions": { marginLeft: 1 },
        "@media (max-width: 600px)": {
          ".MuiTablePagination-displayedRows": { marginLeft: 0 },
        },
      }}
    />
  );
}
