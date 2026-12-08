import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import styles from "@/styles/Auth.module.css";

export default function Login() {
  const router = useRouter();
  const { setAuth, isAuthenticated, hasHydrated, user } = useAuthStore();
  const defaultLanding = user?.role === "WHOLESALE_ORDER_STAFF" ? "/wholesale/orders" : "/";
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (hasHydrated && isAuthenticated)
      router.replace(
        typeof router.query.redirect === "string" ? router.query.redirect : defaultLanding,
      );
  }, [hasHydrated, isAuthenticated, router, defaultLanding]);
  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError("Enter your email or phone and password.");
      return;
    }
    setLoading(true);
    try {
      const response = await authService.login(identifier, password);
      setAuth(response);
      await router.push(
        typeof router.query.redirect === "string" ? router.query.redirect : (response.user?.role === "WHOLESALE_ORDER_STAFF" ? "/wholesale/orders" : "/"),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <Link
          href="/login"
          className={styles.brand}
          aria-label="Wajuzi admin login"
        >
          <Image
            src="/wajuzi-logo1-removebg-preview.png"
            alt="Wajuzi Power Tools"
            width={180}
            height={60}
            priority
          />
        </Link>
        <section className={styles.card}>
          <h1>Sign in</h1>
          <p className={styles.subtitle}>Sign in to access Wajuzi Power Tools Admin.</p>
          {router.query.invited === "1" && (
            <div className={styles.success} role="status">
              Your invitation is complete. Sign in with your new password.
            </div>
          )}
          {(error || router.query.reason === "session-expired") && (
            <div className={styles.error} role="alert">
              {error || "Your session has expired. Sign in again to continue."}
            </div>
          )}
          <form onSubmit={submit}>
            <div className={styles.field}>
              <label htmlFor="identifier">Email or phone</label>
              <input
                id="identifier"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="password">Password</label>
              <div className={styles.inputWrap}>
                <input
                  className={styles.passwordInput}
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  className={styles.visibility}
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? "◉" : "◎"}
                </button>
              </div>
            </div>
            <button className={styles.button} disabled={loading}>
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </form>
          <Link className={styles.link} href="/forgot-password">
            Forgot password?
          </Link>
        </section>
      </div>
    </main>
  );
}
