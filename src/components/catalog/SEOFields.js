import styles from "@/styles/SEOFields.module.css";

const site = "https://www.wajuzipowertools.co.ke";
const slugify = (value = "") => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function SEOFields({ kind, name, brand = "", description = "", imageUrl = "", values, onChange }) {
  const slug = values.slug || slugify(name) || "new-item";
  const path = kind === "product" ? `/products/${slug}` : `/${kind === "category" ? "categories" : "brands"}/${slug}`;
  const generatedTitle = kind === "product" ? `${brand ? `${brand} ` : ""}${name || "Product"} – Price in Kenya | Wajuzi Power Tools` : `${name || (kind === "category" ? "Category" : "Brand")} ${kind === "category" ? "in Kenya" : "Power Tools in Kenya"} | Wajuzi Power Tools`;
  const generatedDescription = description || (kind === "product" ? `Shop ${brand} ${name} at Wajuzi Power Tools. Explore specifications, current pricing and delivery options in Kenya.` : `Explore ${name} at Wajuzi Power Tools. Browse available products and current information in Kenya.`);
  const title = values.seoTitle
    ? values.seoTitle.toLowerCase().includes("wajuzi power tools") ? values.seoTitle : `${values.seoTitle} | Wajuzi Power Tools`
    : generatedTitle;
  const metaDescription = values.seoDescription || generatedDescription;
  return (
    <details className={styles.section}>
      <summary><strong>Search Engine Optimization (SEO)</strong> <span>Optional</span></summary>
      <p className={styles.help}>Search previews are illustrative. Leave overrides blank to generate metadata automatically from this record.</p>
      <button className={styles.restore} type="button" onClick={() => { onChange("seoTitle", ""); onChange("seoDescription", ""); onChange("imageAltText", ""); onChange("slug", ""); }}>Restore automatic defaults</button>
      <div className={styles.grid}>
        <label>URL slug<input maxLength={120} value={values.slug || ""} onChange={(event) => onChange("slug", event.target.value)} placeholder={slug} /></label>
        <label>SEO title<input maxLength={200} value={values.seoTitle || ""} onChange={(event) => onChange("seoTitle", event.target.value)} placeholder={generatedTitle} /><small>{(values.seoTitle || "").length}/200 · Editorial target 50–60</small></label>
        <label className={styles.wide}>Meta description<textarea maxLength={320} rows={3} value={values.seoDescription || ""} onChange={(event) => onChange("seoDescription", event.target.value)} placeholder={generatedDescription} /><small>{(values.seoDescription || "").length}/320 · Editorial target 150–160</small></label>
        <label className={styles.wide}>Primary image alt text<input maxLength={300} value={values.imageAltText || ""} onChange={(event) => onChange("imageAltText", event.target.value)} placeholder={`${name || "Item"}${brand ? ` by ${brand}` : ""}`} /></label>
      </div>
      <div className={styles.preview}>
        <span className={styles.previewLabel}>Illustrative search result</span>
        <div className={styles.url}><img src={`${site}/favicon-32x32.png`} width="18" height="18" alt="" /> {site.replace("https://", "")}{path}</div>
        <strong>{title}</strong>
        <p>{metaDescription}</p>
        {imageUrl ? <small>Preview image: {imageUrl}</small> : null}
      </div>
    </details>
  );
}
