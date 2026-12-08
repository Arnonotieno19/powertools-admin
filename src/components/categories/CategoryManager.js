import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import CatalogPagination from "@/components/common/CatalogPagination";
import usePageSizePreference from "@/hooks/usePageSizePreference";
import { PERMISSIONS, hasPermission } from "@/config/permissions";
import { catalogService } from "@/services/catalogService";
import { useAuthStore } from "@/store/authStore";
import styles from "@/styles/Categories.module.css";
import SEOFields from "@/components/catalog/SEOFields";

const emptyForm = {
  name: "",
  parentId: "",
  description: "",
  sortOrder: 0,
  active: true,
  imageUrl: "",
  slug: "",
  seoTitle: "",
  seoDescription: "",
  imageAltText: "",
};

function Icon({ name }) {
  const paths = {
    eye: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    edit: (
      <>
        <path d="m16 3 5 5-12 12-5 1 1-5z" />
        <path d="m13 6 5 5" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15" />
        <path d="M10 10v7m4-7v7" />
      </>
    ),
    power: (
      <>
        <path d="M12 2v10" />
        <path d="M6 5a8 8 0 1 0 12 0" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    plus: <path d="M12 5v14m-7-7h14" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="3" width="18" height="18" />
        <circle cx="8" cy="8" r="2" />
        <path d="m3 17 5-5 4 4 4-6 5 7" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] || paths.image}
    </svg>
  );
}

function ActionButton({ label, type, onClick, disabled }) {
  return (
    <CatalogActionButton
      action={type}
      disabled={disabled}
      label={label}
      onClick={onClick}
    />
  );
}

function CategoryDialog({
  mode,
  category,
  parents,
  canManageImages,
  canEnable,
  canDisable,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() =>
    mode === "edit" && category
      ? {
          name: category.name || "",
          parentId: category.parentId || "",
          description: category.description || "",
          sortOrder: category.sortOrder ?? 0,
          active: Boolean(category.active),
          imageUrl: category.imageUrl || "",
          slug: category.slug || "",
          seoTitle: category.seoTitle || "",
          seoDescription: category.seoDescription || "",
          imageAltText: category.imageAltText || "",
        }
      : { ...emptyForm, sortOrder: parents.filter((item) => !item.parentId).length + 1, active: canEnable },
  );
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(() => category?.imageUrl || "");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [removeCurrentImage, setRemoveCurrentImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [subcategories, setSubcategories] = useState([]);
  const siblingCategories = parents.filter((item) =>
    (form.parentId ? Number(form.parentId) : null) === (item.parentId || null) && item.id !== category?.id,
  );
  const orderCount = siblingCategories.length + (mode === "create" ? 1 : 0);
  const moveOccupant = siblingCategories.find((item) => item.sortOrder === Number(form.sortOrder));

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const acceptFile = (selected) => {
    if (!selected) return;
    if (
      !new Set(["image/jpeg", "image/png", "image/webp"]).has(selected.type)
    ) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("The image must be no larger than 5 MB.");
      return;
    }
    setError("");
    setFile(selected);
    if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(selected));
    setForm((current) => ({ ...current, imageUrl: "" }));
  };

  async function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Category name is required.");
      return;
    }
    if (form.imageUrl && !/^https?:\/\//i.test(form.imageUrl)) {
      setError("Image URL must begin with http:// or https://.");
      return;
    }
    const childNames = subcategories.map((child) => child.name.trim().toLocaleLowerCase());
    if (childNames.some((name) => !name) || new Set(childNames).size !== childNames.length) {
      setError("Enter a name for every subcategory and use unique names.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        parentId: form.parentId ? Number(form.parentId) : null,
        sortOrder: Number(form.sortOrder) || 0,
        active: form.active,
        imageUrl:
          canManageImages && form.imageUrl.trim() !== (category?.imageUrl || "")
            ? form.imageUrl.trim() || null
            : null,
        slug: form.slug.trim() || null,
        seoTitle: form.seoTitle,
        seoDescription: form.seoDescription,
        imageAltText: form.imageAltText,
      };
      let saved;
      if (mode === "edit") {
        saved = await catalogService.updateCategory(category.id, payload);
      } else {
        saved = subcategories.length
          ? await catalogService.createCategoryWithSubcategories({
              category: payload,
              subcategories: subcategories.map((child, index) => ({
                name: child.name.trim(),
                description: child.description.trim(),
                parentId: null,
                sortOrder: index + 1,
                active: child.active,
              })),
            })
          : await catalogService.createCategory(payload);
      }
      if (file && canManageImages) {
        await catalogService.uploadCategoryImage(
          saved.id,
          file,
          setUploadProgress,
        );
      } else if (removeCurrentImage && mode === "edit" && canManageImages) {
        await catalogService.removeCategoryImage(saved.id);
      }
      await onSave(mode === "edit" ? "Category updated." : "Category created.");
    } catch (requestError) {
      setError(requestError.message || "Unable to save this category.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) =>
        event.target === event.currentTarget && !saving && onClose()
      }
    >
      <section
        aria-labelledby="category-dialog-title"
        aria-modal="true"
        className={styles.dialog}
        role="dialog"
      >
        <form onSubmit={submit}>
          <header className={styles.dialogHeader}>
            <div>
              <h2 id="category-dialog-title">
                {mode === "edit" ? "Edit category" : "Add category"}
              </h2>
              <p>
                {mode === "edit"
                  ? "Update category details and storefront visibility."
                  : "Create a category for your product catalogue."}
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
                Category name <span className={styles.required}>*</span>
                <input
                  autoFocus
                  maxLength={150}
                  onChange={(event) => set("name", event.target.value)}
                  required
                  value={form.name}
                />
              </label>
              {mode === "edit" && category?.parentId ? <label className={styles.field}>
                Parent category
                <select onChange={(event) => set("parentId", event.target.value)} value={form.parentId}>
                  {parents.filter((parent) => parent.id !== category.id).map((parent) => <option key={parent.id} value={parent.id}>{parent.name}</option>)}
                </select>
              </label> : null}
              <label className={`${styles.field} ${styles.wide}`}>
                Description
                <textarea
                  maxLength={500}
                  onChange={(event) => set("description", event.target.value)}
                  rows={3}
                  value={form.description}
                />
              </label>
              <label className={styles.field}>
                Sort order
                <select onChange={(event) => set("sortOrder", event.target.value)} value={form.sortOrder}>
                  {Array.from({ length: Math.max(orderCount, 1) }, (_, index) => index + 1).map((position) => {
                    const occupant = siblingCategories.find((item) => item.sortOrder === position);
                    return <option key={position} value={position}>{position}{occupant ? ` — ${occupant.name}` : mode === "edit" && position === category?.sortOrder ? ` — Current position` : ""}</option>;
                  })}
                </select>
                <small>{mode === "edit" ? "Saving exchanges positions with the category currently at the selected position." : "New categories are placed at the selected position."}</small>
                {mode === "edit" && Number(form.parentId || 0) === Number(category?.parentId || 0) && moveOccupant && Number(form.sortOrder) !== category?.sortOrder && <small className={styles.orderPreview}>{category.name} will move to position {form.sortOrder}, and {moveOccupant.name} will move to position {category.sortOrder}.</small>}
              </label>
              <label className={styles.activeToggle}>
                <span>
                  <b>Active category</b>
                  <small>Available to the storefront.</small>
                </span>
                <input
                  checked={form.active}
                  disabled={form.active ? !canDisable : !canEnable}
                  onChange={(event) => set("active", event.target.checked)}
                  type="checkbox"
                />
              </label>
              {canManageImages && (
                <div className={`${styles.field} ${styles.wide}`}>
                  <span className={styles.label}>
                    Category image <small>(optional)</small>
                  </span>
                  <p className={styles.helper}>
                    Upload an image or use an external image URL.
                  </p>
                  <label
                    className={styles.uploadArea}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      acceptFile(event.dataTransfer.files[0]);
                    }}
                  >
                    <Icon name="image" />
                    <span>
                      <b>Choose or drop an image</b>
                      <small>JPEG, PNG or WebP · up to 5 MB</small>
                    </span>
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => acceptFile(event.target.files[0])}
                      type="file"
                    />
                  </label>
                  {file && (
                    <p className={styles.fileName}>
                      {file.name} · {(file.size / 1024).toFixed(0)} KB
                    </p>
                  )}
                  {file && saving && (
                    <progress
                      className={styles.progress}
                      max="100"
                      value={uploadProgress}
                    />
                  )}
                  <label className={styles.field}>
                    Image URL
                    <input
                      onChange={(event) => {
                        set("imageUrl", event.target.value);
                        setFile(null);
                        setPreviewUrl(event.target.value);
                      }}
                      placeholder="https://example.com/category.webp"
                      type="url"
                      value={form.imageUrl}
                    />
                  </label>
                  {previewUrl && (
                    <div className={styles.imagePreview}>
                      <img
                        alt="Category preview"
                        onError={(event) => {
                          event.currentTarget.dataset.failed = "true";
                        }}
                        src={previewUrl}
                      />
                      <button
                        onClick={() => {
                          setFile(null);
                          setPreviewUrl("");
                          set("imageUrl", "");
                          setRemoveCurrentImage(Boolean(category?.imageUrl));
                        }}
                        type="button"
                      >
                        Remove image
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
            <SEOFields kind="category" name={form.name} description={form.description} imageUrl={form.imageUrl || previewUrl} values={form} onChange={set} />
            {mode === "create" && <section className={styles.subcategoryEditor}>
              <div className={styles.subcategoryEditorHeader}><div><h3>Subcategories</h3><small>{subcategories.length} pending</small></div><button className={styles.secondaryButton} type="button" onClick={() => setSubcategories((current) => [...current, { name: "", description: "", active: canEnable }])}><Icon name="plus" /> Add subcategory</button></div>
              {subcategories.length ? <div className={styles.subcategoryDraftList}>{subcategories.map((child, index) => <div className={styles.subcategoryDraft} key={index}><div className={styles.subcategoryDraftTitle}><b>Subcategory {index + 1}</b><button aria-label={`Remove subcategory ${index + 1}`} type="button" onClick={() => setSubcategories((current) => current.filter((_, childIndex) => childIndex !== index))}>×</button></div><label className={styles.field}>Subcategory name *<input required value={child.name} onChange={(event) => setSubcategories((current) => current.map((item, childIndex) => childIndex === index ? { ...item, name: event.target.value } : item))} /></label><label className={styles.field}>Description<textarea rows={2} value={child.description} onChange={(event) => setSubcategories((current) => current.map((item, childIndex) => childIndex === index ? { ...item, description: event.target.value } : item))} /></label><label className={styles.activeToggle}><span><b>Active</b><small>Available to the storefront.</small></span><input type="checkbox" checked={child.active} disabled={child.active ? !canDisable : !canEnable} onChange={(event) => setSubcategories((current) => current.map((item, childIndex) => childIndex === index ? { ...item, active: event.target.checked } : item))} /></label></div>)}</div> : <p className={styles.subcategoryEmpty}>No subcategories added. You can create them later.</p>}
            </section>}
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
            <button
              className={styles.primaryButton}
              disabled={saving}
              type="submit"
            >
              {saving
                ? "Saving…"
                : mode === "edit"
                  ? "Save changes"
                  : "Create category"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function DetailsDialog({ category, onClose, onEdit, onManageChildren }) {
  return (
    <div className={styles.overlay}>
      <section
        aria-labelledby="category-details-title"
        aria-modal="true"
        className={styles.dialog}
        role="dialog"
      >
        <header className={styles.dialogHeader}>
          <div>
            <h2 id="category-details-title">Category details</h2>
          </div>
          <button
            aria-label="Close dialog"
            className={styles.close}
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </header>
        <div className={styles.dialogBody}>
          <div className={styles.detailIntro}>
            {category.imageUrl ? (
              <img alt="" src={category.imageUrl} />
            ) : (
              <span>
                <Icon name="image" />
              </span>
            )}
            <div>
              <h3>{category.name}</h3>
              <span
                className={`${styles.status} ${category.active ? styles.active : styles.disabled}`}
              >
                {category.active ? "Active" : "Disabled"}
              </span>
            </div>
          </div>
          <dl className={styles.detailGrid}>
            <div>
              <dt>Parent category</dt>
              <dd>{category.parentName || "Top level"}</dd>
            </div>
            <div>
              <dt>Sort order</dt>
              <dd>{category.sortOrder}</dd>
            </div>
            <div>
              <dt>Associated products</dt>
              <dd>{category.productCount}</dd>
            </div>
            <div>
              <dt>Direct subcategories</dt>
              <dd>{category.childCount}</dd>
            </div>
            <div className={styles.wide}>
              <dt>Description</dt>
              <dd>{category.description || "—"}</dd>
            </div>
          </dl>
          <section className={styles.modalChildren}>
            <div className={styles.subcategoryEditorHeader}><div><h3>Subcategories ({category.children?.length || 0})</h3><small>Direct categories under this parent.</small></div>{onManageChildren && <button className={styles.secondaryButton} type="button" onClick={onManageChildren}>Manage subcategories</button>}</div>
            {category.children?.length ? <ul>{category.children.map((child) => <li key={child.id}><b>{child.name}</b><span>{child.active ? "Active" : "Disabled"} · Order {child.sortOrder}</span></li>)}</ul> : <div className={styles.subcategoryEmpty}><b>No subcategories yet</b><br />Create subcategories to organize products under this category.</div>}
          </section>
        </div>
        <footer className={styles.dialogFooter}>
          <button
            className={styles.secondaryButton}
            onClick={onClose}
            type="button"
          >
            Close
          </button>
          {onEdit && (
            <button
              className={styles.primaryButton}
              onClick={onEdit}
              type="button"
            >
              Edit category
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}

export default function CategoryManager() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pageData, setPageData] = useState(null);
  const [parents, setParents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [hierarchy, setHierarchy] = useState("top");
  const [page, setPage] = useState(0);
  const [size, setSize] = usePageSizePreference("categoryRowsPerPage", 30);
  const [dialog, setDialog] = useState(null);
  const [pending, setPending] = useState(null);
  const [working, setWorking] = useState(false);
  const editQueryHandled = useRef("");

  const permissions = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(PERMISSIONS).map(([key, value]) => [
          key,
          hasPermission(user, value),
        ]),
      ),
    [user],
  );
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { search, status, hierarchy, page, size };
      const [result, counts] = await Promise.all([
        catalogService.getCategoryPage(params),
        catalogService.getCategorySummary(),
      ]);
      setPageData(result);
      setItems(result.content || []);
      setSummary(counts);
    } catch (requestError) {
      setError(requestError.message || "Unable to load categories.");
    } finally {
      setLoading(false);
    }
  }, [hierarchy, page, search, size, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const id = router.query.edit;
    if (!router.isReady || !id || editQueryHandled.current === String(id)) return;
    editQueryHandled.current = String(id);
    catalogService.getCategory(id).then((category) => openEditor("edit", category)).catch((requestError) => setNotice(requestError.message || "Unable to load category for editing."));
  }, [router.isReady, router.query.edit]);

  async function openEditor(mode, category = null) {
    try {
      const choices = await catalogService.getCategoryParents(
        mode === "edit" ? category.id : undefined,
      );
      setParents(choices || []);
      setDialog({ mode, category });
    } catch (requestError) {
      setNotice(
        requestError.message || "Unable to load eligible parent categories.",
      );
    }
  }

  async function saved(message) {
    setDialog(null);
    setNotice(message);
    if (router.query.edit) await router.replace("/categories", undefined, { shallow: true });
    await load();
  }

  function closeEditor() {
    setDialog(null);
    if (router.query.edit) router.replace("/categories", undefined, { shallow: true });
  }

  async function confirmAction() {
    if (!pending) return;
    setWorking(true);
    setError("");
    try {
      if (pending.kind === "delete")
        await catalogService.deleteCategory(pending.category.id);
      else
        await catalogService.setCategoryStatus(
          pending.category.id,
          pending.kind === "enable",
        );
      setPending(null);
      setNotice(
        pending.kind === "delete"
          ? "Category deleted."
          : `Category ${pending.kind === "enable" ? "enabled" : "disabled"}.`,
      );
      await load();
    } catch (requestError) {
      setError(
        requestError.message || "The category action could not be completed.",
      );
    } finally {
      setWorking(false);
    }
  }

  const stats = [
    ["Total categories", summary?.total, "layers"],
    ["Active", summary?.active, "check"],
    ["Disabled", summary?.disabled, "power"],
    ["Subcategories", summary?.subcategories, "image"],
  ];

  return (
    <AdminLayout permission={PERMISSIONS.CATEGORY_VIEW}>
      <main className={styles.page}>
        <div className={styles.breadcrumb}>Catalog / Categories</div>
        <div className={styles.heading}>
          <PageHeader
            description="Manage product categories, hierarchy and storefront visibility."
            title="Categories"
          />
          {permissions.CATEGORY_CREATE && (
            <button
              className={styles.primaryButton}
              onClick={() => openEditor("create")}
              type="button"
            >
              <Icon name="plus" /> Add category
            </button>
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
          {stats.map(([label, value, icon]) => (
            <div className={styles.stat} key={label}>
              <div>
                <span>{label}</span>
                <strong>
                  {value ?? <i className={styles.statSkeleton} />}
                </strong>
              </div>
              <span className={styles.statIcon}>
                <Icon name={icon} />
              </span>
            </div>
          ))}
        </div>
        <section className={styles.panel}>
          <header className={styles.panelHeader}>
            <div>
              <h2>{hierarchy === "top" ? "Top-level categories" : hierarchy === "child" ? "Subcategories" : "All categories"}</h2>
              <p>Organize and maintain your product catalogue.</p>
            </div>
            <span>{pageData?.totalElements ?? "—"} categories</span>
          </header>
          <div className={styles.filters}>
            <label className={styles.search}>
              <Icon name="search" />
              <input
                aria-label="Search categories"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                placeholder="Search categories…"
                value={search}
              />
            </label>
            <select
              aria-label="Filter category status"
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
            <select
              aria-label="Filter category hierarchy"
              onChange={(event) => {
                setHierarchy(event.target.value);
                setPage(0);
              }}
              value={hierarchy}
            >
              <option value="all">All categories</option>
              <option value="top">Top-level categories</option>
              <option value="child">Subcategories</option>
            </select>
            <button
              className={styles.secondaryButton}
              onClick={() => {
                setSearch("");
                setStatus("all");
                setHierarchy("top");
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
                  <th>Category</th>
                  <th>Parent category</th>
                  <th>Description</th>
                  <th>Sort order</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading
                  ? Array.from({ length: size > 10 ? 6 : 5 }, (_, index) => (
                      <tr key={`loading-${index}`}>
                        <td colSpan="6">
                          <span className={styles.rowSkeleton} />
                        </td>
                      </tr>
                    ))
                  : items.map((category) => (
                      <tr
                        key={category.id}
                        className={styles.clickableRow}
                        tabIndex={0}
                        onClick={() => router.push(`/categories/${category.id}`)}
                        onKeyDown={(event) => {
                          if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                            event.preventDefault();
                            router.push(`/categories/${category.id}`);
                          }
                        }}
                      >
                        <td onClick={(event) => event.stopPropagation()}>
                          <div className={styles.categoryCell}>
                            {category.imageUrl ? (
                              <img
                                alt=""
                                loading="lazy"
                                src={category.imageUrl}
                              />
                            ) : (
                              <span>
                                <Icon name="image" />
                              </span>
                            )}
                            <div>
                              <b>{category.name}</b>
                              <small>
                                {category.parentId
                                  ? "Subcategory"
                                  : "Top level"}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>{category.parentName || "Top level"}</td>
                        <td>
                          <span
                            className={styles.description}
                            title={category.description || "—"}
                          >
                            {category.description || "—"}
                          </span>
                        </td>
                        <td>{category.sortOrder}</td>
                        <td>
                          <span
                            className={`${styles.status} ${category.active ? styles.active : styles.disabled}`}
                          >
                            {category.active ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actions}>
                            <ActionButton
                              label="View category"
                              type="view"
                              onClick={async () => {
                                try {
                                  const [details, subcategoryPage] = await Promise.all([
                                    catalogService.getCategory(category.id),
                                    catalogService.getCategoryPage({ hierarchy: "child", parentId: category.id, page: 0, size: 100 }),
                                  ]);
                                  setDialog({
                                    mode: "view",
                                    category: { ...details, children: subcategoryPage?.content || [] },
                                  });
                                } catch (requestError) {
                                  setNotice(requestError.message);
                                }
                              }}
                            />
                            {permissions.CATEGORY_UPDATE && (
                              <ActionButton
                                label="Edit category"
                                type="edit"
                                onClick={() => openEditor("edit", category)}
                              />
                            )}
                            {category.active
                              ? permissions.CATEGORY_DISABLE && (
                                  <ActionButton
                                    label="Disable category"
                                    type="disable"
                                    onClick={() =>
                                      setPending({ category, kind: "disable" })
                                    }
                                  />
                                )
                              : permissions.CATEGORY_ENABLE && (
                                  <ActionButton
                                    label="Enable category"
                                    type="enable"
                                    onClick={() =>
                                      setPending({ category, kind: "enable" })
                                    }
                                  />
                                )}
                            {permissions.CATEGORY_DELETE && (
                              <ActionButton
                                label="Delete category"
                                type="delete"
                                onClick={() =>
                                  setPending({ category, kind: "delete" })
                                }
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                {!loading && !error && items.length === 0 && (
                  <tr>
                    <td className={styles.empty} colSpan="6">
                      No categories match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className={styles.mobileList}>
            {loading
              ? Array.from({ length: 4 }, (_, index) => (
                  <span className={styles.mobileSkeleton} key={index} />
                ))
              : items.map((category) => (
                  <article className={styles.mobileCard} key={category.id}>
                    <div className={styles.mobileCardHead}>
                      <div className={styles.categoryCell}>
                        {category.imageUrl ? (
                          <img alt="" src={category.imageUrl} />
                        ) : (
                          <span>
                            <Icon name="image" />
                          </span>
                        )}
                        <div>
                          <b>{category.name}</b>
                          <small>{category.parentName || "Top level"}</small>
                        </div>
                      </div>
                      <span
                        className={`${styles.status} ${category.active ? styles.active : styles.disabled}`}
                      >
                        {category.active ? "Active" : "Disabled"}
                      </span>
                    </div>
                    <p>{category.description || "No description"}</p>
                    <button className={styles.secondaryButton} type="button" onClick={() => router.push(`/categories/${category.id}`)}>Open category details</button>
                    <div className={styles.mobileCardFoot}>
                      <span>Sort: {category.sortOrder}</span>
                      <div className={styles.actions}>
                        <ActionButton
                          label="View category"
                          type="view"
                          onClick={async () => {
                            const [data, subcategoryPage] = await Promise.all([
                              catalogService.getCategory(category.id),
                              catalogService.getCategoryPage({ hierarchy: "child", parentId: category.id, page: 0, size: 100 }),
                            ]);
                            setDialog({ mode: "view", category: { ...data, children: subcategoryPage?.content || [] } });
                          }}
                        />
                        {permissions.CATEGORY_UPDATE && (
                          <ActionButton
                            label="Edit category"
                            type="edit"
                            onClick={() => openEditor("edit", category)}
                          />
                        )}
                        {category.active
                          ? permissions.CATEGORY_DISABLE && (
                              <ActionButton
                                label="Disable category"
                                type="disable"
                                onClick={() =>
                                  setPending({ category, kind: "disable" })
                                }
                              />
                            )
                          : permissions.CATEGORY_ENABLE && (
                              <ActionButton
                                label="Enable category"
                                type="enable"
                                onClick={() =>
                                  setPending({ category, kind: "enable" })
                                }
                              />
                            )}
                        {permissions.CATEGORY_DELETE && (
                          <ActionButton
                            label="Delete category"
                            type="delete"
                            onClick={() =>
                              setPending({ category, kind: "delete" })
                            }
                          />
                        )}
                      </div>
                    </div>
                  </article>
                ))}
          </div>
          <CatalogPagination
            count={pageData?.totalElements || 0}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={(event) => {
              setSize(Number(event.target.value));
              setPage(0);
            }}
            page={page}
            rowsPerPage={size}
          />
        </section>
        {dialog?.mode === "create" || dialog?.mode === "edit" ? (
          <CategoryDialog
            canManageImages={permissions.CATEGORY_IMAGE_MANAGE}
            canEnable={permissions.CATEGORY_ENABLE}
            canDisable={permissions.CATEGORY_DISABLE}
            category={dialog.category}
            mode={dialog.mode}
            onClose={closeEditor}
            onManageChildren={() => { const id = dialog.category.id; setDialog(null); router.push(`/categories/${id}`); }}
            onSave={saved}
            parents={parents}
          />
        ) : null}
        {dialog?.mode === "view" && (
          <DetailsDialog
            category={dialog.category}
            onClose={() => setDialog(null)}
            onEdit={
              permissions.CATEGORY_UPDATE
                ? () => openEditor("edit", dialog.category)
                : null
            }
          />
        )}
        {pending && (
          <div className={styles.overlay}>
            <section
              aria-labelledby="confirm-title"
              aria-modal="true"
              className={styles.confirmDialog}
              role="alertdialog"
            >
              <header className={styles.dialogHeader}>
                <h2 id="confirm-title">
                  {pending.kind === "delete"
                    ? "Delete category?"
                    : `${pending.kind === "enable" ? "Enable" : "Disable"} category?`}
                </h2>
              </header>
              <div className={styles.dialogBody}>
                <p>
                  {pending.kind === "delete"
                    ? `Permanently delete “${pending.category.name}”? Categories with associated products or subcategories cannot be deleted.`
                    : pending.kind === "disable"
                      ? `Disable “${pending.category.name}”? It will no longer appear in public category navigation. Products and child records will be retained.`
                      : `Enable “${pending.category.name}” for storefront display?`}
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
                  disabled={working}
                  onClick={() => {
                    setPending(null);
                    setError("");
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className={
                    pending.kind === "delete"
                      ? styles.dangerButton
                      : styles.primaryButton
                  }
                  disabled={working}
                  onClick={confirmAction}
                  type="button"
                >
                  {working
                    ? "Please wait…"
                    : pending.kind === "delete"
                      ? "Delete category"
                      : pending.kind === "enable"
                        ? "Enable category"
                        : "Disable category"}
                </button>
              </footer>
            </section>
          </div>
        )}
      </main>
    </AdminLayout>
  );
}
