import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import CatalogPagination from "@/components/common/CatalogPagination";
import usePageSizePreference from "@/hooks/usePageSizePreference";
import { PERMISSIONS, hasPermission } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import { catalogService } from "@/services/catalogService";
import styles from "@/styles/Brands.module.css";
import SEOFields from "@/components/catalog/SEOFields";

const blankForm = { name: "", description: "", displayOrder: 1, active: true, slug: "", seoTitle: "", seoDescription: "", imageAltText: "" };

function BrandEditor({
  mode,
  brand,
  positions,
  canManageImages,
  canEnable,
  canDisable,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() =>
    mode === "edit"
      ? {
          name: brand.name || "",
          description: brand.description || "",
          displayOrder: brand.displayOrder,
          active: brand.active,
          slug: brand.slug || "",
          seoTitle: brand.seoTitle || "",
          seoDescription: brand.seoDescription || "",
          imageAltText: brand.imageAltText || "",
        }
      : { ...blankForm, displayOrder: positions.at(-1) || 1 },
  );
  const [imageUrl, setImageUrl] = useState(
    mode === "edit" ? brand.logoUrl || "" : "",
  );
  const [preview, setPreview] = useState(
    mode === "edit" ? brand.logoUrl || "" : "",
  );
  const [file, setFile] = useState(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [progress, setProgress] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState("upload");
  const [persistedBrandId, setPersistedBrandId] = useState(null);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose, saving]);

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectFile(selected) {
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      setError("Choose a JPEG, PNG or WebP logo.");
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("The logo must be no larger than 5 MB.");
      return;
    }
    setError("");
    setFile(selected);
    setImageUrl("");
    setRemoveExisting(false);
    setPreview(URL.createObjectURL(selected));
  }

  function previewRemote() {
    try {
      const url = new URL(imageUrl.trim());
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password
      ) {
        throw new Error("Use a public HTTP or HTTPS image URL.");
      }
      setPreview(url.toString());
      setFile(null);
      setRemoveExisting(false);
      setError("");
    } catch (urlError) {
      setError(urlError.message || "Enter a valid HTTP or HTTPS image URL.");
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Brand name is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        displayOrder: Number(form.displayOrder),
        active: form.active,
        slug: form.slug.trim() || null,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        imageAltText: form.imageAltText,
        logoUrl:
          canManageImages && imageUrl.trim() !== (brand?.logoUrl || "") && !file
            ? imageUrl.trim() || null
            : null,
      };
      const existingBrandId = brand?.id || persistedBrandId;
      const result = existingBrandId
        ? await catalogService.updateBrand(existingBrandId, payload)
        : await catalogService.createBrand(payload);
      setPersistedBrandId(result.id);
      if (file && canManageImages) {
        setProgress(0);
        await catalogService.uploadBrandImage(result.id, file, setProgress);
      } else if (removeExisting && mode === "edit" && canManageImages) {
        await catalogService.removeBrandImage(result.id);
      }
      await onSave(existingBrandId ? "Brand updated." : "Brand created.");
    } catch (saveError) {
      setError(saveError.message || "Unable to save this brand.");
    } finally {
      setSaving(false);
    }
  }

  const validPositions = positions.filter(
    (position) =>
      mode !== "edit" ||
      position <= positions.length - 1 ||
      position === brand.displayOrder,
  );

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) =>
        event.target === event.currentTarget && !saving && onClose()
      }
    >
      <section
        aria-labelledby="brand-form-title"
        aria-modal="true"
        className={styles.dialog}
        role="dialog"
      >
        <form onSubmit={submit}>
          <header className={styles.dialogHeader}>
            <div>
              <h2 id="brand-form-title">
                {mode === "edit" ? "Edit brand" : "Add brand"}
              </h2>
              <p>
                {mode === "edit"
                  ? "Update brand details, artwork and visibility."
                  : "Add a brand to your product catalogue."}
              </p>
            </div>
            <button
              aria-label="Close dialog"
              className={styles.close}
              disabled={saving}
              onClick={onClose}
              type="button"
            >
              ×
            </button>
          </header>
          <div className={styles.dialogBody}>
            <div className={styles.formGrid}>
              <label className={styles.field}>
                Brand name <span className={styles.required}>*</span>
                <input
                  autoFocus
                  maxLength={150}
                  onChange={(event) => setField("name", event.target.value)}
                  required
                  value={form.name}
                />
              </label>
              <label className={styles.field}>
                Display order
                <select
                  onChange={(event) =>
                    setField("displayOrder", Number(event.target.value))
                  }
                  value={form.displayOrder}
                >
                  {validPositions.map((position) => (
                    <option key={position} value={position}>
                      {position}
                    </option>
                  ))}
                </select>
                <small>Moving a brand shifts others automatically.</small>
              </label>
              <label className={`${styles.field} ${styles.wide}`}>
                Description
                <textarea
                  maxLength={500}
                  onChange={(event) =>
                    setField("description", event.target.value)
                  }
                  rows={3}
                  value={form.description}
                />
              </label>
              {canManageImages && (
                <div className={`${styles.field} ${styles.wide}`}>
                  <span>
                    Brand logo <small>(optional)</small>
                  </span>
                  <div className={styles.tabs}>
                    <button
                      aria-pressed={source === "upload"}
                      className={source === "upload" ? styles.selectedTab : ""}
                      onClick={() => setSource("upload")}
                      type="button"
                    >
                      Upload logo
                    </button>
                    <button
                      aria-pressed={source === "url"}
                      className={source === "url" ? styles.selectedTab : ""}
                      onClick={() => setSource("url")}
                      type="button"
                    >
                      Logo URL
                    </button>
                  </div>
                  {source === "upload" ? (
                    <label
                      className={styles.uploadArea}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        selectFile(event.dataTransfer.files[0]);
                      }}
                    >
                      <span>⇧</span>
                      <b>Choose or drop a logo</b>
                      <small>JPEG, PNG or WebP · up to 5 MB</small>
                      <input
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => selectFile(event.target.files[0])}
                        type="file"
                      />
                    </label>
                  ) : (
                    <div className={styles.urlRow}>
                      <input
                        onChange={(event) => setImageUrl(event.target.value)}
                        placeholder="https://example.com/logo.webp"
                        type="url"
                        value={imageUrl}
                      />
                      <button
                        className={styles.secondaryButton}
                        onClick={previewRemote}
                        type="button"
                      >
                        Preview
                      </button>
                    </div>
                  )}
                  {file && (
                    <p className={styles.fileInfo}>
                      {file.name} · {(file.size / 1024).toFixed(0)} KB
                    </p>
                  )}
                  {progress !== null && saving && (
                    <progress
                      className={styles.progress}
                      max="100"
                      value={progress}
                    />
                  )}
                  {preview && (
                    <div className={styles.preview}>
                      <img
                        alt="Brand logo preview"
                        onError={() =>
                          setError("The selected logo could not be loaded.")
                        }
                        src={preview}
                      />
                      <button
                        onClick={() => {
                          setPreview("");
                          setFile(null);
                          setImageUrl("");
                          setRemoveExisting(Boolean(brand?.logoUrl));
                        }}
                        type="button"
                      >
                        Remove logo
                      </button>
                    </div>
                  )}
                </div>
              )}
              <label className={styles.activeToggle}>
                <span>
                  <b>Active brand</b>
                  <small>Show this brand in public listings.</small>
                </span>
                <input
                  checked={form.active}
                  disabled={form.active ? !canDisable : !canEnable}
                  onChange={(event) => setField("active", event.target.checked)}
                  type="checkbox"
                />
              </label>
            </div>
              <SEOFields kind="brand" name={form.name} description={form.description} imageUrl={imageUrl || preview} values={form} onChange={setField} />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
          </div>
          <footer className={styles.dialogFooter}>
            <button
              className={styles.secondaryButton}
              disabled={saving}
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <CatalogActionButton
              action="save"
              label={
                saving
                  ? "Saving…"
                  : mode === "edit"
                    ? "Save changes"
                    : "Create brand"
              }
              disabled={saving}
              type="submit"
            />
          </footer>
        </form>
      </section>
    </div>
  );
}

export default function BrandManager() {
  const user = useAuthStore((state) => state.user);
  const allowed = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(PERMISSIONS).map(([key, value]) => [
          key,
          hasPermission(user, value),
        ]),
      ),
    [user],
  );
  const [pageSize, setPageSize] = usePageSizePreference("brandRowsPerPage", 30);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [rows, setRows] = useState([]);
  const [result, setResult] = useState(null);
  const [summary, setSummary] = useState(null);
  const [positions, setPositions] = useState([1]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [pageResult, summaryResult] = await Promise.all([
        catalogService.getBrandPage({ search, status, page, size: pageSize }),
        catalogService.getBrandSummary(),
      ]);
      setResult(pageResult);
      setRows(pageResult.content || []);
      setSummary(summaryResult);
    } catch (loadError) {
      setError(loadError.message || "Could not load brands.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function openForm(mode, brand = null) {
    try {
      const orderOptions = await catalogService.getBrandOrderOptions();
      setPositions(orderOptions.positions || []);
      setDialog({ mode, brand });
    } catch (requestError) {
      setError(requestError.message || "Unable to load brand order options.");
    }
  }

  async function saved(message) {
    setDialog(null);
    setNotice(message);
    await load();
  }

  async function runAction() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      if (pending.action === "delete")
        await catalogService.deleteBrand(pending.brand.id);
      else
        await catalogService.setBrandStatus(
          pending.brand.id,
          pending.action === "enable",
        );
      setNotice(
        pending.action === "delete"
          ? "Brand deleted."
          : `Brand ${pending.action}d.`,
      );
      setPending(null);
      if (rows.length === 1 && page > 0 && pending.action === "delete")
        setPage((current) => current - 1);
      else await load();
    } catch (actionError) {
      setError(
        actionError.message || "The brand action could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  }

  const stats = [
    ["Total brands", summary?.total],
    ["Active", summary?.active],
    ["Disabled", summary?.disabled],
    ["With logos", summary?.withLogos],
  ];

  return (
    <AdminLayout permission={PERMISSIONS.BRAND_VIEW}>
      <main className={styles.page}>
        <div className={styles.breadcrumb}>Catalog / Brands</div>
        <div className={styles.heading}>
          <PageHeader
            description="Manage brand logos, display order and storefront visibility."
            title="Brands"
          />
          {allowed.BRAND_CREATE && (
            <CatalogActionButton
              action="create"
              label="Add brand"
              onClick={() => openForm("create")}
            />
          )}
        </div>
        {notice && (
          <div className={styles.notice} role="status">
            {notice}
            <button
              aria-label="Dismiss notification"
              onClick={() => setNotice("")}
              type="button"
            >
              ×
            </button>
          </div>
        )}
        <div className={styles.stats}>
          {stats.map(([label, value]) => (
            <div className={styles.stat} key={label}>
              <span>{label}</span>
              <strong>{value ?? <i />}</strong>
            </div>
          ))}
        </div>
        <section className={styles.panel}>
          <header className={styles.panelHeader}>
            <div>
              <h2>All brands</h2>
              <p>Maintain the brands available in your product catalogue.</p>
            </div>
            <span>{result?.totalElements ?? "—"} brands</span>
          </header>
          <div className={styles.filters}>
            <label className={styles.search}>
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="Search brands"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                placeholder="Search brands…"
                value={search}
              />
            </label>
            <select
              aria-label="Filter brand status"
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(0);
              }}
              value={status}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
            <button
              className={styles.secondaryButton}
              onClick={() => {
                setSearch("");
                setStatus("all");
                setPage(0);
              }}
              type="button"
            >
              Reset filters
            </button>
          </div>
          {error && !pending && (
            <div className={styles.loadError} role="alert">
              <span>{error}</span>
              <button onClick={load} type="button">
                Retry
              </button>
            </div>
          )}
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Brand</th>
                  <th>Description</th>
                  <th>Products</th>
                  <th>Display order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: 5 }, (_, index) => (
                      <tr key={index}>
                        <td colSpan="6">
                          <i className={styles.skeleton} />
                        </td>
                      </tr>
                    ))
                  : rows.map((brand) => (
                      <tr key={brand.id}>
                        <td>
                          <div className={styles.brandCell}>
                            {brand.logoUrl ? (
                              <img
                                alt={`${brand.name} logo`}
                                height="46"
                                loading="lazy"
                                src={brand.logoUrl}
                                width="76"
                              />
                            ) : (
                              <span className={styles.logoPlaceholder}>
                                No logo
                              </span>
                            )}
                            <b>{brand.name}</b>
                          </div>
                        </td>
                        <td>
                          <span
                            className={styles.description}
                            title={brand.description || "—"}
                          >
                            {brand.description || "—"}
                          </span>
                        </td>
                        <td>{brand.productCount ?? "—"}</td>
                        <td>{brand.displayOrder}</td>
                        <td>
                          <span
                            className={`${styles.status} ${brand.active ? styles.active : styles.disabled}`}
                          >
                            {brand.active ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actions}>
                            <CatalogActionButton
                              action="view"
                              onClick={async () => {
                                try {
                                  setDialog({
                                    mode: "view",
                                    brand: await catalogService.getBrand(
                                      brand.id,
                                    ),
                                  });
                                } catch (requestError) {
                                  setError(requestError.message);
                                }
                              }}
                            />
                            {allowed.BRAND_UPDATE && (
                              <CatalogActionButton
                                action="edit"
                                onClick={() => openForm("edit", brand)}
                              />
                            )}
                            {brand.active
                              ? allowed.BRAND_DISABLE && (
                                  <CatalogActionButton
                                    action="disable"
                                    onClick={() =>
                                      setPending({ brand, action: "disable" })
                                    }
                                  />
                                )
                              : allowed.BRAND_ENABLE && (
                                  <CatalogActionButton
                                    action="enable"
                                    onClick={() =>
                                      setPending({ brand, action: "enable" })
                                    }
                                  />
                                )}
                            {allowed.BRAND_DELETE && (
                              <CatalogActionButton
                                action="delete"
                                onClick={() =>
                                  setPending({ brand, action: "delete" })
                                }
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                {!loading && !error && rows.length === 0 && (
                  <tr>
                    <td className={styles.empty} colSpan="6">
                      No brands match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className={styles.mobileList}>
            {!loading &&
              rows.map((brand) => (
                <article className={styles.mobileCard} key={brand.id}>
                  <div className={styles.mobileTop}>
                    {brand.logoUrl ? (
                      <img
                        alt={`${brand.name} logo`}
                        height="45"
                        loading="lazy"
                        src={brand.logoUrl}
                        width="76"
                      />
                    ) : (
                      <span className={styles.logoPlaceholder}>No logo</span>
                    )}
                    <b>{brand.name}</b>
                    <span
                      className={`${styles.status} ${brand.active ? styles.active : styles.disabled}`}
                    >
                      {brand.active ? "Active" : "Disabled"}
                    </span>
                  </div>
                  <p>{brand.description || "No description"}</p>
                  <small>
                    Display order {brand.displayOrder} ·{" "}
                    {brand.productCount ?? 0} products
                  </small>
                  <div className={styles.actions}>
                    <CatalogActionButton
                      action="view"
                      onClick={async () =>
                        setDialog({
                          mode: "view",
                          brand: await catalogService.getBrand(brand.id),
                        })
                      }
                    />
                    {allowed.BRAND_UPDATE && (
                      <CatalogActionButton
                        action="edit"
                        onClick={() => openForm("edit", brand)}
                      />
                    )}
                    {brand.active
                      ? allowed.BRAND_DISABLE && (
                          <CatalogActionButton
                            action="disable"
                            onClick={() =>
                              setPending({ brand, action: "disable" })
                            }
                          />
                        )
                      : allowed.BRAND_ENABLE && (
                          <CatalogActionButton
                            action="enable"
                            onClick={() =>
                              setPending({ brand, action: "enable" })
                            }
                          />
                        )}
                    {allowed.BRAND_DELETE && (
                      <CatalogActionButton
                        action="delete"
                        onClick={() => setPending({ brand, action: "delete" })}
                      />
                    )}
                  </div>
                </article>
              ))}
          </div>
          <CatalogPagination
            count={result?.totalElements || 0}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
            page={page}
            rowsPerPage={pageSize}
          />
        </section>
        {(dialog?.mode === "create" || dialog?.mode === "edit") && (
          <BrandEditor
            brand={dialog.brand}
            canManageImages={allowed.BRAND_IMAGE_MANAGE}
            canEnable={allowed.BRAND_ENABLE}
            canDisable={allowed.BRAND_DISABLE}
            mode={dialog.mode}
            onClose={() => setDialog(null)}
            onSave={saved}
            positions={positions}
          />
        )}
        {dialog?.mode === "view" && (
          <div
            className={styles.overlay}
            onMouseDown={(event) =>
              event.target === event.currentTarget && setDialog(null)
            }
          >
            <section aria-modal="true" className={styles.dialog} role="dialog">
              <header className={styles.dialogHeader}>
                <h2>Brand details</h2>
                <button
                  aria-label="Close dialog"
                  className={styles.close}
                  onClick={() => setDialog(null)}
                  type="button"
                >
                  ×
                </button>
              </header>
              <div className={styles.dialogBody}>
                <div className={styles.detailLogo}>
                  {dialog.brand.logoUrl ? (
                    <img
                      alt={`${dialog.brand.name} logo`}
                      height="90"
                      src={dialog.brand.logoUrl}
                      width="140"
                    />
                  ) : (
                    <span className={styles.logoPlaceholder}>No logo</span>
                  )}
                  <div>
                    <h3>{dialog.brand.name}</h3>
                    <span
                      className={`${styles.status} ${dialog.brand.active ? styles.active : styles.disabled}`}
                    >
                      {dialog.brand.active ? "Active" : "Disabled"}
                    </span>
                  </div>
                </div>
                <dl className={styles.detailGrid}>
                  <div>
                    <dt>Description</dt>
                    <dd>{dialog.brand.description || "—"}</dd>
                  </div>
                  <div>
                    <dt>Display order</dt>
                    <dd>{dialog.brand.displayOrder}</dd>
                  </div>
                  <div>
                    <dt>Associated products</dt>
                    <dd>{dialog.brand.productCount}</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>
                      {dialog.brand.createdAt
                        ? new Date(dialog.brand.createdAt).toLocaleString()
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>Updated</dt>
                    <dd>
                      {dialog.brand.updatedAt
                        ? new Date(dialog.brand.updatedAt).toLocaleString()
                        : "—"}
                    </dd>
                  </div>
                </dl>
              </div>
              <footer className={styles.dialogFooter}>
                <button
                  className={styles.secondaryButton}
                  onClick={() => setDialog(null)}
                  type="button"
                >
                  Close
                </button>
                {allowed.BRAND_UPDATE && (
                  <CatalogActionButton
                    action="edit"
                    label="Edit brand"
                    onClick={() => openForm("edit", dialog.brand)}
                  />
                )}
              </footer>
            </section>
          </div>
        )}
        {pending && (
          <div className={styles.overlay}>
            <section
              aria-modal="true"
              className={styles.confirmDialog}
              role="alertdialog"
            >
              <header className={styles.dialogHeader}>
                <h2>
                  {pending.action === "delete"
                    ? "Delete brand?"
                    : `${pending.action === "enable" ? "Enable" : "Disable"} brand?`}
                </h2>
                <button
                  aria-label="Close dialog"
                  className={styles.close}
                  disabled={busy}
                  onClick={() => {
                    setPending(null);
                    setError("");
                  }}
                  type="button"
                >
                  ×
                </button>
              </header>
              <div className={styles.dialogBody}>
                <p>
                  {pending.action === "delete"
                    ? `Delete “${pending.brand.name}”? This is allowed only when no products depend on the brand.`
                    : pending.action === "disable"
                      ? `Disable “${pending.brand.name}”? It will be hidden from the public brand listing. Product relationships will remain.`
                      : `Enable “${pending.brand.name}” for public listings?`}
                </p>
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
              </div>
              <footer className={styles.dialogFooter}>
                <button
                  className={styles.secondaryButton}
                  disabled={busy}
                  onClick={() => {
                    setPending(null);
                    setError("");
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <CatalogActionButton
                  action={pending.action}
                  label={
                    busy
                      ? "Please wait…"
                      : pending.action === "delete"
                        ? "Delete brand"
                        : pending.action === "enable"
                          ? "Enable brand"
                          : "Disable brand"
                  }
                  loading={busy}
                  onClick={runAction}
                />
              </footer>
            </section>
          </div>
        )}
      </main>
    </AdminLayout>
  );
}
