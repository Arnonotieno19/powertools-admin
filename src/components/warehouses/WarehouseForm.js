import { useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import styles from "@/styles/Forms.module.css";
export default function WarehouseForm({ onSave, saving }) {
  const [form, setForm] = useState({
    name: "",
    code: "",
    location: "",
    address: "",
    manager: "",
    phone: "",
    status: "ACTIVE",
  });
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
          id="warehouseName"
          label="Warehouse Name"
          required
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
        />
        <Input
          id="warehouseCode"
          label="Code"
          required
          value={form.code}
          onChange={(e) => update("code", e.target.value.toUpperCase())}
        />
        <Input
          id="warehouseLocation"
          label="Location"
          required
          value={form.location}
          onChange={(e) => update("location", e.target.value)}
        />
        <Input
          id="warehouseManager"
          label="Manager"
          required
          value={form.manager}
          onChange={(e) => update("manager", e.target.value)}
        />
        <Input
          id="warehousePhone"
          label="Phone"
          required
          value={form.phone}
          onChange={(e) => update("phone", e.target.value)}
        />
        <Input
          className={styles.wide}
          id="warehouseAddress"
          label="Address"
          required
          value={form.address}
          onChange={(e) => update("address", e.target.value)}
        />
      </div>
      <div className={styles.formActions}>
        <Button disabled={saving}>
          {saving ? "Creating…" : "Create Warehouse"}
        </Button>
        <Button href="/warehouses" variant="outline">
          Cancel
        </Button>
      </div>
    </form>
  );
}
