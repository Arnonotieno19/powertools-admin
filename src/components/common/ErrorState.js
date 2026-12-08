import styles from "@/styles/Common.module.css";
export default function ErrorState({ message = "Something went wrong.", onRetry }) {
  return <div className={styles.errorState}>{message}{onRetry && <button type="button" onClick={onRetry}>Retry</button>}</div>;
}
