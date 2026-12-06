import { useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import styles from "@/styles/Forms.module.css";
const blank = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  kraPin: "",
  address: "",
  location: "Nairobi",
  paymentTerms: "30 days",
  leadTime: "5 days",
  status: "ACTIVE",
  notes: "",
};
export default function SupplierForm({ supplier, onSave, saving }) {
  const [form, setForm] = useState(() =>
    supplier ? { ...blank, ...supplier } : blank,
  );
  const update = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(form);
      }}
    >
      <div className={styles.grid}>
        <Input
          id="supplierName"
          label="Supplier Name"
          required
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
        <Input
          id="contactPerson"
          label="Contact Person"
          required
          value={form.contactPerson}
          onChange={(e) => update("contactPerson", e.target.value)}
        />
        <Input
          id="supplierPhone"
          label="Phone"
          required
          value={form.phone}
          onChange={(e) => update("phone", e.target.value)}
        />
        <Input
          id="supplierEmail"
          label="Email"
          type="email"
          required
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
        />
        <Input
          id="kraPin"
          label="KRA PIN"
          value={form.kraPin}
          onChange={(e) => update("kraPin", e.target.value)}
        />
        <Input
          id="location"
          label="Location"
          required
          value={form.location}
          onChange={(e) => update("location", e.target.value)}
        />
        <Input
          id="paymentTerms"
          label="Payment Terms"
          value={form.paymentTerms}
          onChange={(e) => update("paymentTerms", e.target.value)}
        />
        <Input
          id="leadTime"
          label="Lead Time"
          value={form.leadTime}
          onChange={(e) => update("leadTime", e.target.value)}
        />
        <Select
          id="supplierStatus"
          label="Status"
          options={["ACTIVE", "DISABLED"]}
          value={form.status}
          onChange={(e) => update("status", e.target.value)}
        />
        <Input
          className={styles.wide}
          id="supplierAddress"
          label="Address"
          value={form.address}
          onChange={(e) => update("address", e.target.value)}
        />
        <div className={`${styles.field} ${styles.wide}`}>
          <label htmlFor="supplierNotes">Notes</label>
          <textarea
            id="supplierNotes"
            value={form.notes}
            onChange={(e) => update("notes", e.target.value)}
          />
        </div>
      </div>
      <div className={styles.formActions}>
        <Button disabled={saving}>
          {saving ? "Saving…" : supplier ? "Save Supplier" : "Create Supplier"}
        </Button>
        <Button href="/suppliers" variant="outline">
          Cancel
        </Button>
      </div>
    </form>
  );
}
