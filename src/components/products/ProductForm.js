import { useEffect, useMemo, useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import PermissionGuard from "@/components/auth/PermissionGuard";
import { PERMISSIONS, hasPermission } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import { productService } from "@/services/productService";
import styles from "@/styles/Forms.module.css";
import SEOFields from "@/components/catalog/SEOFields";

const blank = {
  name: "",
  sku: "",
  brand: "DCA",
  category: "",
  categoryId: "",
  subcategory: "",
  subcategoryId: "",
  shortDescription: "",
  fullDescription: "",
  retailPrice: "",
  wholesaleBasePrice: "",
  wholesaleEnabled: false,
  minimumWholesaleQuantity: 2,
  costPrice: "",
  vat: 16,
  warranty: "12 months",
  weight: "",
  status: "DRAFT",
  featured: false,
  specifications: [{ attribute: "", value: "" }],
  images: [],
  slug: "",
  seoTitle: "",
  seoDescription: "",
  imageAltText: "",
};

export default function ProductForm({
  product,
  onSave,
  saving,
  brands = [],
  categories = [],
  onCancel,
  submitLabel,
}) {
  const user = useAuthStore((state) => state.user);
  const canManageImages = hasPermission(user, PERMISSIONS.PRODUCT_IMAGE_MANAGE);
  const canEnable = hasPermission(user, PERMISSIONS.PRODUCT_ENABLE);
  const canDisable = hasPermission(user, PERMISSIONS.PRODUCT_DISABLE);
  const [form, setForm] = useState(() =>
    product
      ? {
          ...blank,
          ...product,
          wholesaleEnabled: Number(product.wholesaleBasePrice) > 0 || product.wholesaleEnabled === true,
          minimumWholesaleQuantity: product.minimumWholesaleQuantity || 2,
          categoryId: product.categoryId ? String(product.categoryId) : "",
          subcategoryId: product.subcategoryId ? String(product.subcategoryId) : "",
          images: Array.isArray(product.images) ? product.images : blank.images,
          specifications: product.specifications?.length
            ? product.specifications
            : blank.specifications,
        }
      : { ...blank, status: canEnable ? "ACTIVE" : "DRAFT" },
  );
  const [files, setFiles] = useState([]);
  const [imageError, setImageError] = useState("");
  const [subcategories, setSubcategories] = useState([]);
  const [loadedSubcategoryParentId, setLoadedSubcategoryParentId] = useState(null);
  const [subcategoriesError, setSubcategoriesError] = useState("");
  const [subcategoryRetry, setSubcategoryRetry] = useState(0);
  const parentOptions = useMemo(() => {
    const options = (categories || []).map((category) =>
      typeof category === "string"
      ? { value: category, label: category, name: category }
      : { value: String(category.id), label: category.active === false ? `${category.name} (Disabled)` : category.name, name: category.name, active: category.active },
    );
    if (product?.categoryId && !options.some((option) => option.value === String(product.categoryId))) {
      options.push({ value: String(product.categoryId), label: `${product.category} (Existing)`, name: product.category, active: false });
    }
    return options;
  }, [categories, product]);
  const selectedParent = parentOptions.find((option) =>
    option.value === String(form.categoryId) || (!form.categoryId && option.name === form.category),
  );
  const selectedCategoryId = selectedParent && selectedParent.value !== selectedParent.name
    ? selectedParent.value
    : form.categoryId;
  const subcategoriesLoading = Boolean(selectedCategoryId && String(loadedSubcategoryParentId) !== String(selectedCategoryId) && !subcategoriesError);
  const linkedImageCount = form.images.filter((image) =>
    image.url?.trim(),
  ).length;
  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!selectedCategoryId || !selectedParent || selectedParent.value === selectedParent.name) return undefined;
    let current = true;
    productService.getProductSubcategories(selectedCategoryId, Boolean(product))
      .then((result) => {
        if (!current) return;
        const items = Array.isArray(result) ? result : [];
        setSubcategories(items);
        setLoadedSubcategoryParentId(String(selectedCategoryId));
        setSubcategoriesError("");
        if (product && String(product.categoryId || "") === String(selectedCategoryId) && !product.subcategoryId && product.subcategory) {
          const existing = items.find((item) => item.name === product.subcategory);
          if (existing) setForm((state) => ({ ...state, subcategoryId: String(existing.id) }));
        }
      })
      .catch((error) => {
        if (current) {
          setLoadedSubcategoryParentId(String(selectedCategoryId));
          setSubcategoriesError(error.message || "Unable to load subcategories.");
          setSubcategories([]);
        }
      });
    return () => { current = false; };
  }, [selectedCategoryId, product, selectedParent, subcategoryRetry]);
  const updateSpec = (index, key, value) =>
    setForm((current) => ({
      ...current,
      specifications: current.specifications.map((spec, i) =>
        i === index ? { ...spec, [key]: value } : spec,
      ),
    }));
  const removeSpec = (index) =>
    setForm((current) => ({
      ...current,
      specifications: current.specifications.filter((_, i) => i !== index),
    }));
  const submit = (event) => {
    event.preventDefault();
    if (canManageImages && linkedImageCount + files.length > 5) {
      setImageError("A product can have at most 5 images.");
      return;
    }
    onSave(
      {
        ...form,
        category: selectedParent?.name || form.category,
        categoryId: selectedCategoryId ? Number(selectedCategoryId) : undefined,
        subcategory: subcategories.find((item) => String(item.id) === String(form.subcategoryId))?.name || "",
        subcategoryId: form.subcategoryId ? Number(form.subcategoryId) : undefined,
        retailPrice: Number(form.retailPrice),
        wholesaleBasePrice: form.wholesaleEnabled ? Number(form.wholesaleBasePrice) : null,
        wholesaleEnabled: Boolean(form.wholesaleEnabled),
        minimumWholesaleQuantity: form.wholesaleEnabled ? Number(form.minimumWholesaleQuantity) : undefined,
        costPrice: form.costPrice ? Number(form.costPrice) : undefined,
        vat: Number(form.vat),
        weight: form.weight ? Number(form.weight) : undefined,
        specifications: form.specifications.filter(
          (spec) => spec.attribute.trim() && spec.value.trim(),
        ),
        images: canManageImages
          ? form.images
              .filter((image) => image.url?.trim())
              .map((image, index) => ({
                url: image.url.trim(),
                altText: image.altText || form.name,
                sortOrder: index,
                primaryImage: index === 0,
              }))
          : undefined,
      },
      files,
    );
  };
  return (
    <form className={`${styles.form} ${styles.productForm}`} onSubmit={submit}>
      <section className={styles.formSection} aria-labelledby="basic-product-details">
        <div className={styles.productSectionHeading}>
          <h2 id="basic-product-details">Basic Product Details</h2>
          <p>Set the product identity, brand, category and catalogue status.</p>
        </div>
        <div className={`${styles.grid} ${styles.productGrid}`}>
        <Input
          id="name"
          label="Product Name"
          required
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
        <Input
          id="sku"
          label="SKU"
          required
          value={form.sku}
          onChange={(e) => update("sku", e.target.value)}
        />
        <Select
          id="brand"
          label="Brand"
          options={brands}
          value={form.brand}
          onChange={(e) => update("brand", e.target.value)}
        />
        <Select
          id="category"
          label="Category"
          options={[{ value: "", label: "Select a category" }, ...parentOptions.map(({ value, label, active }) => ({ value, label, disabled: active === false && value !== String(product?.categoryId || "") }))]}
          required
          value={form.categoryId || selectedParent?.value || ""}
          onChange={(e) => {
            const option = parentOptions.find((item) => item.value === e.target.value);
            setForm((current) => ({ ...current, categoryId: option?.value !== option?.name ? option?.value || "" : "", category: option?.name || e.target.value, subcategory: "", subcategoryId: "" }));
            setSubcategories([]);
            setLoadedSubcategoryParentId(null);
            setSubcategoriesError("");
          }}
        />
        <div className={styles.field}>
          <label htmlFor="subcategory">Subcategory <span>(optional)</span></label>
          <select
            id="subcategory"
            value={form.subcategoryId}
            disabled={!selectedCategoryId || subcategoriesLoading || Boolean(subcategoriesError) || !subcategories.length}
            onChange={(event) => {
              const selected = subcategories.find((item) => String(item.id) === event.target.value);
              setForm((current) => ({ ...current, subcategoryId: event.target.value, subcategory: selected?.name || "" }));
            }}
          >
            <option value="">{!selectedCategoryId ? "Select a category first" : subcategoriesLoading ? "Loading subcategories…" : subcategoriesError ? "Unable to load subcategories" : !subcategories.length ? "No subcategories available" : "No subcategory"}</option>
            {subcategories.map((item) => <option key={item.id} value={item.id} disabled={item.active === false && String(item.id) !== String(product?.subcategoryId || "") && item.name !== product?.subcategory}>{item.name}{item.active === false ? " (Disabled)" : ""}</option>)}
          </select>
          <small className={styles.fieldHelp}>{selectedCategoryId ? "Choose a subcategory within the selected category, or leave this blank." : "Select a category before choosing a subcategory."}</small>
          {subcategoriesError && <div className={styles.danger} role="alert">{subcategoriesError} <button className={styles.retryButton} type="button" onClick={() => { setLoadedSubcategoryParentId(null); setSubcategoriesError(""); setSubcategoryRetry((count) => count + 1); }}>Retry</button></div>}
        </div>
        <Select
          id="status"
          label="Status"
          options={[
            ...(form.status === "ACTIVE" || canEnable ? ["ACTIVE"] : []),
            ...(form.status === "DRAFT" || canDisable ? ["DRAFT"] : []),
            ...(form.status === "DISCONTINUED" || canDisable
              ? ["DISCONTINUED"]
              : []),
          ]}
          value={form.status}
          onChange={(e) => update("status", e.target.value)}
        />
        <label className={`${styles.checkbox} ${styles.checkboxField}`}>
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(e) => update("featured", e.target.checked)}
          />
          <span>Featured product</span>
        </label>
        </div>
      </section>

      <section className={styles.formSection} aria-labelledby="product-descriptions">
        <div className={styles.productSectionHeading}>
          <h2 id="product-descriptions">Product Descriptions</h2>
          <p>Add concise customer-facing copy and the full product description.</p>
        </div>
        <div className={`${styles.grid} ${styles.productGrid}`}>
        <div className={`${styles.field} ${styles.descriptionField}`}>
          <label htmlFor="shortDescription">Short Description</label>
          <textarea
            id="shortDescription"
            required
            rows={3}
            value={form.shortDescription}
            onChange={(e) => update("shortDescription", e.target.value)}
          />
        </div>
        <div className={`${styles.field} ${styles.descriptionField}`}>
          <label htmlFor="fullDescription">Full Description</label>
          <textarea
            id="fullDescription"
            required
            rows={6}
            value={form.fullDescription}
            onChange={(e) => update("fullDescription", e.target.value)}
          />
        </div>
        </div>
      </section>

      <section className={styles.formSection} aria-labelledby="pricing-and-availability">
        <div className={styles.productSectionHeading}>
          <h2 id="pricing-and-availability">Pricing &amp; Product Configuration</h2>
          <p>Configure retail and wholesale pricing, tax and product details.</p>
        </div>
        <div className={`${styles.grid} ${styles.productGrid}`}>
        <Input
          id="retailPrice"
          label="Retail Price (KES)"
          type="number"
          min="0"
          required
          value={form.retailPrice}
          onChange={(e) => update("retailPrice", e.target.value)}
        />
        <label className={`${styles.checkbox} ${styles.checkboxField}`}>
          <input type="checkbox" checked={Boolean(form.wholesaleEnabled)} onChange={(e) => update("wholesaleEnabled", e.target.checked)} />
          <span>Enable wholesale purchasing</span>
        </label>
        {form.wholesaleEnabled ? <>
          <Input
            id="wholesaleBasePrice"
            label="Wholesale Unit Price (KES)"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.wholesaleBasePrice}
            onChange={(e) => update("wholesaleBasePrice", e.target.value)}
          />
          <div>
            <Input
              id="minimumWholesaleQuantity"
              label="Minimum Wholesale Order Quantity"
              type="number"
              min="1"
              step="1"
              required
              value={form.minimumWholesaleQuantity}
              onChange={(e) => update("minimumWholesaleQuantity", e.target.value.replace(/[^0-9]/g, ""))}
            />
            <small>The minimum number of units a customer must purchase to qualify for wholesale pricing.</small>
          </div>
        </> : null}
        <PermissionGuard permission={PERMISSIONS.REPORT_FINANCIAL}>
          <Input
            id="costPrice"
            label="Cost Price (KES)"
            type="number"
            min="0"
            value={form.costPrice}
            onChange={(e) => update("costPrice", e.target.value)}
          />
        </PermissionGuard>
        <Input
          id="vat"
          label="VAT (%)"
          type="number"
          min="0"
          value={form.vat}
          onChange={(e) => update("vat", e.target.value)}
        />
        <Input
          id="warranty"
          label="Warranty"
          value={form.warranty}
          onChange={(e) => update("warranty", e.target.value)}
        />
        <Input
          id="weight"
          label="Weight (kg)"
          type="number"
          min="0"
          step="0.1"
          value={form.weight}
          onChange={(e) => update("weight", e.target.value)}
        />
        </div>
      </section>
      {canManageImages && (
        <section className={`${styles.subsection} ${styles.formSection}`} aria-labelledby="product-images-heading">
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="product-images-heading" className={styles.productSectionTitle}>Product Images</h2>
              <p>
                Add image URLs or upload files. The first image is primary;
                maximum 5. {linkedImageCount + files.length}/5 added.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={linkedImageCount + files.length >= 5}
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  images: [...current.images, { url: "", altText: "" }],
                }))
              }
            >
              + Add Image URL
            </Button>
          </div>
          {imageError && <div className={styles.danger}>{imageError}</div>}
          <div className={styles.specList}>
            {form.images.map((image, index) => (
              <div className={styles.specRow} key={image.id || index}>
                <input
                  type="url"
                  aria-label={`Image ${index + 1} URL`}
                  placeholder="https://…"
                  value={image.url || ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      images: current.images.map((item, i) =>
                        i === index ? { ...item, url: e.target.value } : item,
                      ),
                    }))
                  }
                />
                <input
                  aria-label={`Image ${index + 1} alternative text`}
                  placeholder="Alternative text"
                  value={image.altText || ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      images: current.images.map((item, i) =>
                        i === index
                          ? { ...item, altText: e.target.value }
                          : item,
                      ),
                    }))
                  }
                />
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      images: current.images.filter((_, i) => i !== index),
                    }))
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <label className={styles.field}>
            Upload images
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              onChange={(e) => {
                const selected = Array.from(e.target.files || []);
                if (linkedImageCount + selected.length > 5) {
                  setImageError("A product can have at most 5 images.");
                  return;
                }
                setImageError("");
                setFiles(selected);
              }}
            />
            <small>
              {files.length
                ? `${files.length} file(s) selected`
                : "JPEG, PNG, WebP or GIF"}
            </small>
          </label>
        </section>
      )}
      <section className={`${styles.subsection} ${styles.formSection}`} aria-labelledby="product-specifications-heading">
        <div className={styles.sectionHeading}>
          <div>
            <h2 id="product-specifications-heading" className={styles.productSectionTitle}>Specifications</h2>
            <p>
              Add attributes appropriate to this product—voltage, RPM, torque,
              capacity, battery type, or any other specification.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setForm((current) => ({
                ...current,
                specifications: [
                  ...current.specifications,
                  { attribute: "", value: "" },
                ],
              }))
            }
          >
            + Add Specification
          </Button>
        </div>
        <div className={styles.specList}>
          {form.specifications.map((spec, index) => (
            <div className={styles.specRow} key={index}>
              <input
                aria-label={`Specification ${index + 1} attribute`}
                placeholder="Attribute, e.g. Voltage"
                value={spec.attribute}
                onChange={(e) => updateSpec(index, "attribute", e.target.value)}
              />
              <input
                aria-label={`Specification ${index + 1} value`}
                placeholder="Value, e.g. 18V"
                value={spec.value}
                onChange={(e) => updateSpec(index, "value", e.target.value)}
              />
              <button
                type="button"
                aria-label="Remove specification"
                onClick={() => removeSpec(index)}
                disabled={form.specifications.length === 1}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </section>
      <section className={`${styles.subsection} ${styles.formSection}`}>
        <SEOFields kind="product" name={form.name} brand={brands.find((item) => item.value === form.brand)?.label || form.brand} description={form.shortDescription} imageUrl={form.images.find((item) => item.url)?.url || ""} values={form} onChange={update} />
      </section>
      <div className={styles.formActions}>
        <CatalogActionButton
          action={product ? "save" : "create"}
          disabled={saving}
          label={submitLabel || (
            saving ? "Saving…" : product ? "Save Changes" : "Create Product"
          )}
          type="submit"
        />
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : (
          <Button href="/products" variant="outline">
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
