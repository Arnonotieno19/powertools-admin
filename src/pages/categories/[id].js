import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import EmptyState from "@/components/common/EmptyState";
import StatusBadge from "@/components/common/StatusBadge";
import CatalogPagination from "@/components/common/CatalogPagination";
import { catalogService } from "@/services/catalogService";
import { PERMISSIONS, hasPermission } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import styles from "@/styles/Categories.module.css";

export default function CategoryDetailsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const canUpdate = hasPermission(user, PERMISSIONS.CATEGORY_UPDATE);
  const canCreate = hasPermission(user, PERMISSIONS.CATEGORY_CREATE);
  const canDelete = hasPermission(user, PERMISSIONS.CATEGORY_DELETE);
  const canEnable = hasPermission(user, PERMISSIONS.CATEGORY_ENABLE);
  const canDisable = hasPermission(user, PERMISSIONS.CATEGORY_DISABLE);
  const canManageImages = hasPermission(user, PERMISSIONS.CATEGORY_IMAGE_MANAGE);
  const [category, setCategory] = useState(null);
  const [children, setChildren] = useState([]);
  const [childPageData, setChildPageData] = useState(null);
  const [childPage, setChildPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [drafts, setDrafts] = useState([]);

  const load = useCallback(async () => {
    if (!router.isReady || !router.query.id) return;
    setLoading(true);
    setError("");
    try {
      const id = Number(router.query.id);
      const [details, page] = await Promise.all([
        catalogService.getCategory(id),
        catalogService.getCategoryPage({ hierarchy: "child", parentId: id, page: childPage, size: 10 }),
      ]);
      if (!details) throw new Error("Category not found.");
      setCategory(details);
      setChildren(page?.content || []);
      setChildPageData(page);
    } catch (loadError) {
      setError(loadError.message || "Unable to load category details.");
    } finally {
      setLoading(false);
    }
  }, [childPage, router.isReady, router.query.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function startCreate() {
    setEditing(null);
    setDrafts([{ name: "", description: "", active: canEnable, sortOrder: (category?.childCount || 0) + 1, imageUrl: "", imageFile: null }]);
    setFormError("");
    setFormOpen(true);
  }

  function startEdit(child) {
    setEditing(child);
    setDrafts([{ id: child.id, name: child.name || "", description: child.description || "", active: Boolean(child.active), sortOrder: child.sortOrder ?? 1, imageUrl: child.imageUrl || "", imageFile: null }]);
    setFormError("");
    setFormOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    const names = drafts.map((item) => item.name.trim().toLocaleLowerCase());
    if (!names.length || names.some((name) => !name) || new Set(names).size !== names.length) { setFormError("Enter a unique name for every subcategory."); return; }
    setSaving(true);
    setFormError("");
    try {
      let saved;
      if (editing) {
        const draft = drafts[0];
        saved = await catalogService.updateCategory(editing.id, {
          name: draft.name.trim(), description: draft.description.trim(), parentId: Number(category.id),
          sortOrder: Number(draft.sortOrder), active: draft.active,
          imageUrl: canManageImages ? (draft.imageUrl || null) : null,
        });
        if (draft.imageFile && canManageImages) await catalogService.uploadCategoryImage(saved.id, draft.imageFile);
      } else {
        saved = await catalogService.createSubcategories({
          parentId: Number(category.id),
          subcategories: drafts.map((draft, index) => ({
            name: draft.name.trim(), description: draft.description.trim(), parentId: Number(category.id),
            sortOrder: Number(draft.sortOrder) || (category.childCount || 0) + index + 1,
            active: draft.active, imageUrl: canManageImages ? (draft.imageUrl || null) : null,
          })),
        });
        if (canManageImages) {
          for (let index = 0; index < drafts.length; index++) {
            if (drafts[index].imageFile) await catalogService.uploadCategoryImage(saved[index].id, drafts[index].imageFile);
          }
        }
      }
      setFormOpen(false);
      setNotice(editing ? "Subcategory updated." : "Subcategory created.");
      await load();
    } catch (saveError) {
      setFormError(saveError.message || "Unable to save this subcategory.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(item) {
    try {
      await catalogService.setCategoryStatus(item.id, !item.active);
      setNotice(`Subcategory ${item.active ? "disabled" : "enabled"}.`);
      await load();
    } catch (statusError) { setNotice(statusError.message || "Unable to update subcategory status."); }
  }

  async function setCurrentStatus() {
    try {
      await catalogService.setCategoryStatus(category.id, !category.active);
      setNotice(`Category ${category.active ? "disabled" : "enabled"}.`);
      await load();
    } catch (statusError) { setNotice(statusError.message || "Unable to update category status."); }
  }

  async function removeCurrentCategory() {
    if (!window.confirm(`Delete “${category.name}”? Categories with products or subcategories cannot be deleted.`)) return;
    try {
      await catalogService.deleteCategory(category.id);
      await router.push("/categories");
    } catch (deleteError) { setNotice(deleteError.message || "Unable to delete this category."); }
  }

  async function remove(item) {
    if (!window.confirm(`Delete “${item.name}”? Existing products and child categories will be retained.`)) return;
    try {
      await catalogService.deleteCategory(item.id);
      setNotice("Subcategory deleted.");
      await load();
    } catch (deleteError) { setNotice(deleteError.message || "Unable to delete this subcategory."); }
  }

  const updateDraft = (index, key, value) => setDrafts((current) => current.map((item, draftIndex) => draftIndex === index ? { ...item, [key]: value } : item));

  return (
    <AdminLayout permission={PERMISSIONS.CATEGORY_VIEW}>
      <main className={styles.page}>
        <div className={styles.breadcrumb}><Link href="/categories">Catalog / Categories</Link> / {category?.name || "Category"}</div>
        <PageHeader title={category?.name || "Category details"} description="Category details and subcategory management.">
          <Button href="/categories" variant="outline">Back to Categories</Button>
          {category && canUpdate && <Button href={`/categories?edit=${category.id}`}>Edit Category</Button>}
          {category && (category.active ? canDisable : canEnable) && <Button variant="outline" onClick={setCurrentStatus}>{category.active ? "Disable" : "Enable"}</Button>}
          {category && canDelete && <Button variant="danger" onClick={removeCurrentCategory}>Delete</Button>}
        </PageHeader>
        {notice && <div className={styles.notice} role="status">{notice}<button type="button" onClick={() => setNotice("")}>×</button></div>}
        {error ? <ErrorState message={error} onRetry={load} /> : loading ? <Loader label="Loading category…" /> : category ? <>
          <section className={styles.detailOverview}>
            <div className={styles.detailIntro}>
              {category.imageUrl ? <img src={category.imageUrl} alt="" /> : <span aria-hidden="true">▧</span>}
              <div><h2>{category.name}</h2><StatusBadge status={category.active ? "ACTIVE" : "DISABLED"} /><p>{category.description || "No description provided."}</p></div>
            </div>
            <dl className={styles.detailGrid}>
              <div><dt>Category level</dt><dd>{category.parentId ? `Subcategory of ${category.parentName}` : "Top level"}</dd></div>
              <div><dt>Sort order</dt><dd>{category.sortOrder}</dd></div>
              <div><dt>Direct products</dt><dd>{category.productCount ?? 0}</dd></div>
              <div><dt>Direct subcategories</dt><dd>{category.childCount ?? 0}</dd></div>
            </dl>
          </section>
          <section className={styles.panel} style={{ marginTop: 18 }}>
            <header className={styles.panelHeader}><div><h2>Subcategories ({childPageData?.totalElements ?? category.childCount ?? 0})</h2><p>Manage categories directly under {category.name}.</p></div>{canCreate && <button className={styles.primaryButton} type="button" onClick={startCreate}>＋ Add subcategory</button>}</header>
            {formOpen && <form className={styles.inlineSubcategoryForm} onSubmit={save}>
              <div className={styles.subcategoryDraftList}>{drafts.map((draft, index) => <div className={styles.subcategoryDraft} key={draft.id || index}>
                <div className={styles.subcategoryDraftTitle}><b>{editing ? `Edit ${editing.name}` : `Subcategory ${index + 1}`}</b>{!editing && <button type="button" aria-label={`Remove subcategory ${index + 1}`} onClick={() => setDrafts((current) => current.filter((_, draftIndex) => draftIndex !== index))}>×</button>}</div>
                <label className={styles.field}>Subcategory name *<input required maxLength={150} value={draft.name} onChange={(event) => updateDraft(index, "name", event.target.value)} /></label>
                <label className={styles.field}>Sort order<select value={draft.sortOrder} onChange={(event) => updateDraft(index, "sortOrder", event.target.value)}>{Array.from({ length: Math.max((category?.childCount || 0) + (editing ? 0 : drafts.length), 1) }, (_, position) => position + 1).map((position) => <option key={position} value={position}>{position}{position === Number(draft.sortOrder) ? " — selected" : ""}</option>)}</select></label>
                <label className={`${styles.field} ${styles.wide}`}>Description<textarea rows={2} value={draft.description} onChange={(event) => updateDraft(index, "description", event.target.value)} /></label>
                <label className={styles.activeToggle}><span><b>Active subcategory</b><small>Available to the storefront.</small></span><input type="checkbox" checked={draft.active} disabled={draft.active ? !canDisable : !canEnable} onChange={(event) => updateDraft(index, "active", event.target.checked)} /></label>
                {canManageImages && <div className={styles.field}><label>Image URL<input type="url" value={draft.imageUrl} onChange={(event) => updateDraft(index, "imageUrl", event.target.value)} /></label><label>Upload image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => updateDraft(index, "imageFile", event.target.files?.[0] || null)} /></label>{draft.imageFile && <small>{draft.imageFile.name}</small>}</div>}
              </div>)}</div>
              {!editing && <button className={styles.secondaryButton} type="button" onClick={() => setDrafts((current) => [...current, { name: "", description: "", active: canEnable, sortOrder: (category?.childCount || 0) + current.length + 1, imageUrl: "", imageFile: null }])}>＋ Add another subcategory</button>}
              {formError && <p className={styles.error} role="alert">{formError}</p>}
              <div className={styles.formActions}><button type="button" className={styles.secondaryButton} disabled={saving} onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className={styles.primaryButton} disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Save subcategory"}</button></div>
            </form>}
            {(childPageData?.totalElements ?? 0) > 0 ? <><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Subcategory</th><th>Description</th><th>Products</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>{children.map((child) => <tr key={child.id}><td><Link href={`/categories/${child.id}`}><b>{child.name}</b></Link></td><td><span className={styles.description}>{child.description || "—"}</span></td><td>{child.productCount ?? "—"}</td><td>{child.sortOrder}</td><td><StatusBadge status={child.active ? "ACTIVE" : "DISABLED"} /></td><td><div className={styles.actions}>{canUpdate && <button className={styles.secondaryButton} type="button" onClick={() => startEdit(child)}>Edit</button>}{(child.active ? canDisable : canEnable) && <button className={styles.secondaryButton} type="button" onClick={() => setStatus(child)}>{child.active ? "Disable" : "Enable"}</button>}{canDelete && <button className={styles.dangerButton} type="button" onClick={() => remove(child)}>Delete</button>}</div></td></tr>)}</tbody></table></div><CatalogPagination count={childPageData.totalElements} page={childPage} rowsPerPage={10} onPageChange={(_, next) => setChildPage(next)} onRowsPerPageChange={() => {}} /></> : <EmptyState title="No subcategories yet" message="Create subcategories to organize products under this category." />}
          </section>
        </> : null}
      </main>
    </AdminLayout>
  );
}
