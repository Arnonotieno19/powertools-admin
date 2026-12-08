import { useEffect, useState } from "react";
import Image from "next/image";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import CatalogPagination from "@/components/common/CatalogPagination";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import usePageSizePreference from "@/hooks/usePageSizePreference";
import { API_BASE_URL } from "@/services/apiClient";
import { productService } from "@/services/productService";
import { PERMISSIONS } from "@/config/permissions";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Tables.module.css";

export default function Products() {
  const [filters, setFilters] = useState({
    search: "",
    brand: "",
    category: "",
    status: "",
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = usePageSizePreference(
    "productRowsPerPage",
    30,
  );
  const [result, setResult] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [options, setOptions] = useState({ brands: [], categories: [] });
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [statusProductId, setStatusProductId] = useState(null);

  const products = result?.content || [];
  const requestKey = JSON.stringify({ filters, page, pageSize });
  const loading = loadedKey !== requestKey;
  const visibleError = errorKey === requestKey ? error : "";

  useEffect(() => {
    let active = true;
    productService
      .getProducts({ ...filters, page, size: pageSize })
      .then((data) => {
        if (active) {
          setResult(data);
          setError("");
          setErrorKey(requestKey);
          setLoadedKey(requestKey);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setErrorKey(requestKey);
          setLoadedKey(requestKey);
        }
      });
    return () => {
      active = false;
    };
  }, [filters, page, pageSize, requestKey]);
  useEffect(() => {
    let active = true;
    productService.getProductOptions().then((data) => {
      if (active) setOptions(data);
    });
    return () => {
      active = false;
    };
  }, []);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(0);
  };

  const openDeleteDialog = (product) => {
    setActionError("");
    setSelectedProduct(product);
  };

  const resolveImage = (value) => {
    if (!value) return null;
    if (/^(https?:)?\/\//i.test(value) || value.startsWith("data:"))
      return value;
    return `${API_BASE_URL.replace(/\/api\/v1\/?$/, "")}/${value.replace(/^\//, "")}`;
  };

  async function confirmDelete() {
    if (!selectedProduct || deleting) return;
    setDeleting(true);
    setActionError("");
    setFeedback("");
    try {
      await productService.deleteProduct(selectedProduct.id);
      setSelectedProduct(null);
      setFeedback(
        `${selectedProduct.name} was archived. Historical records and stock were preserved.`,
      );
      try {
        const currentCount = result?.content?.length || 0;
        if (currentCount === 1 && page > 0) {
          setPage((currentPage) => currentPage - 1);
        } else {
          const refreshed = await productService.getProducts({
            ...filters,
            page,
            size: pageSize,
          });
          setResult(refreshed);
        }
      } catch (refreshError) {
        setFeedback(
          `Product archived, but the list could not refresh: ${refreshError.message}`,
        );
      }
    } catch (deleteError) {
      setActionError(
        deleteError.message || "The product could not be archived.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function toggleProductStatus(product) {
    if (statusProductId) return;
    setStatusProductId(product.id);
    setActionError("");
    try {
      const status = product.status === "ACTIVE" ? "DRAFT" : "ACTIVE";
      await productService.setProductStatus(product.id, status);
      const refreshed = await productService.getProducts({
        ...filters,
        page,
        size: pageSize,
      });
      setResult(refreshed);
      setFeedback(`${product.name} is now ${status.toLowerCase()}.`);
    } catch (statusError) {
      setActionError(statusError.message || "Unable to update product status.");
    } finally {
      setStatusProductId(null);
    }
  }

  return (
    <AdminLayout permission={PERMISSIONS.PRODUCT_VIEW}>
      <PageHeader
        title="Products"
        description="Manage catalogue products, variants, pricing and product status."
      >
        <PermissionGuard permission={PERMISSIONS.PRODUCT_CREATE}>
          <CatalogActionButton
            action="create"
            href="/products/new"
            label="Add Product"
          />
        </PermissionGuard>
      </PageHeader>
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            placeholder="Search product, SKU or brand..."
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
          />
          <select
            className={styles.select}
            value={filters.category}
            onChange={(e) => update("category", e.target.value)}
          >
            <option value="">All categories</option>
            {options.categories.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            className={styles.select}
            value={filters.brand}
            onChange={(e) => update("brand", e.target.value)}
          >
            <option value="">All brands</option>
            {options.brands.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            className={styles.select}
            value={filters.status}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="">All statuses</option>
            <option>ACTIVE</option>
            <option>DRAFT</option>
            <option>DISCONTINUED</option>
            <option>OUT_OF_STOCK</option>
          </select>
        </div>
        {feedback && <div className={styles.feedback}>{feedback}</div>}
        {actionError && !selectedProduct && (
          <div className={styles.deleteError} role="alert">
            {actionError}
          </div>
        )}
        {visibleError ? (
          <ErrorState message={visibleError} />
        ) : loading && !result ? (
          <Loader label="Loading products…" />
        ) : !loading && products.length === 0 ? (
          <EmptyState title="No products found" />
        ) : (
          <>
            {loading && (
              <div className={styles.refreshing}>Refreshing products…</div>
            )}
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Brand</th>
                    <th>Category</th>
                    <th>Stock</th>
                    <th>Retail Price</th>
                    <th>Wholesale Price</th>
                    <th>Wholesale MOQ</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <ProductImage
                          key={product.image || product.id}
                          src={resolveImage(product.image)}
                          alt={product.name}
                        />
                      </td>
                      <td>
                        <strong>{product.sku}</strong>
                      </td>
                      <td>
                        {product.name}
                        <div className={styles.muted}>
                          {product.subcategory}
                        </div>
                      </td>
                      <td>{product.brand}</td>
                      <td>{product.category}</td>
                      <td>{product.stock}</td>
                      <td>{formatCurrency(product.retailPrice)}</td>
                      <td>{formatCurrency(product.wholesaleBasePrice)}</td>
                      <td>{product.wholesaleEnabled ? `${product.minimumWholesaleQuantity || "—"} units` : "Not enabled"}</td>
                      <td>
                        <StatusBadge status={product.status} />
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <CatalogActionButton
                            action="view"
                            href={`/products/${product.id}`}
                            label="View"
                          />
                          <PermissionGuard
                            permission={PERMISSIONS.PRODUCT_UPDATE}
                          >
                            <CatalogActionButton
                              action="edit"
                              href={`/products/${product.id}?edit=1`}
                              label="Edit"
                            />
                          </PermissionGuard>
                          {product.status === "ACTIVE" ? (
                            <PermissionGuard
                              permission={PERMISSIONS.PRODUCT_DISABLE}
                            >
                              <CatalogActionButton
                                action="disable"
                                disabled={statusProductId === product.id}
                                onClick={() => toggleProductStatus(product)}
                                label="Disable"
                              />
                            </PermissionGuard>
                          ) : (
                            <PermissionGuard
                              permission={PERMISSIONS.PRODUCT_ENABLE}
                            >
                              <CatalogActionButton
                                action="enable"
                                disabled={statusProductId === product.id}
                                onClick={() => toggleProductStatus(product)}
                                label="Enable"
                              />
                            </PermissionGuard>
                          )}
                          <PermissionGuard
                            permission={PERMISSIONS.PRODUCT_DELETE}
                          >
                            <CatalogActionButton
                              action="delete"
                              label="Delete"
                              onClick={() => openDeleteDialog(product)}
                            />
                          </PermissionGuard>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={styles.mobileProducts}>
              {products.map((product) => (
                <article className={styles.mobileProductCard} key={product.id}>
                  <div className={styles.mobileProductTop}>
                    <ProductImage
                      key={product.image || product.id}
                      src={resolveImage(product.image)}
                      alt={product.name}
                      compact
                    />
                    <div className={styles.mobileProductTitle}>
                      <strong>{product.name}</strong>
                      <span>SKU: {product.sku || "—"}</span>
                    </div>
                    <StatusBadge status={product.status} />
                  </div>
                  <dl className={styles.mobileProductDetails}>
                    <div>
                      <dt>Brand</dt>
                      <dd>{product.brand || "—"}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{product.category || "—"}</dd>
                    </div>
                    <div>
                      <dt>Retail price</dt>
                      <dd>{formatCurrency(product.retailPrice)}</dd>
                    </div>
                    <div>
                      <dt>Wholesale price</dt>
                      <dd>{formatCurrency(product.wholesaleBasePrice)}</dd>
                    </div>
                    <div>
                      <dt>Wholesale minimum</dt>
                      <dd>{product.wholesaleEnabled ? `${product.minimumWholesaleQuantity || "—"} units` : "Not enabled"}</dd>
                    </div>
                    <div>
                      <dt>Stock</dt>
                      <dd>{product.stock ?? 0}</dd>
                    </div>
                  </dl>
                  <div className={styles.mobileProductActions}>
                    <CatalogActionButton
                      action="view"
                      href={`/products/${product.id}`}
                      label="View"
                    />
                    <PermissionGuard permission={PERMISSIONS.PRODUCT_UPDATE}>
                      <CatalogActionButton
                        action="edit"
                        href={`/products/${product.id}?edit=1`}
                        label="Edit"
                      />
                    </PermissionGuard>
                    {product.status === "ACTIVE" ? (
                      <PermissionGuard permission={PERMISSIONS.PRODUCT_DISABLE}>
                        <CatalogActionButton
                          action="disable"
                          disabled={statusProductId === product.id}
                          onClick={() => toggleProductStatus(product)}
                          label="Disable"
                        />
                      </PermissionGuard>
                    ) : (
                      <PermissionGuard permission={PERMISSIONS.PRODUCT_ENABLE}>
                        <CatalogActionButton
                          action="enable"
                          disabled={statusProductId === product.id}
                          onClick={() => toggleProductStatus(product)}
                          label="Enable"
                        />
                      </PermissionGuard>
                    )}
                    <PermissionGuard permission={PERMISSIONS.PRODUCT_DELETE}>
                      <CatalogActionButton
                        action="delete"
                        label="Delete"
                        onClick={() => openDeleteDialog(product)}
                      />
                    </PermissionGuard>
                  </div>
                </article>
              ))}
            </div>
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
          </>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(selectedProduct)}
        title="Delete Product?"
        message="This product will be archived and marked discontinued. Existing stock and historical sales records will be preserved."
        confirmLabel="Proceed, Archive"
        busy={deleting}
        onCancel={() => !deleting && setSelectedProduct(null)}
        onConfirm={confirmDelete}
      >
        {selectedProduct && (
          <>
            <p className={styles.deleteProductName}>{selectedProduct.name}</p>
            <div className={styles.deleteWarning}>
              <WarningIcon />
              <p>
                Archiving hides this product from the active storefront. Stock
                and historical records remain intact.
              </p>
            </div>
            {actionError && (
              <p className={styles.deleteError} role="alert">
                {actionError}
              </p>
            )}
          </>
        )}
      </ConfirmDialog>
    </AdminLayout>
  );
}

function ProductImage({ src, alt, compact = false }) {
  const [failed, setFailed] = useState(false);
  const imageClass = `${styles.productImage} ${compact ? styles.compactImage : ""}`;
  return (
    <span className={imageClass}>
      {src && !failed ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={compact ? "56px" : "58px"}
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className={styles.imageFallback}
          aria-label="No product image available"
        >
          Image unavailable
        </span>
      )}
    </span>
  );
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 2.5 18 17H2L10 2.5Z" />
      <path d="M10 7v4m0 2.5v.1" />
    </svg>
  );
}
