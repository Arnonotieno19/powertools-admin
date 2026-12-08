export default function PageSizeControl({ value, onChange }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 12 }}>
      Rows per page
      <select aria-label="Rows per page" value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {[30, 50, 75].map((size) => <option key={size} value={size}>{size}</option>)}
      </select>
    </label>
  );
}
