import styles from "@/styles/Tables.module.css";
export default function SearchInput(props) {
  return (
    <input
      className={styles.search}
      type="search"
      aria-label="Search"
      {...props}
    />
  );
}
