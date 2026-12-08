import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import styles from "@/styles/Forms.module.css";

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "dcawajuzi+support@gmail.com";

export default function HelpSupport() {
  return (
    <AdminLayout>
      <PageHeader title="Help & Support" description="Contact Wajuzi PowerTools support for assistance with staff access or application issues." />
      <section className={styles.panel}>
        <h2>Contact Support</h2>
        <p>For account access, platform issues, or operational assistance, email the support team. Do not include passwords, verification codes, or access tokens.</p>
        <p><a href={`mailto:${supportEmail}`}>{supportEmail}</a></p>
      </section>
    </AdminLayout>
  );
}
