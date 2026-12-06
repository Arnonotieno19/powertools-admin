import styles from "@/styles/Common.module.css";
export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <div className={styles.pagination}>
      <button
        className={styles.pageButton}
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        ‹
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((number) => (
        <button
          key={number}
          className={`${styles.pageButton} ${page === number ? styles.current : ""}`}
          onClick={() => onChange(number)}
        >
          {number}
        </button>
      ))}
      <button
        className={styles.pageButton}
        disabled={page === pages}
        onClick={() => onChange(page + 1)}
      >
        ›
      </button>
    </div>
  );
}
