import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { authService } from "@/services/authService";
import styles from "@/styles/Auth.module.css";

export default function SetStaffPassword() {
  const router = useRouter();
  const [details, setDetails] = useState(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!router.isReady) return;
    const token = typeof router.query.token === "string" ? router.query.token : "";
    if (!token) return;
    let active = true;
    authService.verifyStaffInvitation(token)
      .then((result) => { if (active) { setDetails(result); setVerified(true); } })
      .catch((err) => { if (active) setError(err.message || "Verify the invitation before setting a password."); });
    return () => { active = false; };
  }, [router.isReady, router.query.token]);

  async function submit(event) {
    event.preventDefault();
    if (!verified || typeof router.query.token !== "string") return;
    if (password.length < 12 || password.length > 128) {
      setError("Choose a password between 12 and 128 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await authService.completeStaffInvitation(router.query.token, password);
      await router.replace("/login?invited=1");
    } catch (err) {
      setError(err.message || "The invitation could not be completed. Verify it is still valid.");
      setBusy(false);
    }
  }
  const missingToken = router.isReady && typeof router.query.token !== "string";

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <Link href="/login" className={styles.brand}>Wajuzi <span>PowerTools</span></Link>
        <section className={styles.card}>
          <h1>Create your password</h1>
          <p className={styles.subtitle}>Your invitation must be verified before password setup.</p>
          {!verified && !error && !missingToken && <p role="status">Verifying invitation…</p>}
          {verified && <p className={styles.success} role="status">Verified for {details.email} ({details.role.replaceAll("_", " ")}).</p>}
          {(error || missingToken) && <div className={styles.error} role="alert">{error || "This invitation link is missing its verification code."}</div>}
          {verified && (
            <form onSubmit={submit}>
              <div className={styles.field}>
                <label htmlFor="password">New password</label>
                <input id="password" name="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
              </div>
              <div className={styles.field}>
                <label htmlFor="confirm">Confirm password</label>
                <input id="confirm" name="confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirm} onChange={(event) => setConfirm(event.target.value)} />
              </div>
              <button className={styles.button} disabled={busy}>{busy ? "Creating account…" : "Set password and activate account"}</button>
            </form>
          )}
          {(error || missingToken) && <Link className={styles.link} href="/login">Return to staff sign in</Link>}
        </section>
      </div>
    </main>
  );
}
