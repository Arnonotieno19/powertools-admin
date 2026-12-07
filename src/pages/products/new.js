import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import ProductForm from "@/components/products/ProductForm";
import { PERMISSIONS } from "@/config/permissions";
import { productService } from "@/services/productService";
import styles from "@/styles/Forms.module.css";

export default function NewProduct() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState({ brands: [], categories: [] });
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [optionsRetry, setOptionsRetry] = useState(0);
  useEffect(() => {
    let active = true;
    productService
      .getProductOptions()
      .then((result) => { if (active) setOptions(result || { brands: [], categories: [] }); })
      .catch((err) => { if (active) setOptionsError(err.message || "Unable to load product options."); })
      .finally(() => { if (active) setOptionsLoading(false); });
    return () => { active = false; };
  }, [optionsRetry]);
  async function save(payload, files = []) {
    setSaving(true);
    setError("");
    try {
      const created = await productService.createProduct(payload);
      for (const [index, file] of files.entries())
        await productService.uploadImage(created.id, file, {
          altText: created.name,
          primaryImage: payload.images.length === 0 && index === 0,
        });
      await router.push(`/products/${created.id}`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }
  return (
    <AdminLayout permission={PERMISSIONS.PRODUCT_CREATE}>
      <PageHeader
        title="Add Product"
        description="Create a product with flexible specifications and up to five images."
      >
        <Button href="/products" variant="outline">
          Back to Products
        </Button>
      </PageHeader>
      <section className={styles.panel}>
        {error && <div className={styles.danger}>{error}</div>}
        {optionsLoading ? <p role="status">Loading brands and categories…</p> : optionsError ? <div className={styles.danger} role="alert">{optionsError} <button className={styles.retryButton} type="button" onClick={() => { setOptionsLoading(true); setOptionsError(""); setOptionsRetry((count) => count + 1); }}>Retry</button></div> : (options.parentCategories ?? options.categories).length === 0 ? <div className={styles.danger} role="alert">No active categories are available. Contact an administrator before creating a product.</div> : (
        <ProductForm
          onSave={save}
          saving={saving}
          brands={options.brands}
          categories={options.parentCategories ?? options.categories}
        />
        )}
      </section>
    </AdminLayout>
  );
}
