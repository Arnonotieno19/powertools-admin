import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  Alert, Autocomplete, Box, Button as MuiButton, CircularProgress, Dialog,
  DialogContent, DialogTitle, Skeleton, TextField,
} from "@mui/material";
import Button from "@/components/common/Button";
import ProductForm from "@/components/products/ProductForm";
import CatalogActionButton from "@/components/catalog/CatalogActionButton";
import { productService } from "@/services/productService";
import styles from "@/styles/StockWizard.module.css";

const contentRows = (response) => response?.content || response?.items || [];

export default function ProductsStep({
  selected, onAdd, onRemove, purchaseOrder, supplierName, warehouseName,
  receiptType, warehouseId, onSearchProducts, error, onBack, onContinue,
}) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [productOptions, setProductOptions] = useState(null);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [duplicate, setDuplicate] = useState(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (purchaseOrder || !warehouseId || search.trim().length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setLookupError("");
      onSearchProducts(search.trim(), controller.signal)
        .then((rows) => { if (!controller.signal.aborted) setResults(Array.isArray(rows) ? rows : []); })
        .catch((e) => { if (!controller.signal.aborted) setLookupError(e.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, purchaseOrder, warehouseId, onSearchProducts]);

  const openNewProduct = () => {
    setFormError("");
    setDuplicate(null);
    setNewOpen(true);
    if (productOptions || optionsLoading) return;
    setOptionsLoading(true);
    productService.getProductOptions()
      .then(setProductOptions)
      .catch((e) => setFormError(e.message))
      .finally(() => setOptionsLoading(false));
  };

  const selectedKeys = useMemo(() => new Set(selected.map((p) => String(p.variantId))), [selected]);
  const available = results.filter((product) => !selectedKeys.has(String(product.variantId)));
  const clearSearch = () => { setSearch(""); setResults([]); setLookupError(""); };
  const closeNew = () => { if (!saving) { setNewOpen(false); setFormError(""); setDuplicate(null); } };

  const saveNewProduct = async (payload, files = []) => {
    setSaving(true);
    setFormError("");
    setDuplicate(null);
    try {
      const existing = await onSearchProducts(payload.sku.trim(), undefined);
      const match = existing.find((item) => item.sku?.toLowerCase() === payload.sku.trim().toLowerCase());
      if (match) { setDuplicate(match); setFormError("This SKU is already registered. Select the existing catalog product below."); return; }
      const created = await productService.createProduct({ ...payload, status: "DRAFT" });
      let imageUrl = created.image || created.images?.find((image) => image.primaryImage)?.url || created.images?.[0]?.url || "";
      try {
        for (const [index, file] of files.entries()) {
          const image = await productService.uploadImage(created.id, file, {
            altText: created.name,
            primaryImage: !imageUrl && index === 0,
          });
          if (!imageUrl) imageUrl = image.url;
        }
      } catch (imageError) {
        setStatus(`Product registered. Image upload did not finish: ${imageError.message}`);
      }
      onAdd({ ...created, imageUrl, currentStock: 0, productType: "NEW" });
      setNewOpen(false);
      setProductOptions(null);
      setFormError("");
      setStatus((current) => current || `${created.name} registered and added to this receipt. Stock will change only after receipt confirmation.`);
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const addExisting = (product) => {
    if (!product || selectedKeys.has(String(product.variantId))) return;
    onAdd({ ...product, productType: "EXISTING" });
    clearSearch();
    setStatus(`${product.name} added to this receipt. No stock has changed.`);
  };

  return <>
    <div className={styles.stepHeader}>
      <h2>Select Products</h2>
      <p>Search and select existing products, or register a new catalog product.</p>
      <div className={styles.productContext}>
        <span><b>Supplier</b> {supplierName || "—"}</span>
        <span><b>Warehouse</b> {warehouseName || "—"}</span>
        <span><b>Receipt type</b> {receiptType || (purchaseOrder ? `Purchase order ${purchaseOrder.number}` : "Manual receipt")}</span>
      </div>
    </div>
    {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
    {(lookupError || status) && <Alert severity={lookupError ? "error" : "success"} sx={{ mb: 1.5 }} onClose={() => { setLookupError(""); setStatus(""); }}>{lookupError || status}</Alert>}

    <div className={styles.productToolbar}>
      <Autocomplete
        className={styles.productAutocomplete}
        options={available}
        value={null}
        inputValue={search}
        loading={loading}
        disabled={Boolean(purchaseOrder)}
        filterOptions={(items) => items}
        getOptionLabel={(option) => option?.name || ""}
        isOptionEqualToValue={(a, b) => String(a.variantId) === String(b.variantId)}
        onInputChange={(_, value, reason) => { if (reason === "input" || reason === "clear") { setResults([]); setSearch(value); } }}
        onChange={(_, value) => { if (value) addExisting(value); }}
        noOptionsText={purchaseOrder ? "Purchase order products are listed below" : search.trim().length < 2 ? "Type at least 2 characters to search" : loading ? "Searching products…" : "No matching products"}
        loadingText={<Box sx={{ p: 1, width: "100%" }}><Skeleton height={42} /><Skeleton height={42} /></Box>}
        renderOption={(props, option) => <li {...props} key={option.variantId}>
          <div className={styles.lookupProduct}>
            {option.imageUrl ? <Image src={option.imageUrl} alt="" width={40} height={40} unoptimized /> : <span className={styles.lookupPlaceholder} aria-hidden="true">▣</span>}
            <span className={styles.lookupProductText}><b>{option.name}</b><small>{option.sku} · {option.brand || "Unbranded"} · ID {option.productId}</small></span>
            <span className={styles.lookupStock}>{option.currentStock} at warehouse</span>
          </div>
        </li>}
        renderInput={(params) => <TextField {...params} size="small" label="Find existing product" placeholder={purchaseOrder ? "Items are limited to the selected purchase order" : "Search product name, SKU, ID or brand"} slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Search existing products" }, input: { ...params.slotProps.input, endAdornment: <>{loading ? <CircularProgress size={17} /> : null}{params.slotProps.input.endAdornment}</> } }} />}
      />
      {!purchaseOrder && <CatalogActionButton action="create" label="New Product" permission="PRODUCT_CREATE" onClick={openNewProduct} />}
    </div>

    <div className={styles.selectedProductHeading}><strong>Selected products ({selected.length})</strong><span>Quantities are entered next.</span></div>
    <div className={styles.receiptProductTable}>
      <table><thead><tr><th>Product / SKU</th><th>Brand</th><th>Warehouse stock</th><th>Product type</th><th>Action</th></tr></thead>
        <tbody>
          {selected.map((product) => <tr key={product.variantId}>
            <td><div className={styles.receiptProductName}>{product.imageUrl ? <Image src={product.imageUrl} alt="" width={42} height={42} unoptimized /> : <span aria-hidden="true">▣</span>}<div><b>{product.name}</b><small>{product.sku}</small></div></div></td>
            <td data-label="Brand">{product.brand || "—"}</td>
            <td data-label="Warehouse stock">{product.currentStock ?? 0} units</td>
            <td data-label="Product type"><span className={product.productType === "NEW" ? styles.newProductTag : styles.existingProductTag}>{product.productType === "NEW" ? "New Product" : "Existing Product"}</span></td>
            <td data-label="Action"><CatalogActionButton action="delete" label="Remove" onClick={() => { onRemove(product.variantId); setStatus("Product removed from this receipt only."); }} /></td>
          </tr>)}
          {selected.length === 0 && <tr><td colSpan={5} className={styles.productEmpty}>{purchaseOrder ? "No outstanding purchase-order lines are available." : "No products selected. Search for an existing product or choose New Product."}</td></tr>}
        </tbody>
      </table>
    </div>
    <div className={styles.actions}><Button type="button" variant="outline" onClick={onBack}>Back</Button><Button type="button" onClick={onContinue} disabled={!selected.length}>Continue</Button></div>

    <Dialog open={newOpen} onClose={closeNew} fullWidth maxWidth="lg" scroll="paper" PaperProps={{ sx: { maxHeight: "92dvh", borderRadius: "4px" } }}>
      <DialogTitle>New Product</DialogTitle>
      <DialogContent dividers>
        <p className={styles.productModalNote}>This catalog record will be created with zero warehouse stock. Stock is added only when the receipt is confirmed. If the receipt is abandoned, the new catalog record remains.</p>
        {optionsLoading && <><Skeleton height={48} /><Skeleton height={48} /><Skeleton height={48} /></>}
        {!optionsLoading && productOptions && <ProductForm
          key={newOpen ? "new-product" : "closed"}
          brands={productOptions.brands || []}
          categories={productOptions.categories || []}
          saving={saving}
          submitLabel={saving ? "Creating…" : "Create and add to receipt"}
          onSave={saveNewProduct}
          onCancel={closeNew}
        />}
        {formError && <Alert severity="error" sx={{ mt: 1 }}>{formError}</Alert>}
        {duplicate && <Alert severity="warning" sx={{ mt: 1 }} action={<MuiButton color="inherit" size="small" onClick={() => { addExisting(duplicate); closeNew(); }}>Select existing product</MuiButton>}>SKU {duplicate.sku} already exists. Select that catalog product instead.</Alert>}
      </DialogContent>
    </Dialog>
  </>;
}
