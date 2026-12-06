import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { authService } from "@/services/authService";
import styles from "@/styles/Auth.module.css";
export default function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (password.length < 8 || password !== confirm) {
      setError("Use at least 8 characters and ensure the passwords match.");
      return;
    }
    await authService.resetPassword(router.query.token, password);
    setDone(true);
  }
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <Link href="/login" className={styles.brand}>
          <span className={styles.brandIcon}>T</span>Tool<span>Mart</span>
        </Link>
        <section className={styles.card}>
          <h1>Choose a new password</h1>
          <p className={styles.subtitle}>
            Create a secure password for your staff account.
          </p>
          {error && <div className={styles.error}>{error}</div>}
          {done ? (
            <>
              <div className={styles.success}>
                Password updated. You can now sign in.
              </div>
              <Link className={styles.link} href="/login">
                Continue to sign in
              </Link>
            </>
          ) : (
            <form onSubmit={submit}>
              <div className={styles.field}>
                <label htmlFor="password">New password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="confirm">Confirm password</label>
                <input
                  id="confirm"
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
              <button className={styles.button}>Reset Password</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
