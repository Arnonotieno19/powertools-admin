import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  Autocomplete,
  Box,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Skeleton,
  TextField,
} from "@mui/material";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import CatalogPagination from "@/components/common/CatalogPagination";
import ErrorState from "@/components/common/ErrorState";
import { PERMISSIONS, hasPermission } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import usePageSizePreference from "@/hooks/usePageSizePreference";
import { inventoryService } from "@/services/inventoryService";
import styles from "@/styles/StockMovements.module.css";

const zone = "Africa/Nairobi";

function localDate(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function addMonths(value, amount) {
  const date = new Date(`${value}T12:00:00`);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + amount);
  date.setDate(
    Math.min(
      day,
      new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate(),
    ),
  );
  return localDate(date);
}

function defaultRange() {
  const to = localDate(new Date());
  return { from: addMonths(to, -1), to };
}

function movementDate(value) {
  if (!value) return "Unavailable";
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function signed(value) {
  if (value == null) return "Unavailable";
  return value > 0 ? `+${value}` : String(value);
}

function Delta({ value }) {
  if (value == null)
    return <span className={styles.unavailable}>Unavailable</span>;
  return (
    <span
      className={value > 0 ? styles.positive : value < 0 ? styles.negative : ""}
    >
      {signed(value)}
    </span>
  );
}

function MovementAutocomplete({
  options,
  value,
  inputValue,
  loading,
  onChange,
  onInputChange,
  onOpen,
  label,
  placeholder,
  noOptionsText,
  product = false,
  onLoadMore,
}) {
  return (
    <Autocomplete
      autoHighlight
      clearOnEscape
      filterOptions={(items) => items}
      getOptionLabel={(option) =>
        product ? `${option.name} · ${option.sku}` : option.fullName
      }
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      loading={loading}
      noOptionsText={noOptionsText}
      onChange={onChange}
      onInputChange={onInputChange}
      onOpen={onOpen}
      options={options}
      renderInput={(params) => {
        const inputSlot = params.slotProps?.input || {};
        return (
          <TextField
            {...params}
            fullWidth
            label={label}
            placeholder={placeholder}
            size="small"
            slotProps={{
              ...params.slotProps,
              input: {
                ...inputSlot,
                endAdornment: (
                  <>
                    {loading ? (
                      <CircularProgress color="inherit" size={17} />
                    ) : null}
                    {inputSlot.endAdornment}
                  </>
                ),
              },
            }}
          />
        );
      }}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props;
        return (
          <li {...optionProps} key={key}>
            {product ? (
              <div className={styles.autocompleteOption}>
                {option.imageUrl ? (
                  <Box
                    alt=""
                    component="img"
                    loading="lazy"
                    src={option.imageUrl}
                  />
                ) : (
                  <span aria-hidden="true" className={styles.noThumbnail}>
                    —
                  </span>
                )}
                <span className={styles.optionText}>
                  <strong>{option.name}</strong>
                  <small>
                    SKU {option.sku} · Product ID {option.productId}
                  </small>
                </span>
              </div>
            ) : (
              <div className={styles.optionText}>
                <strong>{option.fullName}</strong>
                <small>
                  {option.username || option.role || `User ID ${option.id}`}
                </small>
              </div>
            )}
          </li>
        );
      }}
      slotProps={
        product
          ? undefined
          : {
              listbox: {
                onScroll: (event) => {
                  const list = event.currentTarget;
                  if (
                    list.scrollTop + list.clientHeight >=
                    list.scrollHeight - 24
                  ) {
                    onLoadMore?.();
                  }
                },
              },
            }
      }
      value={value}
      inputValue={inputValue}
    />
  );
}

function Summary({ summary, loading, error, onRetry }) {
  const items = [
    ["Total movements", summary?.totalMovements],
    ["Physical units received / added", summary?.physicalUnitsIn],
    ["Physical units issued / removed", summary?.physicalUnitsOut],
    ["Adjustment transactions", summary?.adjustmentMovements],
  ];
  return (
    <div className={styles.summaryGrid}>
      {items.map(([label, value]) => (
        <div className={styles.summaryCard} key={label}>
          <span className={styles.summaryLabel}>{label}</span>
          {loading ? (
            <Skeleton animation="wave" height={30} width="42%" />
          ) : (
            <strong className={styles.summaryValue}>
              {error || value == null ? "—" : value}
            </strong>
          )}
        </div>
      ))}
      {!loading && error ? (
        <div className={styles.summaryFailure} role="status">
          <span>Summary unavailable. The movement list is still available.</span>
          <button className={styles.summaryRetry} onClick={onRetry} type="button">
            ↻ Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Balance({ before, after }) {
  return (
    <>
      {before == null || after == null ? (
        <span className={styles.unavailable}>Unavailable</span>
      ) : (
        <span>
          {before} <span aria-hidden="true">→</span> <strong>{after}</strong>
        </span>
      )}
    </>
  );
}

export default function Movements() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const initialRange = useMemo(() => defaultRange(), []);
  const [filters, setFilters] = useState({
    from: initialRange.from,
    to: initialRange.to,
    productId: "",
    warehouseId: "",
    type: "",
    userId: "",
  });
  const [dateDraft, setDateDraft] = useState(initialRange);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = usePageSizePreference(
    "stockMovementRowsPerPage",
    30,
  );
  const [result, setResult] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [exportError, setExportError] = useState("");
  const [listRetry, setListRetry] = useState(0);
  const [summaryRetry, setSummaryRetry] = useState(0);
  const [options, setOptions] = useState({ warehouses: [], movementTypes: [] });
  const [dateError, setDateError] = useState("");
  const [productValue, setProductValue] = useState(null);
  const [productInput, setProductInput] = useState("");
  const [productOptions, setProductOptions] = useState([]);
  const [productLoading, setProductLoading] = useState(false);
  const [legacyProductSearch, setLegacyProductSearch] = useState("");
  const [userValue, setUserValue] = useState(null);
  const [userInput, setUserInput] = useState("");
  const [userOptions, setUserOptions] = useState([]);
  const [userPages, setUserPages] = useState(0);
  const [userPage, setUserPage] = useState(0);
  const [userLoading, setUserLoading] = useState(false);
  const [userLoadingMore, setUserLoadingMore] = useState(false);
  const [userLookupError, setUserLookupError] = useState("");
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const debounceRef = useRef(null);
  const userAbortRef = useRef(null);
  const userLoadingMoreRef = useRef(false);
  const routeInitialized = useRef(false);
  const restoredScroll = useRef(false);

  const filterParams = useMemo(
    () => ({
      from: filters.from,
      to: filters.to,
      productId: filters.productId,
      warehouseId: filters.warehouseId,
      type: filters.type,
      userId: filters.userId,
    }),
    [filters],
  );
  const filterKey = useMemo(() => JSON.stringify(filterParams), [filterParams]);
  const canExport = hasPermission(user, PERMISSIONS.STOCK_MOVEMENT_EXPORT);

  const validateRange = useCallback((from, to) => {
    if (!from || !to) return "Both From and To dates are required.";
    if (to < from) return "To Date must not precede From Date.";
    if (to > localDate(new Date())) return "To Date cannot be in the future.";
    if (to > addMonths(from, 3))
      return "Choose a date range of no more than three calendar months.";
    return "";
  }, []);

  const changeFilters = useCallback((updates) => {
    setFilters((current) => ({ ...current, ...updates }));
    setPage(0);
  }, []);

  useEffect(() => {
    if (!router.isReady || routeInitialized.current) return;
    const query = { ...router.query };
    const timer = window.setTimeout(() => {
      const range = defaultRange();
      const next = {
        from: typeof query.from === "string" ? query.from : range.from,
        to: typeof query.to === "string" ? query.to : range.to,
        productId: typeof query.productId === "string" ? query.productId : "",
        warehouseId:
          typeof query.warehouseId === "string"
            ? query.warehouseId
            : typeof query.warehouse === "string" &&
                /^\d+$/.test(query.warehouse)
              ? query.warehouse
              : "",
        type: typeof query.type === "string" ? query.type : "",
        userId: typeof query.userId === "string" ? query.userId : "",
      };
      const legacySearch =
        typeof query.sku === "string"
          ? query.sku
          : typeof query.search === "string"
            ? query.search
            : "";
      setFilters(next);
      setDateDraft({ from: next.from, to: next.to });
      if (!next.productId && legacySearch) setLegacyProductSearch(legacySearch);
      if (typeof query.page === "string" && /^\d+$/.test(query.page))
        setPage(Number(query.page));
      if (
        typeof query.size === "string" &&
        [10, 25, 50, 100].includes(Number(query.size))
      ) {
        setPageSize(Number(query.size));
      }
      routeInitialized.current = true;
    }, 0);
    return () => window.clearTimeout(timer);
  }, [router.isReady, router.query, setPageSize]);

  useEffect(() => {
    let active = true;
    inventoryService
      .getMovementOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch(() => {
        if (active) setOptions({ warehouses: [], movementTypes: [] });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!routeInitialized.current) return undefined;
    const abort = new AbortController();
    let active = true;
    setLoading(true);
    setError("");
    inventoryService
      .getMovementLedger(
        { ...filterParams, page, size: pageSize },
        { signal: abort.signal },
      )
      .then((data) => {
        if (active) setResult(data);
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
  }, [filterKey, page, pageSize, filterParams, listRetry]);

  useEffect(() => {
    if (!routeInitialized.current) return undefined;
    const abort = new AbortController();
    let active = true;
    setSummaryLoading(true);
    setSummaryError("");
    inventoryService
      .getMovementSummary(filterParams, { signal: abort.signal })
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((requestError) => {
        if (active && requestError.name !== "AbortError") {
          setSummaryError(requestError.message);
        }
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
      abort.abort();
    };
  }, [filterKey, filterParams, summaryRetry]);

  useEffect(() => {
    if (!router.isReady || !routeInitialized.current) return;
    const query = Object.fromEntries(
      Object.entries({ ...filterParams, page, size: pageSize }).filter(
        ([, value]) => value !== "" && value != null,
      ),
    );
    router.replace({ pathname: "/inventory/movements", query }, undefined, {
      shallow: true,
      scroll: false,
    });
  }, [router, router.isReady, filterParams, page, pageSize]);

  useEffect(() => {
    if (!router.isReady || loading || restoredScroll.current) return;
    try {
      const savedUrl = sessionStorage.getItem("movementReturnUrl");
      const savedScroll = sessionStorage.getItem("movementReturnScroll");
      const currentUrl = `${router.asPath.split("?")[0]}?${new URLSearchParams(
        Object.entries({ ...filterParams, page, size: pageSize }).filter(
          ([, value]) => value !== "" && value != null,
        ),
      )}`;
      if (savedUrl && currentUrl === savedUrl && savedScroll) {
        requestAnimationFrame(() => window.scrollTo(0, Number(savedScroll)));
        sessionStorage.removeItem("movementReturnScroll");
        restoredScroll.current = true;
      }
    } catch {
      // Scroll restoration is an enhancement; listing navigation still works without storage.
    }
  }, [filterParams, loading, page, pageSize, router.asPath, router.isReady]);

  useEffect(() => {
    if (!filters.productId || !router.isReady) return undefined;
    const abort = new AbortController();
    inventoryService
      .getMovementProducts(filters.productId, { signal: abort.signal })
      .then((items) => {
        const selected = items.find(
          (item) => String(item.productId) === filters.productId,
        );
        if (selected) {
          setProductOptions(items);
          setProductValue(selected);
          setProductInput(`${selected.name} · ${selected.sku}`);
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [filters.productId, router.isReady]);

  useEffect(() => {
    if (!legacyProductSearch || filters.productId) return undefined;
    const abort = new AbortController();
    inventoryService
      .getMovementProducts(legacyProductSearch, { signal: abort.signal })
      .then((items) => {
        if (abort.signal.aborted || !items.length) return;
        const selected = items[0];
        setProductOptions(items);
        setProductValue(selected);
        setProductInput(`${selected.name} · ${selected.sku}`);
        setFilters((current) => ({
          ...current,
          productId: String(selected.productId),
        }));
        setPage(0);
        setLegacyProductSearch("");
      })
      .catch(() => {});
    return () => abort.abort();
  }, [filters.productId, legacyProductSearch]);

  useEffect(() => {
    const query = productInput.trim();
    if (
      !query ||
      (productValue &&
        query === `${productValue.name} · ${productValue.sku}`) ||
      (query.length < 2 && !/^\d+$/.test(query))
    ) {
      return undefined;
    }
    const abort = new AbortController();
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setProductLoading(true);
      inventoryService
        .getMovementProducts(query, { signal: abort.signal })
        .then((items) => setProductOptions(items))
        .catch((requestError) => {
          if (requestError.name !== "AbortError") setProductOptions([]);
        })
        .finally(() => {
          if (!abort.signal.aborted) setProductLoading(false);
        });
    }, 300);
    return () => {
      abort.abort();
      clearTimeout(debounceRef.current);
    };
  }, [productInput, productValue]);

  const loadUserPage = useCallback(
    async (nextPage, search = userInput, append = false) => {
      if (userAbortRef.current) userAbortRef.current.abort();
      const abort = new AbortController();
      userAbortRef.current = abort;
      if (append) {
        userLoadingMoreRef.current = true;
        setUserLoadingMore(true);
      } else setUserLoading(true);
      try {
        const data = await inventoryService.getMovementUsers(
          search,
          nextPage,
          10,
          {
            signal: abort.signal,
          },
        );
        if (abort.signal.aborted) return;
        setUserOptions((current) => {
          const combined = append
            ? [...current, ...data.content]
            : data.content;
          return [...new Map(combined.map((item) => [item.id, item])).values()];
        });
        setUserPage(data.page);
        setUserPages(data.totalPages);
      } catch (requestError) {
        if (requestError.name !== "AbortError")
          setUserLookupError(requestError.message);
      } finally {
        if (userAbortRef.current === abort) {
          userLoadingMoreRef.current = false;
          setUserLoading(false);
          setUserLoadingMore(false);
        }
      }
    },
    [userInput],
  );

  const openUsers = useCallback(
    (loadMore = false) => {
      if (loadMore) {
        if (
          !userLoading &&
          !userLoadingMoreRef.current &&
          userPage + 1 < userPages
        ) {
          loadUserPage(userPage + 1, userInput, true);
        }
      } else if (!userOptions.length) {
        setUserLookupError("");
        loadUserPage(0, userInput, false);
      }
    },
    [
      loadUserPage,
      userLoading,
      userOptions.length,
      userPage,
      userPages,
      userInput,
    ],
  );

  useEffect(() => {
    if (!userInput || (userValue && userInput === userValue.fullName))
      return undefined;
    const timer = setTimeout(() => {
      setUserOptions([]);
      setUserPage(0);
      setUserLookupError("");
      loadUserPage(0, userInput, false);
    }, 300);
    return () => {
      clearTimeout(timer);
      userAbortRef.current?.abort();
    };
  }, [loadUserPage, userInput, userValue]);

  const selectProduct = (_, option, reason) => {
    setProductValue(option);
    if (reason === "clear" || !option) {
      setProductInput("");
      changeFilters({ productId: "" });
      return;
    }
    setProductInput(`${option.name} · ${option.sku}`);
    changeFilters({ productId: String(option.productId) });
  };

  const updateUrlAndNavigate = useCallback(
    async (record) => {
      try {
        const query = new URLSearchParams(
          Object.entries({ ...filterParams, page, size: pageSize }).filter(
            ([, value]) => value !== "" && value != null,
          ),
        ).toString();
        const returnUrl = `/inventory/movements?${query}`;
        sessionStorage.setItem("movementReturnUrl", returnUrl);
        sessionStorage.setItem("movementReturnScroll", String(window.scrollY));
        sessionStorage.setItem("movementReturnId", String(record.id));
        await router.push(
          `/inventory/source-transactions/${record.id}?${query}&back=1&sourceMovementId=${record.id}`,
        );
      } catch (navigationError) {
        setError(
          navigationError.message || "Unable to open the source transaction.",
        );
      }
    },
    [filterParams, page, pageSize, router],
  );

  const openDetails = async (id) => {
    setDetailsLoading(true);
    setDetailsError("");
    setDetails({ id });
    try {
      const movement = await inventoryService.getMovementRecord(id);
      setDetails({ movement });
    } catch (requestError) {
      setDetailsError(requestError.message || "Unable to load this movement.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const changeDate = (key, value) => {
    setDateDraft((current) => {
      const next = { ...current, [key]: value };
      setDateError(validateRange(next.from, next.to));
      return next;
    });
  };

  const applyFilters = () => {
    const message = validateRange(dateDraft.from, dateDraft.to);
    setDateError(message);
    if (!message) changeFilters({ from: dateDraft.from, to: dateDraft.to });
  };

  const resetFilters = () => {
    const range = defaultRange();
    setFilters({
      ...range,
      productId: "",
      warehouseId: "",
      type: "",
      userId: "",
    });
    setDateDraft(range);
    setProductValue(null);
    setProductInput("");
    setUserValue(null);
    setUserInput("");
    setDateError("");
    setPage(0);
  };

  const choosePreset = (months, days) => {
    const to = localDate(new Date());
    const from = months
      ? addMonths(to, -months)
      : localDate(new Date(Date.now() - (days - 1) * 86400000));
    setDateDraft({ from, to });
    setFilters((current) => ({ ...current, from, to }));
    setDateError("");
    setPage(0);
  };

  const exportCsv = async () => {
    setExportError("");
    try {
      const blob = await inventoryService.exportMovementCsv(filterParams);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `stock-movements-${filters.from}-to-${filters.to}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (exportError) {
      setExportError(
        exportError.message || "Unable to export stock movements.",
      );
    }
  };

  const movementRows = result?.content || [];
  const sourcePermission = (movement) => {
    if (
      ["STOCK_TRANSFER", "STOCK_TRANSFER_CANCEL"].includes(
        movement.referenceType,
      )
    ) {
      return hasPermission(user, PERMISSIONS.TRANSFER_VIEW);
    }
    if (["ORDER", "RETURN"].includes(movement.referenceType)) {
      return hasPermission(user, PERMISSIONS.ORDER_VIEW);
    }
    return ["STOCK_RECEIPT", "ADJUSTMENT", "OPENING_BALANCE"].includes(
      movement.referenceType,
    );
  };

  return (
    <AdminLayout permission={PERMISSIONS.INVENTORY_VIEW}>
      <div className={styles.page}>
        <PageHeader
          title="Stock Movements"
          description="Review the immutable ledger for receipts, reservations, dispatches, returns, transfers and adjustments."
        >
          <div className={styles.headingActions}>
            <CatalogActionButton action="back" href="/inventory" />
            {canExport && (
              <CatalogActionButton action="download" onClick={exportCsv} />
            )}
          </div>
        </PageHeader>
        {exportError && <div className={styles.rangeError}>{exportError}</div>}

        <Summary
          error={summaryError}
          loading={summaryLoading}
          onRetry={() => setSummaryRetry((value) => value + 1)}
          summary={summary}
        />

        <section className={styles.panel}>
          <div className={styles.filters}>
            <div className={styles.filterRowPrimary}>
              <div className={styles.field}>
                <MovementAutocomplete
                  label="Product / SKU / ID"
                  noOptionsText={
                    productInput.length < 2
                      ? "Type at least two characters or an ID"
                      : "No matching products"
                  }
                  onChange={selectProduct}
                  onInputChange={(_, value, reason) => {
                    if (reason === "input") {
                      setProductInput(value);
                      if (
                        value.trim().length < 2 &&
                        !/^\d+$/.test(value.trim())
                      ) {
                        setProductOptions([]);
                      }
                      if (productValue) {
                        setProductValue(null);
                        changeFilters({ productId: "" });
                      }
                    }
                  }}
                  options={productOptions}
                  loading={productLoading}
                  product
                  value={productValue}
                  inputValue={productInput}
                  placeholder="Search product name, SKU or ID"
                />
              </div>

              <div className={styles.field}>
                <TextField
                  fullWidth
                  id="movement-from"
                  label="From Date"
                  max={dateDraft.to}
                  onChange={(event) => changeDate("from", event.target.value)}
                  size="small"
                  type="date"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={dateDraft.from}
                />
              </div>

              <div className={styles.field}>
                <TextField
                  fullWidth
                  id="movement-to"
                  label="To Date"
                  max={localDate(new Date())}
                  min={dateDraft.from}
                  onChange={(event) => changeDate("to", event.target.value)}
                  size="small"
                  type="date"
                  slotProps={{ inputLabel: { shrink: true } }}
                  value={dateDraft.to}
                />
              </div>
            </div>

            <div className={styles.filterRowSecondary}>
              <div className={styles.field}>
                <TextField
                  fullWidth
                  id="movement-warehouse"
                  label="Warehouse"
                  onChange={(event) =>
                    changeFilters({ warehouseId: event.target.value })
                  }
                  select
                  size="small"
                  value={filters.warehouseId}
                >
                  <MenuItem value="">All warehouses</MenuItem>
                  {options.warehouses.map((warehouse) => (
                    <MenuItem key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </MenuItem>
                  ))}
                </TextField>
              </div>

              <div className={styles.field}>
                <TextField
                  fullWidth
                  id="movement-type"
                  label="Movement Type"
                  onChange={(event) =>
                    changeFilters({ type: event.target.value })
                  }
                  select
                  size="small"
                  value={filters.type}
                >
                  <MenuItem value="">All movement types</MenuItem>
                  {options.movementTypes.map((type) => (
                    <MenuItem key={type} value={type}>
                      {type.replaceAll("_", " ")}
                    </MenuItem>
                  ))}
                </TextField>
              </div>

              <div className={styles.field}>
                <MovementAutocomplete
                  label="Performed by"
                  noOptionsText="No matching users"
                  onChange={(_, option) => {
                    setUserValue(option);
                    setUserInput(option?.fullName || "");
                    changeFilters({ userId: option ? String(option.id) : "" });
                  }}
                  onInputChange={(_, value, reason) => {
                    if (reason === "input") {
                      setUserInput(value);
                      if (userValue) {
                        setUserValue(null);
                        changeFilters({ userId: "" });
                      }
                    }
                    if (reason === "clear") {
                      setUserValue(null);
                      setUserInput("");
                      changeFilters({ userId: "" });
                    }
                  }}
                  onOpen={() => openUsers(false)}
                  onLoadMore={() => openUsers(true)}
                  options={userOptions}
                  loading={userLoading || userLoadingMore}
                  value={userValue}
                  inputValue={userInput}
                  placeholder="All users · search by name or username"
                />
                {userLoadingMore && (
                  <span className={styles.muted}>Loading more users…</span>
                )}
                {userLookupError && (
                  <span className={styles.rangeError}>{userLookupError}</span>
                )}
              </div>
            </div>

            <div className={styles.filterActions}>
              <div className={styles.presetGroup}>
                <div className={styles.presets}>
                  <button
                    className={styles.preset}
                    onClick={() => choosePreset(0, 7)}
                    type="button"
                  >
                    7 days
                  </button>
                  <button
                    className={styles.preset}
                    onClick={() => choosePreset(1)}
                    type="button"
                  >
                    1 month
                  </button>
                  <button
                    className={styles.preset}
                    onClick={() => choosePreset(3)}
                    type="button"
                  >
                    3 months
                  </button>
                </div>
                <span className={styles.muted}>Maximum range: three calendar months.</span>
                <span aria-live="polite" className={styles.rangeError}>
                  {dateError}
                </span>
              </div>
              <div className={styles.buttons}>
                <CatalogActionButton action="reset" onClick={resetFilters} />
                <CatalogActionButton
                  action="search"
                  disabled={Boolean(
                    validateRange(dateDraft.from, dateDraft.to),
                  )}
                  onClick={applyFilters}
                />
              </div>
            </div>
          </div>

          {error ? (
            <div className={styles.inlineError}>
              <ErrorState message={error} />
              <CatalogActionButton
                action="reset"
                label="Retry"
                onClick={() => setListRetry((value) => value + 1)}
              />
            </div>
          ) : (
            <>
              <div aria-busy={loading} className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date / time</th>
                      <th>Product / SKU</th>
                      <th>Warehouse</th>
                      <th>Movement</th>
                      <th>Quantity</th>
                      <th>Physical before → after</th>
                      <th>Available change</th>
                      <th>Reference</th>
                      <th>Performed by</th>
                      <th>Received by</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading
                      ? Array.from({ length: 6 }, (_, index) => (
                          <tr key={index}>
                            {Array.from({ length: 11 }, (_, cell) => (
                              <td key={cell}>
                                <Skeleton animation="wave" width="78%" />
                              </td>
                            ))}
                          </tr>
                        ))
                      : movementRows.map((movement) => (
                          <tr key={movement.id}>
                            <td>{movementDate(movement.date)}</td>
                            <td>
                              <strong className={styles.productName}>
                                {movement.product}
                              </strong>
                              <small className={styles.muted}>
                                SKU {movement.sku} · ID {movement.productId}
                              </small>
                            </td>
                            <td>{movement.warehouse}</td>
                            <td>
                              <span className={styles.movementType}>
                                {movement.type.replaceAll("_", " ")}
                              </span>
                            </td>
                            <td>
                              <Delta value={movement.quantity} />
                            </td>
                            <td>
                              <Balance
                                before={movement.physicalBefore}
                                after={movement.physicalAfter}
                              />
                            </td>
                            <td>
                              <Delta
                                value={
                                  movement.availableBefore == null ||
                                  movement.availableAfter == null
                                    ? null
                                    : movement.availableAfter -
                                      movement.availableBefore
                                }
                              />
                            </td>
                            <td>{movement.reference || "—"}</td>
                            <td>{movement.performedBy || "System"}</td>
                            <td>{movement.receivedBy || "—"}</td>
                            <td>
                              <CatalogActionButton
                                action="view"
                                onClick={() => openDetails(movement.id)}
                              />
                            </td>
                          </tr>
                        ))}
                    {!loading && !error && movementRows.length === 0 && (
                      <tr>
                        <td className={styles.empty} colSpan={11}>
                          No stock movements found for these filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className={styles.mobileList}>
                {loading &&
                  Array.from({ length: 4 }, (_, index) => (
                    <div className={styles.mobileCard} key={index}>
                      <Skeleton animation="wave" height={90} />
                    </div>
                  ))}
                {!loading &&
                  movementRows.map((movement) => (
                    <article className={styles.mobileCard} key={movement.id}>
                      <div className={styles.mobileCardHeader}>
                        <div>
                          <strong>{movement.product}</strong>
                          <small className={styles.muted}>
                            SKU {movement.sku} ·{" "}
                            {movement.type.replaceAll("_", " ")}
                          </small>
                        </div>
                        <Delta value={movement.quantity} />
                      </div>
                      <dl className={styles.mobileData}>
                        <div>
                          <dt>Date</dt>
                          <dd>{movementDate(movement.date)}</dd>
                        </div>
                        <div>
                          <dt>Warehouse</dt>
                          <dd>{movement.warehouse}</dd>
                        </div>
                        <div>
                          <dt>Physical before / after</dt>
                          <dd>
                            <Balance
                              before={movement.physicalBefore}
                              after={movement.physicalAfter}
                            />
                          </dd>
                        </div>
                        <div>
                          <dt>Available change</dt>
                          <dd>
                            <Delta
                              value={
                                movement.availableBefore == null ||
                                movement.availableAfter == null
                                  ? null
                                  : movement.availableAfter -
                                    movement.availableBefore
                              }
                            />
                          </dd>
                        </div>
                        <div>
                          <dt>Reference</dt>
                          <dd>{movement.reference || "—"}</dd>
                        </div>
                        <div>
                          <dt>Performed by</dt>
                          <dd>{movement.performedBy || "System"}</dd>
                        </div>
                        <div>
                          <dt>Received by</dt>
                          <dd>{movement.receivedBy || "—"}</dd>
                        </div>
                      </dl>
                      <CatalogActionButton
                        action="view"
                        onClick={() => openDetails(movement.id)}
                      />
                    </article>
                  ))}
                {!loading && movementRows.length === 0 && (
                  <div className={styles.empty}>
                    No stock movements found for these filters.
                  </div>
                )}
              </div>
              {result && (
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
              )}
            </>
          )}
        </section>
      </div>

      <Dialog
        fullWidth
        maxWidth="sm"
        onClose={() => setDetails(null)}
        open={Boolean(details)}
      >
        <DialogTitle>Stock movement details</DialogTitle>
        <DialogContent dividers>
          {detailsLoading ? (
            <div className={styles.dialogGrid}>
              {Array.from({ length: 8 }, (_, index) => (
                <Skeleton height={44} key={index} />
              ))}
            </div>
          ) : detailsError ? (
            <div>
              <ErrorState message={detailsError} />
              <CatalogActionButton
                action="reset"
                label="Retry"
                onClick={() => details?.id && openDetails(details.id)}
              />
            </div>
          ) : details?.movement ? (
            <div className={styles.dialogGrid}>
              {[
                ["Movement ID", details.movement.id],
                ["Transaction date", movementDate(details.movement.date)],
                ["Product ID", details.movement.productId],
                ["Product", details.movement.product],
                ["SKU", details.movement.sku],
                ["Warehouse", details.movement.warehouse],
                ["Movement type", details.movement.type],
                ["Quantity", signed(details.movement.quantity)],
                ["Reference", details.movement.reference],
                ["Reference type", details.movement.referenceType],
                ["Performed by", details.movement.performedBy || "System"],
                ["Received by", details.movement.receivedBy || "Unavailable"],
                ["Notes", details.movement.notes || "Unavailable"],
              ].map(([label, value]) => (
                <div className={styles.detailItem} key={label}>
                  <small>{label}</small>
                  <strong>{value ?? "Unavailable"}</strong>
                </div>
              ))}
              <div
                className={styles.dialogActions}
                style={{ gridColumn: "1 / -1" }}
              >
                {sourcePermission(details.movement) && (
                  <CatalogActionButton
                    action="external"
                    onClick={() => updateUrlAndNavigate(details.movement)}
                  />
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
        <DialogActions>
          <CatalogActionButton
            action="back"
            label="Close"
            onClick={() => setDetails(null)}
          />
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}
