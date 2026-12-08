import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { authService } from "@/services/authService";
import styles from "@/styles/Auth.module.css";

export default function VerifyStaffInvitation() {
  const router = useRouter();
  const [details, setDetails] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [continuing, setContinuing] = useState(false);

  useEffect(() => {
    if (!router.isReady) return;
    const token = typeof router.query.token === "string" ? router.query.token : "";
    if (!token) {
      return;
    }
    let active = true;
    authService.verifyStaffInvitation(token)
      .then((result) => { if (active) setDetails(result); })
      .catch((err) => { if (active) setError(err.message || "This invitation is invalid or expired."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router.isReady, router.query.token]);

  async function continueToPassword() {
    if (typeof router.query.token !== "string") return;
    setContinuing(true);
    await router.push(`/invite/set-password?token=${encodeURIComponent(router.query.token)}`);
  }
  const missingToken = router.isReady && typeof router.query.token !== "string";

  return (
    <main className={styles.page}>
      <div className={styles.wrap}>
        <Link href="/login" className={styles.brand}>Wajuzi <span>PowerTools</span></Link>
        <section className={styles.card}>
          <h1>Verify your invitation</h1>
          <p className={styles.subtitle}>Confirm this staff invitation before creating your password.</p>
          {loading && !missingToken && <p role="status">Verifying invitation…</p>}
          {(error || missingToken) && <div className={styles.error} role="alert">{error || "This invitation link is missing its verification code."}</div>}
          {details && !loading && (
            <>
              <div className={styles.success} role="status">Invitation verified.</div>
              <p><strong>{details.firstName} {details.lastName}</strong></p>
              <p>{details.email}</p>
              <p>Staff role: {details.role.replaceAll("_", " ")}</p>
              <p className={styles.subtitle}>This invitation expires {new Date(details.expiresAt).toLocaleString("en-KE")}.</p>
              <button className={styles.button} type="button" disabled={continuing} onClick={continueToPassword}>
                {continuing ? "Continuing…" : "Continue to set password"}
              </button>
            </>
          )}
          {(error || missingToken) && <Link className={styles.link} href="/login">Return to staff sign in</Link>}
        </section>
      </div>
    </main>
  );
}
