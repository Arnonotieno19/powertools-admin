import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import ErrorState from "@/components/common/ErrorState";
import { PERMISSIONS } from "@/config/permissions";
import { inventoryService } from "@/services/inventoryService";
import styles from "@/styles/StockMovements.module.css";

const zone = "Africa/Nairobi";

function formatDate(value) {
  if (!value) return "Unavailable";
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function valueOrUnavailable(value) {
  return value === null || value === undefined || value === ""
    ? "Unavailable"
    : value;
}

function Field({ label, value }) {
  return (
    <div className={styles.detailItem}>
      <small>{label}</small>
      <strong>{valueOrUnavailable(value)}</strong>
    </div>
  );
}

function LoadingPanels() {
  return (
    <>
      <div className={styles.summaryGrid}>
        {Array.from({ length: 4 }, (_, index) => (
          <div className={styles.summaryCard} key={index}>
            <Skeleton animation="wave" width="60%" />
            <Skeleton animation="wave" height={28} width="48%" />
          </div>
        ))}
      </div>
      <section className={styles.panel}>
        <div style={{ padding: 16 }}>
          <Skeleton animation="wave" height={32} />
          <Skeleton animation="wave" height={110} />
        </div>
      </section>
      {Array.from({ length: 4 }, (_, index) => (
        <section
          className={styles.panel}
          key={index}
          style={{ marginTop: 14, padding: 16 }}
        >
          <Skeleton animation="wave" height={28} width="30%" />
          <Skeleton animation="wave" height={78} />
        </section>
      ))}
    </>
  );
}

export default function SourceTransactionDetails() {
  const router = useRouter();
  const movementId =
    typeof router.query.movementId === "string" ? router.query.movementId : "";
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const load = useCallback(() => {
    if (!movementId) return undefined;
    const abort = new AbortController();
    let active = true;
    setLoading(true);
    setError("");
    inventoryService
      .getMovementSource(movementId, { signal: abort.signal })
      .then((response) => {
        if (active) setDetails(response);
      })
      .catch((requestError) => {
        if (active && requestError.name !== "AbortError")
          setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      abort.abort();
    };
  }, [movementId]);

  useEffect(() => {
    // Loading state is synchronized with the route-driven request lifecycle.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    return load();
  }, [load, retry]);

  const goBack = async () => {
    const params = new URLSearchParams(
      Object.entries(router.query).flatMap(([key, value]) => {
        if (
          key === "movementId" ||
          key === "back" ||
          key === "sourceMovementId" ||
          Array.isArray(value) ||
          !value
        )
          return [];
        return [[key, value]];
      }),
    );
    const defaultUrl = `/inventory/movements${params.size ? `?${params}` : ""}`;
    const savedId = sessionStorage.getItem("movementReturnId");
    const savedUrl = sessionStorage.getItem("movementReturnUrl");
    const target =
      router.query.back === "1" && savedId === movementId && savedUrl
        ? savedUrl
        : defaultUrl;
    await router.push(target);
  };

  const data = details;
  const movement = data?.movement;
  const titleRef = data?.sourceId
    ? `${movement?.reference || movement?.id}`
    : movement?.reference || `Movement ${movement?.id}`;

  return (
    <AdminLayout permission={PERMISSIONS.INVENTORY_VIEW}>
      <PageHeader
        title="Source Transaction"
        description="Read-only details for the operation associated with this stock movement."
      >
        <div className={styles.headingActions}>
          <CatalogActionButton
            action="back"
            label="Back to Movements"
            onClick={goBack}
          />
          {data && (
            <CatalogActionButton
              action="print"
              onClick={() => window.print()}
            />
          )}
        </div>
      </PageHeader>

      {loading ? (
        <LoadingPanels />
      ) : error ? (
        <section className={styles.panel} style={{ padding: 20 }}>
          <ErrorState message={error} />
          <CatalogActionButton
            action="reset"
            label="Retry"
            onClick={() => setRetry((value) => value + 1)}
          />
        </section>
      ) : data && movement ? (
        <>
          <div className={styles.summaryGrid}>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Reference</span>
              <strong className={styles.summaryValue}>{titleRef}</strong>
            </div>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Transaction type</span>
              <strong className={styles.summaryValue}>
                {(data.sourceType || movement.type).replaceAll("_", " ")}
              </strong>
            </div>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Movement quantity</span>
              <strong className={styles.summaryValue}>
                {movement.quantity > 0
                  ? `+${movement.quantity}`
                  : movement.quantity}
              </strong>
            </div>
            <div className={styles.summaryCard}>
              <span className={styles.summaryLabel}>Transaction status</span>
              <strong className={styles.summaryValue}>
                {valueOrUnavailable(data.sourceStatus)}
              </strong>
            </div>
          </div>

          <div className={styles.sourceGrid}>
            <section className={styles.panel}>
              <header className={styles.panelHeader}>
                <h2>Transaction information</h2>
                <span>Read only</span>
              </header>
              <div className={styles.dialogGrid} style={{ padding: 16 }}>
                <Field label="Source record ID" value={data.sourceId} />
                <Field label="Movement ID" value={movement.id} />
                <Field
                  label="Transaction date"
                  value={formatDate(data.sourceCreatedAt || movement.date)}
                />
                <Field
                  label="Performed by"
                  value={movement.performedBy || "System"}
                />
                {movement.receivedBy && (
                  <Field label="Received by" value={movement.receivedBy} />
                )}
                <Field label="Reason" value={data.sourceReason} />
                <Field
                  label="Notes"
                  value={data.sourceNotes || movement.notes}
                />
                <Field label="Status" value={data.sourceStatus} />
                <Field label="Source type" value={data.sourceType} />
                {data.supplierName && (
                  <Field label="Supplier" value={data.supplierName} />
                )}
                {data.relatedReference && (
                  <Field
                    label="Related reference"
                    value={data.relatedReference}
                  />
                )}
              </div>
            </section>

            {(data.sourceWarehouse || data.destinationWarehouse) && (
              <section className={styles.panel}>
                <header className={styles.panelHeader}>
                  <h2>Warehouse details</h2>
                </header>
                <div className={styles.dialogGrid} style={{ padding: 16 }}>
                  <Field
                    label="Source warehouse"
                    value={data.sourceWarehouse?.name}
                  />
                  <Field
                    label="Destination warehouse"
                    value={data.destinationWarehouse?.name}
                  />
                  <Field
                    label="Selected movement warehouse"
                    value={movement.warehouse}
                  />
                </div>
              </section>
            )}
          </div>

          {data.sourceItems?.length > 0 && (
            <section className={styles.panel} style={{ marginTop: 14 }}>
              <header className={styles.panelHeader}>
                <h2>Transaction line items</h2>
                <span>{data.sourceItems.length} line items</span>
              </header>
              <div className={styles.tableWrap}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Product</TableCell>
                      <TableCell>SKU</TableCell>
                      <TableCell>Quantity</TableCell>
                      <TableCell>Movement type</TableCell>
                      <TableCell>Warehouse</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.sourceItems.map((item, index) => (
                      <TableRow
                        key={`${item.variantId}-${item.warehouseId}-${index}`}
                      >
                        <TableCell>
                          {item.product}
                          <small className={styles.muted}>
                            Product ID {item.productId}
                          </small>
                        </TableCell>
                        <TableCell>{item.sku}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>{item.movementType}</TableCell>
                        <TableCell>{item.warehouse}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          )}

          <section className={styles.panel} style={{ marginTop: 14 }}>
            <header className={styles.panelHeader}>
              <h2>Selected movement — balance impact</h2>
              <span>{movement.warehouse}</span>
            </header>
            <div className={styles.tableWrap}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Balance</TableCell>
                    <TableCell align="right">Before</TableCell>
                    <TableCell align="right">After</TableCell>
                    <TableCell align="right">Change</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {[
                    [
                      "Physical stock",
                      movement.physicalBefore,
                      movement.physicalAfter,
                    ],
                    [
                      "Reserved stock",
                      movement.reservedBefore,
                      movement.reservedAfter,
                    ],
                    [
                      "Available stock",
                      movement.availableBefore,
                      movement.availableAfter,
                    ],
                    [
                      "Damaged stock",
                      movement.damagedBefore,
                      movement.damagedAfter,
                    ],
                  ].map(([label, before, after]) => (
                    <TableRow key={label}>
                      <TableCell>{label}</TableCell>
                      <TableCell align="right">
                        {valueOrUnavailable(before)}
                      </TableCell>
                      <TableCell align="right">
                        {valueOrUnavailable(after)}
                      </TableCell>
                      <TableCell align="right">
                        {before == null || after == null
                          ? "Unavailable"
                          : after - before > 0
                            ? `+${after - before}`
                            : after - before}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>

          {data.relatedMovements?.length > 0 && (
            <section className={styles.panel} style={{ marginTop: 14 }}>
              <header className={styles.panelHeader}>
                <h2>Related ledger entries</h2>
                <span>{data.relatedMovements.length} movements</span>
              </header>
              <div className={styles.tableWrap}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Warehouse</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Quantity</TableCell>
                      <TableCell>Movement ID</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.relatedMovements.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>{formatDate(entry.date)}</TableCell>
                        <TableCell>{entry.warehouse}</TableCell>
                        <TableCell>{entry.type}</TableCell>
                        <TableCell>{entry.quantity}</TableCell>
                        <TableCell>{entry.id}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          )}

          {data.timeline?.length > 0 && (
            <section className={styles.panel} style={{ marginTop: 14 }}>
              <header className={styles.panelHeader}>
                <h2>Transaction timeline</h2>
              </header>
              <div className={styles.timeline}>
                {data.timeline.map((event, index) => (
                  <div
                    className={styles.timelineEvent}
                    key={`${event.event}-${event.date}-${index}`}
                  >
                    <strong>{event.event}</strong>
                    <small>
                      {formatDate(event.date)} · {event.actor || "System"}
                    </small>
                    {event.note && <p>{event.note}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <section className={styles.panel} style={{ padding: 20 }}>
          <p>Source transaction details are unavailable for this movement.</p>
        </section>
      )}
    </AdminLayout>
  );
}
