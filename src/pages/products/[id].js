import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import StatusBadge from "@/components/common/StatusBadge";
import ProductForm from "@/components/products/ProductForm";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import PermissionGuard from "@/components/auth/PermissionGuard";
import { productService } from "@/services/productService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Forms.module.css";

export default function ProductDetail() {
  const router = useRouter();
  const [product, setProduct] = useState(null);
  const [options, setOptions] = useState({ brands: [], categories: [] });
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [optionsRetry, setOptionsRetry] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = router.query.edit === "1";
  useEffect(() => {
    let active = true;
    productService.getProductOptions()
      .then((result) => { if (active) setOptions(result || { brands: [], categories: [] }); })
      .catch((optionError) => { if (active) setOptionsError(optionError.message || "Unable to load product options."); })
      .finally(() => { if (active) setOptionsLoading(false); });
    return () => { active = false; };
  }, [optionsRetry]);
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    productService
      .getProduct(router.query.id)
      .then((data) => {
        if (active) {
          if (data) setProduct(data);
          else setError("Product not found.");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, router.query.id]);
  async function save(payload, files = []) {
    setSaving(true);
    setError("");
    try {
      await productService.updateProduct(product.id, payload);
      for (const [index, file] of files.entries())
        await productService.uploadImage(product.id, file, {
          altText: product.name,
          primaryImage: payload.images.length === 0 && index === 0,
        });
      const updated = await productService.getProduct(product.id);
      setProduct(updated);
      router.replace(`/products/${product.id}`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }
  return (
    <AdminLayout permission={PERMISSIONS.PRODUCT_VIEW}>
      <PageHeader
        title={product?.name || "Product"}
        description={
          editing
            ? "Edit catalogue and specification details."
            : "Catalogue, price and stock details."
        }
      >
        <Button href="/products" variant="outline">
          Back
        </Button>
        {!editing && (
          <PermissionGuard permission={PERMISSIONS.PRODUCT_UPDATE}>
            <Button href={`/products/${router.query.id}?edit=1`}>
              Edit Product
            </Button>
          </PermissionGuard>
        )}
      </PageHeader>
      {error ? (
        <ErrorState message={error} />
      ) : !product ? (
        <Loader label="Loading product…" />
      ) : editing ? (
        <PermissionGuard
          permission={PERMISSIONS.PRODUCT_UPDATE}
          fallback={
            <ErrorState message="You do not have permission to edit products." />
          }
        >
          <section className={styles.panel}>
            {optionsLoading ? (
              <p role="status">Loading brands and categories…</p>
            ) : optionsError ? (
              <div className={styles.danger} role="alert">
                {optionsError}{" "}
                <button className={styles.retryButton} type="button" onClick={() => {
                  setOptionsLoading(true);
                  setOptionsError("");
                  setOptionsRetry((count) => count + 1);
                }}>Retry</button>
              </div>
            ) : (options.parentCategories ?? options.categories).length === 0 && !product.categoryId ? (
              <div className={styles.danger} role="alert">No active categories are available. Existing category information remains unchanged until options can be loaded.</div>
            ) : (
              <ProductForm
                product={product}
                onSave={save}
                saving={saving}
                brands={options.brands}
                categories={options.parentCategories ?? options.categories}
              />
            )}
          </section>
        </PermissionGuard>
      ) : (
        <div className={styles.detailGrid}>
          <section className={styles.panel}>
            <div className={styles.meta}>
              {Object.entries({
                SKU: product.sku,
                Brand: product.brand,
                Category: product.category,
                Subcategory: product.subcategory,
                "Retail price": formatCurrency(product.retailPrice),
                "Wholesale price": formatCurrency(product.wholesaleBasePrice),
                VAT: `${product.vat}%`,
                Warranty: product.warranty,
                Weight: `${product.weight} kg`,
                "Available stock": product.stock,
              }).map(([key, value]) => (
                <div className={styles.metaItem} key={key}>
                  <small>{key}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <h3 style={{ marginTop: 22 }}>Specifications</h3>
            <div className={styles.meta} style={{ marginTop: 12 }}>
              {product.specifications.map((spec) => (
                <div className={styles.metaItem} key={spec.attribute}>
                  <small>{spec.attribute}</small>
                  <strong>{spec.value}</strong>
                </div>
              ))}
            </div>
          </section>
          <aside className={styles.panel}>
            <h3>Status</h3>
            <div style={{ margin: "14px 0" }}>
              <StatusBadge status={product.status} />
            </div>
            <p>{product.shortDescription}</p>
            <p style={{ color: "var(--muted)", fontSize: 12, marginTop: 12 }}>
              {product.fullDescription}
            </p>
          </aside>
        </div>
      )}
    </AdminLayout>
  );
}
