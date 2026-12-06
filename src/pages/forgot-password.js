import { useState } from "react";
import Link from "next/link";
import { authService } from "@/services/authService";
import styles from "@/styles/Auth.module.css";
export default function ForgotPassword() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    const result = await authService.forgotPassword(identifier);
    setMessage(result.message);
    setLoading(false);
  }
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <Link href="/login" className={styles.brand}>
          <span className={styles.brandIcon}>T</span>Tool<span>Mart</span>
        </Link>
        <section className={styles.card}>
          <h1>Reset access</h1>
          <p className={styles.subtitle}>
            Enter your staff email or phone. If the account exists, reset
            instructions will be sent.
          </p>
          {message && <div className={styles.success}>{message}</div>}
          <form onSubmit={submit}>
            <div className={styles.field}>
              <label htmlFor="identifier">Email or phone</label>
              <input
                id="identifier"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            <button className={styles.button} disabled={loading}>
              {loading ? "Sending…" : "Send Reset Instructions"}
            </button>
          </form>
          <Link className={styles.link} href="/login">
            Back to sign in
          </Link>
        </section>
      </div>
    </main>
  );
}
