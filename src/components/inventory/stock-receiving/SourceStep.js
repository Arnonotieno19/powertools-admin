import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Autocomplete, Button as MuiButton, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, Skeleton, TextField,
} from "@mui/material";
import Button from "@/components/common/Button";
import { inventoryService } from "@/services/inventoryService";
import { supplierService } from "@/services/supplierService";
import { userService } from "@/services/userService";
import { hasPermission } from "@/config/permissions";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/StockWizard.module.css";

const pageRows = (value) => value?.content || value?.items || [];
const fullName = (user) => user?.fullName || user?.name || `${user?.firstName || ""} ${user?.lastName || ""}`.trim();

function ModalField({ label, ...props }) {
  return <TextField size="small" fullWidth label={label} {...props} />;
}

export default function SourceStep({
  source, onChange, options, user, error, onContinue, onCancel,
  onPurchaseOrder, selectedPurchaseOrder, receiver, onReceiver, onSupplier,
}) {
  const [supplierQuery, setSupplierQuery] = useState("");
  const [suppliers, setSuppliers] = useState([]);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [supplierPage, setSupplierPage] = useState(0);
  const [supplierMore, setSupplierMore] = useState(false);
  const [staffQuery, setStaffQuery] = useState(() => fullName(user));
  const [staff, setStaff] = useState([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffPage, setStaffPage] = useState(0);
  const [staffMore, setStaffMore] = useState(false);
  const [poQuery, setPoQuery] = useState("");
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [poLoading, setPoLoading] = useState(false);
  const [poPage, setPoPage] = useState(0);
  const [poMore, setPoMore] = useState(false);
  const [localError, setLocalError] = useState("");
  const [dialog, setDialog] = useState("");
  const [busy, setBusy] = useState(false);
  const [roles, setRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [supplierForm, setSupplierForm] = useState({ name: "", contactPerson: "", phone: "", email: "", location: "", kraPin: "", address: "", notes: "" });
  const [staffForm, setStaffForm] = useState({ firstName: "", lastName: "", email: "", phone: "", role: null, temporaryPassword: "" });
  const [formError, setFormError] = useState("");
  const defaultedReceiver = useRef(false);
  const supplierRequest = useRef(0);
  const staffRequest = useRef(0);
  const poRequest = useRef(0);
  const poItemsRequest = useRef(0);
  const canAddSupplier = hasPermission(user, PERMISSIONS.SUPPLIER_MANAGE);
  const canAddStaff = hasPermission(user, PERMISSIONS.USER_MANAGE);
  const canViewPO = hasPermission(user, PERMISSIONS.PURCHASE_ORDER_VIEW);
  const suppliersAllowed = hasPermission(user, PERMISSIONS.SUPPLIER_VIEW);
  const receiverName = fullName(user);

  const loadSuppliers = useCallback(async (query = supplierQuery, page = 0, append = false) => {
    const requestId = ++supplierRequest.current;
    setSupplierLoading(true);
    try {
      const result = await supplierService.getReceivingSuppliers({ search: query, page });
      if (requestId !== supplierRequest.current) return;
      const rows = pageRows(result);
      setSuppliers((current) => append ? [...current, ...rows.filter((x) => !current.some((y) => y.id === x.id))] : rows);
      setSupplierPage(page);
      setSupplierMore(page + 1 < (result?.totalPages || 0));
    } catch (e) { if (requestId === supplierRequest.current) setLocalError(e.message); }
    finally { if (requestId === supplierRequest.current) setSupplierLoading(false); }
  }, [supplierQuery]);
  useEffect(() => {
    const timer = setTimeout(() => { setSupplierPage(0); loadSuppliers(supplierQuery, 0); }, 300);
    return () => clearTimeout(timer);
  }, [supplierQuery, loadSuppliers]);

  const loadStaff = useCallback(async (query = staffQuery, page = 0, append = false) => {
    const requestId = ++staffRequest.current;
    setStaffLoading(true);
    try {
      const result = await inventoryService.getReceivingStaff({ search: query, page, size: 10 });
      if (requestId !== staffRequest.current) return;
      const rows = pageRows(result);
      setStaff((current) => append ? [...current, ...rows.filter((x) => !current.some((y) => y.id === x.id))] : rows);
      const signedIn = rows.find((item) => String(item.id) === String(user?.id));
      if (signedIn && !defaultedReceiver.current) {
        defaultedReceiver.current = true;
        onReceiver(signedIn, { defaultSelection: true });
      }
      setStaffPage(page);
      setStaffMore(page + 1 < (result?.totalPages || 0));
    } catch (e) { if (requestId === staffRequest.current) setLocalError(e.message); }
    finally { if (requestId === staffRequest.current) setStaffLoading(false); }
  }, [staffQuery, user?.id, onReceiver]);
  useEffect(() => {
    const timer = setTimeout(() => { setStaffPage(0); loadStaff(staffQuery, 0); }, 300);
    return () => clearTimeout(timer);
  }, [staffQuery, loadStaff]);

  const loadPurchaseOrders = useCallback(async (supplierId = source.supplierId, query = poQuery, page = 0, append = false) => {
    const requestId = ++poRequest.current;
    if (!supplierId || !canViewPO) { setPurchaseOrders([]); setPoMore(false); return; }
    setPoLoading(true);
    try {
      const result = await inventoryService.getReceivablePurchaseOrders({ supplierId, warehouseId: source.warehouseId || "", search: query, page, size: 10 });
      if (requestId !== poRequest.current) return;
      const rows = pageRows(result);
      setPurchaseOrders((current) => append ? [...current, ...rows.filter((x) => !current.some((y) => y.id === x.id))] : rows);
      setPoPage(page);
      setPoMore(page + 1 < (result?.totalPages || 0));
    } catch (e) { if (requestId === poRequest.current) setLocalError(e.message); }
    finally { if (requestId === poRequest.current) setPoLoading(false); }
  }, [source.supplierId, source.warehouseId, poQuery, canViewPO]);
  useEffect(() => {
    if (!source.supplierId) return;
    const timer = setTimeout(() => loadPurchaseOrders(source.supplierId, poQuery, 0), 300);
    return () => clearTimeout(timer);
  }, [source.supplierId, source.warehouseId, poQuery, canViewPO, loadPurchaseOrders]);

  useEffect(() => {
    if (!dialog || dialog !== "staff" || !canAddStaff || roles.length) return;
    const timer = setTimeout(() => {
      setRolesLoading(true);
      inventoryService.getAssignableStaffRoles().then(setRoles).catch((e) => setFormError(e.message)).finally(() => setRolesLoading(false));
    }, 0);
    return () => clearTimeout(timer);
  }, [dialog, canAddStaff, roles.length]);

  const currentSupplier = suppliers.find((x) => String(x.id) === String(source.supplierId)) || null;
  const poOptions = useMemo(() => {
    if (selectedPurchaseOrder && !purchaseOrders.some((x) => String(x.id) === String(selectedPurchaseOrder.id))) return [selectedPurchaseOrder, ...purchaseOrders];
    return purchaseOrders;
  }, [purchaseOrders, selectedPurchaseOrder]);

  const chooseSupplier = (value) => {
    setPurchaseOrders([]);
    poRequest.current += 1;
    poItemsRequest.current += 1;
    onSupplier(value || null);
    onChange("supplierId", value?.id ? String(value.id) : "");
    onPurchaseOrder(null, []);
  };
  const choosePo = async (value) => {
    const requestId = ++poItemsRequest.current;
    if (!value) { onChange("purchaseOrderId", ""); onPurchaseOrder(null, []); return; }
    if (source.warehouseId && String(source.warehouseId) !== String(value.warehouseId)) {
      setLocalError(`This purchase order is for ${value.warehouseName}. Change the receiving warehouse first.`);
      onChange("purchaseOrderId", "");
      onPurchaseOrder(null, []);
      return;
    }
    onChange("purchaseOrderId", String(value.id));
    onPurchaseOrder(value, null);
    try {
      const rows = await inventoryService.getReceivingPurchaseOrderItems(value.id, { supplierId: source.supplierId, warehouseId: value.warehouseId });
      if (requestId !== poItemsRequest.current) return;
      onPurchaseOrder(value, rows);
      if (!source.warehouseId) onChange("warehouseId", String(value.warehouseId));
    } catch (e) { if (requestId === poItemsRequest.current) setLocalError(e.message); }
  };

  const createSupplier = async (event) => {
    event.preventDefault(); setBusy(true); setFormError("");
    try {
      const created = await supplierService.createSupplier({ ...supplierForm, status: "ACTIVE" });
      setSuppliers((current) => [created, ...current.filter((x) => x.id !== created.id)]);
      chooseSupplier(created); setSupplierQuery(""); setDialog("");
      setSupplierForm({ name: "", contactPerson: "", phone: "", email: "", location: "", kraPin: "", address: "", notes: "" });
    } catch (e) { setFormError(e.message); }
    finally { setBusy(false); }
  };
  const createStaff = async (event) => {
    event.preventDefault(); setBusy(true); setFormError("");
    try {
      const created = await userService.createUser({ ...staffForm, role: staffForm.role?.id, active: true });
      const selected = { id: created.id, fullName: fullName(created), role: created.role, username: created.email };
      setStaff((current) => [selected, ...current.filter((x) => x.id !== selected.id)]);
      onReceiver(selected); setDialog("");
      setStaffForm({ firstName: "", lastName: "", email: "", phone: "", role: null, temporaryPassword: "" });
    } catch (e) { setFormError(e.message); }
    finally { setBusy(false); }
  };

  const businessToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  return <>
    <div className={styles.stepHeader}><h2>Receive Stock</h2><p>Record goods received into a warehouse. The authenticated user is recorded separately from the receiving staff member.</p></div>
    {(error || localError) && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setLocalError("")}>{error || localError}</Alert>}
    <div className={styles.sourceGrid}>
      <div className={styles.sourceField}>
        <div className={styles.sourceLabel}><label>Supplier *</label>{canAddSupplier && <MuiButton size="small" variant="contained" onClick={() => { setFormError(""); setDialog("supplier"); }}>＋ Add supplier</MuiButton>}</div>
        {suppliersAllowed ? <Autocomplete options={suppliers} value={currentSupplier} loading={supplierLoading} getOptionLabel={(x) => x?.name || ""} isOptionEqualToValue={(a,b) => a.id === b.id} onChange={(_,v) => chooseSupplier(v)} onInputChange={(_,v,reason) => { if (reason === "input") setSupplierQuery(v); }} renderInput={(params) => <TextField {...params} size="small" placeholder="Search supplier by name" slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Supplier" }, input: { ...params.slotProps.input, endAdornment: <>{supplierLoading ? <CircularProgress size={16} /> : null}{params.slotProps.input.endAdornment}</> } }} />} noOptionsText={supplierLoading ? "Loading suppliers…" : "No active suppliers found"} /> : <Alert severity="warning">Supplier lookup permission is unavailable.</Alert>}
        {supplierMore && <MuiButton size="small" disabled={supplierLoading} onClick={() => loadSuppliers(supplierQuery, supplierPage + 1, true)}>Load more suppliers</MuiButton>}
      </div>
      <div className={styles.sourceField}>
        <label>Purchase Order</label>
        <Autocomplete options={poOptions} value={selectedPurchaseOrder || null} loading={poLoading} disabled={!source.supplierId || !canViewPO} getOptionLabel={(x) => x?.number ? `${x.number} · ${x.status?.replaceAll("_", " ")}` : ""} isOptionEqualToValue={(a,b) => String(a.id) === String(b.id)} onChange={(_,v) => choosePo(v)} onInputChange={(_,v,reason) => { if(reason === "input") setPoQuery(v); }} renderInput={(params) => <TextField {...params} size="small" placeholder={!canViewPO ? "Purchase order permission required" : "Manual receipt or search purchase orders"} slotProps={{ ...params.slotProps, input: { ...params.slotProps.input, endAdornment: <>{poLoading ? <CircularProgress size={16} /> : null}{params.slotProps.input.endAdornment}</> } }} />} noOptionsText={poLoading ? "Loading purchase orders…" : source.supplierId ? "No eligible purchase orders found for this supplier" : "Select a supplier to find eligible purchase orders"} />
        {poMore && <MuiButton size="small" disabled={poLoading} onClick={() => loadPurchaseOrders(source.supplierId, poQuery, poPage + 1, true)}>Load more purchase orders</MuiButton>}
        <div className={styles.sourceHint}>{source.purchaseOrderId ? `Outstanding: ${selectedPurchaseOrder?.outstandingQuantity ?? "—"} units · ${selectedPurchaseOrder?.warehouseName || ""}` : "Manual receipt remains available where permitted."} {source.supplierId && !canViewPO ? "You do not have permission to view purchase orders." : ""}</div>
      </div>
      <div className={styles.sourceField}><label htmlFor="warehouse">Receiving Warehouse *</label><select id="warehouse" value={source.warehouseId} onChange={(e) => onChange("warehouseId", e.target.value)}><option value="">Select warehouse</option>{options.warehouses.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></div>
      <div className={styles.sourceField}><label htmlFor="reference">Delivery / Supplier Reference</label><input id="reference" value={source.supplierReference} onChange={(e) => onChange("supplierReference", e.target.value)} placeholder="e.g. delivery reference" /></div>
      <div className={styles.sourceField}><label htmlFor="receivedDate">Date Received *</label><input id="receivedDate" type="date" max={businessToday} value={source.receivedDate} onChange={(e) => onChange("receivedDate", e.target.value)} /></div>
      <div className={styles.sourceField}>
        <div className={styles.sourceLabel}><label>Received By *</label>{canAddStaff && <MuiButton size="small" variant="contained" onClick={() => { setFormError(""); setDialog("staff"); }}>＋ Add staff</MuiButton>}</div>
        <Autocomplete options={staff} value={receiver || null} loading={staffLoading} getOptionLabel={(x) => fullName(x)} isOptionEqualToValue={(a,b) => String(a.id) === String(b.id)} onChange={(_,v) => onReceiver(v)} onInputChange={(_,v,reason) => { if(reason === "input") setStaffQuery(v); }} renderOption={(props, option) => <li {...props} key={option.id}><span>{fullName(option)}<small className={styles.roleHint}>{option.role?.replaceAll("_", " ")}</small></span></li>} renderInput={(params) => <TextField {...params} size="small" placeholder="Search staff by full name, username or email" slotProps={{ ...params.slotProps, input: { ...params.slotProps.input, endAdornment: <>{staffLoading ? <CircularProgress size={16} /> : null}{params.slotProps.input.endAdornment}</> } }} />} noOptionsText={staffLoading ? "Loading staff…" : "No eligible receiving staff found"} />
        {staffMore && <MuiButton size="small" disabled={staffLoading} onClick={() => loadStaff(staffQuery, staffPage + 1, true)}>Load more staff</MuiButton>}
      </div>
      <div className={`${styles.sourceField} ${styles.sourceWide}`}><label htmlFor="notes">Notes</label><textarea id="notes" value={source.notes} onChange={(e) => onChange("notes", e.target.value)} placeholder="Delivery condition or receiving notes" /></div>
    </div>
    <div className={styles.sourceNotice}>Purchase orders are limited to approved orders that have been sent or partially received and still have outstanding quantities. The backend verifies supplier, warehouse, stock quantities and receiving staff again when the receipt is submitted.</div>
    <div className={styles.actions}><Button type="button" variant="outline" onClick={onCancel}>Cancel</Button><Button type="button" onClick={onContinue}>Continue</Button></div>

    <Dialog open={dialog === "supplier"} onClose={() => !busy && setDialog("")} fullWidth maxWidth="sm"><form onSubmit={createSupplier}><DialogTitle>Add supplier</DialogTitle><DialogContent className={styles.dialogGrid}>
      <ModalField label="Supplier name" required value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} />
      <ModalField label="Contact person" required value={supplierForm.contactPerson} onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })} />
      <ModalField label="Phone" required value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} />
      <ModalField label="Email" type="email" required value={supplierForm.email} onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })} />
      <ModalField label="Location" required value={supplierForm.location} onChange={(e) => setSupplierForm({ ...supplierForm, location: e.target.value })} />
      <ModalField label="KRA PIN" value={supplierForm.kraPin} onChange={(e) => setSupplierForm({ ...supplierForm, kraPin: e.target.value })} />
      <ModalField label="Address" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} />
      <ModalField label="Notes" multiline minRows={2} value={supplierForm.notes} onChange={(e) => setSupplierForm({ ...supplierForm, notes: e.target.value })} />
      {formError && <Alert severity="error" className={styles.dialogWide}>{formError}</Alert>}
    </DialogContent><DialogActions><MuiButton onClick={() => setDialog("")} disabled={busy}>Cancel</MuiButton><MuiButton type="submit" variant="contained" disabled={busy}>{busy ? "Creating…" : "＋ Create supplier"}</MuiButton></DialogActions></form></Dialog>

    <Dialog open={dialog === "staff"} onClose={() => !busy && setDialog("")} fullWidth maxWidth="sm"><form onSubmit={createStaff}><DialogTitle>Add receiving staff</DialogTitle><DialogContent className={styles.dialogGrid}>
      <Alert severity="info" className={styles.dialogWide}>Staff are system accounts. They must change the temporary password after first sign-in. Creating staff does not grant warehouse scope beyond the selected role.</Alert>
      <ModalField label="First name" required value={staffForm.firstName} onChange={(e) => setStaffForm({ ...staffForm, firstName: e.target.value })} />
      <ModalField label="Last name" required value={staffForm.lastName} onChange={(e) => setStaffForm({ ...staffForm, lastName: e.target.value })} />
      <ModalField label="Email" type="email" required value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
      <ModalField label="Phone" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} />
      {rolesLoading ? <Skeleton height={52} className={styles.dialogWide} /> : <Autocomplete className={styles.dialogWide} options={roles} value={staffForm.role} loading={rolesLoading} getOptionLabel={(r) => r?.name || ""} isOptionEqualToValue={(a,b) => a.id === b.id} onChange={(_,role) => setStaffForm({ ...staffForm, role })} renderOption={(props, role) => <li {...props} key={role.id}><span>{role.name}<small className={styles.roleHint}>{role.description}</small></span></li>} renderInput={(params) => <TextField {...params} required label="Role" size="small" placeholder="Search assignable roles" />} noOptionsText="No roles you are authorized to assign" />}
      <ModalField label="Temporary password" type="password" required inputProps={{ minLength: 8 }} value={staffForm.temporaryPassword} onChange={(e) => setStaffForm({ ...staffForm, temporaryPassword: e.target.value })} />
      {formError && <Alert severity="error" className={styles.dialogWide}>{formError}</Alert>}
    </DialogContent><DialogActions><MuiButton onClick={() => setDialog("")} disabled={busy}>Cancel</MuiButton><MuiButton type="submit" variant="contained" disabled={busy || rolesLoading || !staffForm.role}>{busy ? "Creating…" : "＋ Create staff"}</MuiButton></DialogActions></form></Dialog>
  </>;
}
