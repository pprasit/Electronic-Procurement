import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  Bell,
  CaretDown,
  CaretLeft,
  CaretRight,
  ChartBar,
  Check,
  CheckCircle,
  ClockCounterClockwise,
  ClipboardText,
  Cube,
  Eye,
  FileCsv,
  FileXls,
  FloppyDisk,
  Gear,
  ImageSquare,
  LinkSimple,
  MagnifyingGlass,
  Minus,
  NotePencil,
  Package,
  Plus,
  Printer,
  Question,
  ShoppingCart,
  ShieldCheck,
  SignOut,
  Star,
  Trash,
  User,
  UsersThree,
  X,
} from "@phosphor-icons/react";

const defaultUsers = [
  { id: "USR-001", name: "ผู้ดูแลระบบหลัก", email: "admin@organization.local", password: "admin1234", role: "admin", department: "บริหาร", active: true, created: "12 ส.ค. 2569" },
  { id: "USR-002", name: "นภัสวรรณ ศรีสวัสดิ์", email: "napatsawan@organization.local", password: "user1234", role: "engineer", department: "ธุรการ", active: true, created: "12 ส.ค. 2569" },
  { id: "USR-003", name: "ธนกฤต รักดี", email: "thanakrit@organization.local", password: "user1234", role: "engineer", department: "สื่อสารองค์กร", active: true, created: "12 ส.ค. 2569" },
];

const initialPurchases = [];

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, { credentials: "same-origin", headers: { "Content-Type": "application/json", ...options.headers }, ...options });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `ไม่สามารถติดต่อเซิร์ฟเวอร์ได้ (HTTP ${response.status})`);
  return body;
}

function createLocalId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function currentThaiFiscalYear() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", year: "numeric", month: "numeric" }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return String(year + 543 + (month >= 10 ? 1 : 0));
}

const navItems = [
  { id: "all", label: "รายการจัดซื้อ", icon: ClipboardText },
  { id: "review", label: "หัวหน้างานตรวจสอบ", icon: CheckCircle },
  { id: "ready", label: "พร้อมจัดซื้อ", icon: ShoppingCart },
  { id: "processing", label: "รอพัสดุดำเนินการ", icon: Package },
  { id: "consideration", label: "พิจารณาผล", icon: ClipboardText },
  { id: "receiving", label: "การตรวจรับ", icon: Cube },
  { id: "returned", label: "เอกสารตีกลับ", icon: ClipboardText },
  { id: "reports", label: "รายงาน", icon: ChartBar },
  { id: "data", label: "จัดการข้อมูล", icon: Gear },
  { id: "users", label: "จัดการผู้ใช้งาน", icon: UsersThree, adminOnly: true },
];

const viewConfig = {
  all: { title: "รายการจัดซื้อ", eyebrow: "ภาพรวมงานจัดซื้อ", statuses: null, empty: "ยังไม่มีรายการจัดซื้อ" },
  review: { title: "รายการรอหัวหน้างานตรวจสอบ", eyebrow: "ขั้นตอนที่ 1", statuses: ["รอหัวหน้างานตรวจสอบ"], empty: "ไม่มีรายการรอหัวหน้างานตรวจสอบ" },
  ready: { title: "รายการพร้อมทำเรื่องจัดซื้อ", eyebrow: "ขั้นตอนที่ 2", statuses: ["พร้อมนำไปซื้อ"], empty: "ไม่มีรายการพร้อมทำเรื่องจัดซื้อ" },
  processing: { title: "อยู่ระหว่างพัสดุดำเนินการ", eyebrow: "ขั้นตอนที่ 3", statuses: ["อยู่ระหว่างพัสดุดำเนินการ"], empty: "ไม่มีรายการอยู่ระหว่างพัสดุดำเนินการ" },
  consideration: { title: "พิจารณาผล", eyebrow: "ขั้นตอนที่ 4", statuses: ["พิจารณาผล"], empty: "ไม่มีรายการรอพิจารณาผล" },
  receiving: { title: "การตรวจรับ", eyebrow: "ขั้นตอนที่ 5", statuses: ["รอตรวจรับ", "ตรวจรับแล้ว"], empty: "ไม่มีรายการสำหรับตรวจรับ" },
  returned: { title: "เอกสารตีกลับ", eyebrow: "เอกสารที่ต้องแก้ไข", statuses: ["พิจารณาผลไม่ผ่าน"], empty: "ไม่มีเอกสารตีกลับ" },
  users: { title: "จัดการผู้ใช้งาน", eyebrow: "สำหรับผู้ดูแลระบบ", statuses: null, empty: "ยังไม่มีผู้ใช้งาน" },
};

function Status({ value }) {
  const className = value === "รอหัวหน้างานตรวจสอบ" ? "draft" : value === "พร้อมนำไปซื้อ" || value === "รอตรวจรับ" ? "progress" : value === "อยู่ระหว่างพัสดุดำเนินการ" ? "processing" : value === "พิจารณาผล" ? "consideration" : value === "พิจารณาผลไม่ผ่าน" ? "consideration-failed" : "done";
  const label = value === "พร้อมนำไปซื้อ" ? "พร้อมทำเรื่องจัดซื้อ" : value === "อยู่ระหว่างพัสดุดำเนินการ" ? "ส่งเรื่องเข้าพัสดุ" : value;
  return <span className={`status ${className}`}>{label}</span>;
}

function FiscalYearFilter({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const options = ["ทั้งหมด", 2569, 2570, 2571, 2572, 2573];
  const label = value === "ทั้งหมด" ? "ทุกปีงบประมาณ" : `ปีงบประมาณ ${value}`;

  useEffect(() => {
    const closeWhenClickAway = (event) => {
      if (!event.target.closest(".fiscal-filter")) setOpen(false);
    };
    document.addEventListener("pointerdown", closeWhenClickAway);
    return () => document.removeEventListener("pointerdown", closeWhenClickAway);
  }, []);

  return <div className={`filter fiscal-filter ${open ? "open" : ""}`}>
    <button type="button" className="fiscal-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}><Archive size={22} weight="light" /><span>{label}</span><CaretDown size={18} /></button>
    {open && <div className="fiscal-menu" role="listbox" aria-label="เลือกปีงบประมาณ">{options.map((option) => {
      const optionValue = String(option);
      const selected = value === optionValue;
      return <button type="button" role="option" aria-selected={selected} className={selected ? "selected" : ""} key={optionValue} onClick={() => { onChange(optionValue); setOpen(false); }}>{option === "ทั้งหมด" ? "ทุกปีงบประมาณ" : `ปีงบประมาณ ${option}`}</button>;
    })}</div>}
  </div>;
}

function StatusFilter({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const options = [
    ["ทั้งหมด", "ทั้งหมด"],
    ["รอหัวหน้างานตรวจสอบ", "รอหัวหน้างานตรวจสอบ"],
    ["พร้อมนำไปซื้อ", "พร้อมทำเรื่องจัดซื้อ"],
    ["อยู่ระหว่างพัสดุดำเนินการ", "ส่งเรื่องเข้าพัสดุ"],
    ["พิจารณาผล", "พิจารณาผล"],
    ["พิจารณาผลไม่ผ่าน", "พิจารณาผลไม่ผ่าน"],
    ["รอตรวจรับ", "รอตรวจรับ"],
    ["ตรวจรับแล้ว", "ตรวจรับแล้ว"],
  ];
  const label = options.find(([option]) => option === value)?.[1] ?? "ทั้งหมด";

  useEffect(() => {
    const closeWhenClickAway = (event) => {
      if (!event.target.closest(".status-filter")) setOpen(false);
    };
    document.addEventListener("pointerdown", closeWhenClickAway);
    return () => document.removeEventListener("pointerdown", closeWhenClickAway);
  }, []);

  return <div className={`filter fiscal-filter status-filter ${open ? "open" : ""}`}>
    <button type="button" className="fiscal-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}><Archive size={22} weight="light" /><span>{label}</span><CaretDown size={18} /></button>
    {open && <div className="fiscal-menu" role="listbox" aria-label="เลือกสถานะเอกสาร">{options.map(([optionValue, optionLabel]) => <button type="button" role="option" aria-selected={value === optionValue} className={value === optionValue ? "selected" : ""} key={optionValue} onClick={() => { onChange(optionValue); setOpen(false); }}>{optionLabel}</button>)}</div>}
  </div>;
}

const roleLabel = (role) => ({ admin: "ผู้ดูแลระบบ (Admin)", supervisor: "หัวหน้างาน", engineer: "วิศวกร/ช่างเทคนิค", administrative_officer: "เจ้าหน้าที่อำนวยการ" }[role] ?? "ผู้ใช้งาน");

function UnitPriceInput({ basePrice, priceFactor, disabled, onCommit }) {
  const formattedPrice = basePrice === "" ? "" : ((Number(basePrice) || 0) * priceFactor).toFixed(2);
  const [draft, setDraft] = useState(formattedPrice);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(formattedPrice);
  }, [formattedPrice, focused]);

  function commit() {
    setFocused(false);
    const normalized = draft.replace(/,/g, "").trim();
    if (!normalized) { setDraft(""); onCommit(""); return; }
    const value = Number(normalized);
    if (!Number.isFinite(value) || value < 0) { setDraft(formattedPrice); return; }
    const finalPrice = value.toFixed(2);
    setDraft(finalPrice);
    onCommit(String(value / priceFactor));
  }

  return <div className="money-input" title={priceFactor !== 1 ? `ราคาดั้งเดิม ${Number(basePrice || 0).toFixed(2)} บาท` : ""}>
    <input type="text" inputMode="decimal" value={draft} disabled={disabled} onFocus={(event) => { setFocused(true); event.currentTarget.select(); }} onChange={(event) => setDraft(event.target.value)} onBlur={commit} placeholder="0.00" aria-label="ราคาต่อหน่วย" />
    <span>฿</span>
  </div>;
}

function ItemEditor({ items, isView, taxIncluded, setTaxIncluded, taxRate, setTaxRate, overheadRate, setOverheadRate, updateItem, updateSpec, pasteSpecs, removeSpec, setItems, blankItem, storeImage, pasteImage }) {
  const units = ["ชิ้น", "อัน", "ชุด", "กล่อง", "แพ็ค", "ม้วน", "เมตร", "กิโลกรัม", "ลิตร", "ถุง"];
  const tableScrollRef = useRef(null);
  const savedScrollRef = useRef({ top: 0, left: 0 });

  useLayoutEffect(() => {
    const table = tableScrollRef.current;
    if (!table) return;
    const { top, left } = savedScrollRef.current;
    table.scrollTop = top;
    table.scrollLeft = left;
    const frame = requestAnimationFrame(() => {
      if (!tableScrollRef.current) return;
      tableScrollRef.current.scrollTop = top;
      tableScrollRef.current.scrollLeft = left;
    });
    return () => cancelAnimationFrame(frame);
  }, [items, taxIncluded, taxRate, overheadRate]);
  const materialTypes = ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"];
  const itemStatuses = ["รอ", "อนุมัติ", "ทำเรื่อง", "ตรวจรับ"];
  const baseTotal = items.reduce((sum, item) => sum + (Number(item.price) || 0) * (parseInt(item.quantity, 10) || 0), 0);
  const taxAmount = taxIncluded ? baseTotal * (Number(taxRate) || 0) / 100 : 0;
  const overheadAmount = baseTotal * (Number(overheadRate) || 0) / 100;
  const grandTotal = baseTotal + taxAmount + overheadAmount;
  const priceFactor = 1 + (taxIncluded ? (Number(taxRate) || 0) / 100 : 0) + (Number(overheadRate) || 0) / 100;
  function fitItemName(textarea) {
    if (!textarea) return;
    textarea.style.height = "40px";
    const levels = Math.max(1, Math.ceil((textarea.scrollHeight - 40) / 46) + 1);
    textarea.style.height = `${40 + (levels - 1) * 46}px`;
  }
  async function copyItemLink(rawLink, input) {
    const value = rawLink.trim();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      input.select();
      document.execCommand("copy");
      input.setSelectionRange(0, 0);
    }
  }
  function openItemLink(rawLink) {
    const value = rawLink.trim();
    if (!value) return;
    try {
      const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
      if (!['http:', 'https:'].includes(url.protocol)) return;
      window.open(url.href, '_blank', 'noopener,noreferrer');
    } catch {
      // Keep invalid or incomplete links editable without opening a broken tab.
    }
  }
  function focusNextSpec(event, itemIndex, specIndex) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (items[itemIndex].specs[specIndex]?.trim() && specIndex === items[itemIndex].specs.length - 1) updateSpec(itemIndex, specIndex + 1, "");
    requestAnimationFrame(() => document.querySelector(`[data-spec="${itemIndex}-${specIndex + 1}"]`)?.focus());
  }
  return <div className="items-step">
    <div className="items-help">
      <div><strong className="items-title">ตารางรายการวัสดุ</strong><span>เพิ่มวัสดุทีละรายการ ระบุสเปกได้หลายข้อ และวางรูปจาก Clipboard ด้วย <strong>Ctrl+V</strong></span></div>
      <div className="price-adjustments">
        <label className={`tax-adjustment ${taxIncluded ? "active" : ""}`}><input type="checkbox" checked={taxIncluded} disabled={isView} onChange={(event) => setTaxIncluded(event.target.checked)} /><span>รวมภาษี</span><span className="percent-input"><input type="number" min="0" max="100" step="0.01" value={taxRate} disabled={isView || !taxIncluded} onChange={(event) => setTaxRate(event.target.value)} aria-label="อัตราภาษี" /><b>%</b></span></label>
        <label className="overhead-adjustment"><span>ค่าเผื่อดำเนินการ</span><span className="percent-input"><input type="number" min="0" max="100" step="0.01" value={overheadRate} disabled={isView} onChange={(event) => setOverheadRate(event.target.value)} aria-label="ค่าเผื่อดำเนินการ" /><b>%</b></span></label>
      </div>
      {!isView && <button type="button" className="button secondary add-item" onClick={() => setItems((current) => [...current, blankItem({ status: current.at(-1)?.status ?? "รอ" })])}><Plus size={18} /> เพิ่มรายการ</button>}
    </div>
    <div className="items-table-wrap" ref={tableScrollRef} onScroll={(event) => { savedScrollRef.current = { top: event.currentTarget.scrollTop, left: event.currentTarget.scrollLeft }; }}><div className="items-table">
      <div className="item-grid item-head"><span>ลำดับ</span><span>ชื่อรายการ</span><span>สเปก / คุณสมบัติ</span><span>ราคา/หน่วย</span><span>จำนวน</span><span>หน่วย</span><span>ราคารวม</span><span>ประเภทวัสดุ</span><span>สถานะ</span><span>รูป</span><span>ลิงก์</span><span /></div>
      {items.map((item, index) => <div className="item-grid item-row" key={item.id}>
        <strong className="item-number">{index + 1}</strong>
        <textarea ref={fitItemName} className="item-name-input" rows="1" value={item.name} disabled={isView} onChange={(e) => { updateItem(index, "name", e.target.value); fitItemName(e.currentTarget); }} placeholder="เช่น ดอกสว่าน" />
        <div className="spec-list">{item.specs.map((spec, specIndex) => <div className="spec-row" key={specIndex}><span>{specIndex + 1}.</span><input data-spec={`${index}-${specIndex}`} value={spec} disabled={isView} onChange={(e) => updateSpec(index, specIndex, e.target.value)} onKeyDown={(event) => !isView && focusNextSpec(event, index, specIndex)} onPaste={(e) => !isView && pasteSpecs(e, index, specIndex)} onFocus={() => { if (!isView && specIndex === item.specs.length - 1 && spec.trim()) updateSpec(index, item.specs.length, ""); }} placeholder="ระบุคุณสมบัติ" />{!isView && item.specs.length > 1 && <button type="button" onClick={() => removeSpec(index, specIndex)} aria-label="ลบข้อกำหนด"><X size={14} /></button>}</div>)}</div>
        <UnitPriceInput basePrice={item.price} priceFactor={priceFactor} disabled={isView} onCommit={(value) => updateItem(index, "price", value)} />
        <input type="number" min="1" step="1" value={item.quantity} disabled={isView} onChange={(e) => updateItem(index, "quantity", e.target.value.replace(/\D/g, ""))} />
        <><input list="purchase-units" value={item.unit} disabled={isView} onChange={(e) => updateItem(index, "unit", e.target.value)} placeholder="เลือก/พิมพ์" /></>
        <input className="row-total" readOnly value={((Number(item.price) || 0) * (parseInt(item.quantity, 10) || 0) * priceFactor).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} aria-label="ราคารวมหลังภาษีและค่าเผื่อ" />
        <select className="material-type" value={item.materialType ?? "วัสดุโรงงาน"} disabled={isView} onChange={(event) => updateItem(index, "materialType", event.target.value)} aria-label={`ประเภทวัสดุลำดับ ${index + 1}`}>{materialTypes.map((type) => <option value={type} key={type}>{type}</option>)}</select>
        <select className={`item-status status-${item.status ?? "รอ"}`} value={item.status ?? "รอ"} disabled={isView} onChange={(event) => updateItem(index, "status", event.target.value)} aria-label={`สถานะวัสดุลำดับ ${index + 1}`}>{itemStatuses.map((status) => <option value={status} key={status}>{status}</option>)}</select>
        <div className={`image-paste ${item.image ? "has-image" : ""}`} role="button" aria-label="รูปวัสดุ คลิกเพื่อโฟกัสและวางรูปด้วย Ctrl+V ดับเบิลคลิกเพื่อเลือกรูป หรือกด Delete เพื่อลบรูป" tabIndex={isView ? -1 : 0} onPaste={(e) => !isView && pasteImage(e, index)} onKeyDown={(event) => { if (!isView && item.image && (event.key === "Delete" || event.key === "Backspace")) { event.preventDefault(); updateItem(index, "image", ""); } }} onDoubleClick={(event) => !isView && event.currentTarget.querySelector('input[type="file"]')?.click()}>{item.image ? <img src={item.image} alt={`รูป ${item.name || index + 1}`} /> : <><ImageSquare size={30} /><small>คลิกแล้วกด Ctrl+V<br />ดับเบิลคลิกเพื่อเลือกรูป</small></>} {!isView && <input type="file" accept="image/*" onChange={(e) => storeImage(index, e.target.files[0])} />}</div>
        <div className="link-input"><LinkSimple size={18} /><textarea ref={fitItemName} className="item-link-input" rows="1" value={item.link} readOnly={isView} onChange={(e) => { updateItem(index, "link", e.target.value); fitItemName(e.currentTarget); }} onClick={(event) => copyItemLink(item.link, event.currentTarget)} onDoubleClick={() => openItemLink(item.link)} placeholder="https://" title="คลิกเพื่อคัดลอก URL · ดับเบิลคลิกเพื่อเปิดในแท็บใหม่" /></div>
        {!isView && <button type="button" className="delete-item" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, position) => position !== index))} aria-label="ลบรายการ"><Trash size={19} /></button>}
      </div>)}
      <datalist id="purchase-units">{units.map((unit) => <option value={unit} key={unit} />)}</datalist>
    </div></div>
    <div className="grand-total"><span>ยอดเดิม <b>{baseTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></span>{taxIncluded && <span>ภาษี {Number(taxRate) || 0}% <b>+{taxAmount.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></span>}{Number(overheadRate) > 0 && <span>ค่าเผื่อ {Number(overheadRate)}% <b>+{overheadAmount.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></span>}<strong>รวมสุทธิ {grandTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong></div>
  </div>;
}

function PurchaseSummary({ items, taxIncluded, taxRate, overheadRate }) {
  const materialTypes = ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"];
  const groups = materialTypes.map((type) => ({ type, items: items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === type) })).filter((group) => group.items.length);
  const [activeType, setActiveType] = useState(groups[0]?.type ?? "วัสดุโรงงาน");
  const activeGroup = groups.find((group) => group.type === activeType) ?? groups[0];
  const factor = 1 + (taxIncluded ? (Number(taxRate) || 0) / 100 : 0) + (Number(overheadRate) || 0) / 100;
  const typeTotal = activeGroup?.items.reduce((sum, item) => sum + (Number(item.price) || 0) * (parseInt(item.quantity, 10) || 0) * factor, 0) ?? 0;
  const overallTotal = items.reduce((sum, item) => sum + (Number(item.price) || 0) * (parseInt(item.quantity, 10) || 0) * factor, 0);

  return <div className="summary-step">
    <div className="summary-intro"><div><strong>ตรวจสอบรายการก่อนบันทึก</strong><span>รายการถูกแยกตามประเภทวัสดุ และไม่สามารถแก้ไขได้ในหน้านี้</span></div><span className="summary-count">ทั้งหมด {items.length} รายการ</span></div>
    <div className="summary-tabs" role="tablist">{groups.map((group) => <button type="button" role="tab" aria-selected={group.type === activeGroup?.type} className={group.type === activeGroup?.type ? "active" : ""} onClick={() => setActiveType(group.type)} key={group.type}>{group.type}<b>{group.items.length}</b></button>)}</div>
    <div className="summary-table-wrap">
      <div className="summary-grid summary-head"><span>ลำดับ</span><span>ชื่อรายการ</span><span>สเปก / คุณสมบัติ</span><span>ราคา/หน่วย</span><span>จำนวน / หน่วย</span><span>ราคารวม</span><span>สถานะ</span><span>รูป</span><span>ลิงก์</span></div>
      {activeGroup?.items.map((item, index) => {
        const unitPrice = (Number(item.price) || 0) * factor;
        const quantity = parseInt(item.quantity, 10) || 0;
        return <div className="summary-grid summary-row" key={item.id}>
          <div className="summary-number-cell"><strong className="summary-number">{index + 1}</strong></div>
          <div className="summary-name"><strong>{item.name}</strong></div>
          <ol>{(item.specs ?? []).filter((spec) => spec.trim()).map((spec, specIndex) => <li key={specIndex}>{spec}</li>)}</ol>
          <span className="summary-money">{unitPrice.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</span>
          <span>{quantity.toLocaleString("th-TH")} {item.unit}</span>
          <strong className="summary-money">{(unitPrice * quantity).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong>
          <div className="summary-status-cell"><span className={`summary-status status-${item.status ?? "รอ"}`}>{item.status ?? "รอ"}</span></div>
          <div className="summary-image-cell"><div className="summary-image">{item.image ? <img src={item.image} alt={item.name} /> : <span>ไม่มีรูป</span>}</div></div>
          <div className="summary-link">{item.link ? <a href={/^[a-z][a-z\d+.-]*:\/\//i.test(item.link) ? item.link : `https://${item.link}`} target="_blank" rel="noreferrer">เปิดลิงก์ <LinkSimple size={16} /></a> : <span>—</span>}</div>
        </div>;
      })}
    </div>
    <div className="summary-total"><div className="overall-total"><span>รวมทั้งหมด</span><strong>{overallTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong></div><div className="active-type-total"><span>รวม {activeGroup?.type}</span><strong>{typeTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong></div></div>
  </div>;
}

function CombinePurchaseStep({ currentPurchase, editedItems, candidates, selectedIds, setSelectedIds, preview, readOnly = false }) {
  const selected = candidates.filter((candidate) => selectedIds.includes(candidate.databaseId));
  const sources = [{ ...currentPurchase, items: editedItems }, ...selected];
  const sourceTotal = (source) => {
    const subtotal = source.items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
    const factor = 1 + (source.taxIncluded ? (Number(source.taxRate) || 0) / 100 : 0) + (Number(source.overheadRate) || 0) / 100;
    return subtotal * factor;
  };
  const combinedTotal = sources.reduce((sum, source) => sum + sourceTotal(source), 0);
  const preferredTypes = ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"];
  const discoveredTypes = [...new Set(sources.flatMap((source) => source.items.map((item) => item.materialType ?? "วัสดุโรงงาน")))];
  const materialTypes = [...preferredTypes.filter((type) => discoveredTypes.includes(type)), ...discoveredTypes.filter((type) => !preferredTypes.includes(type))];
  const availableTypes = materialTypes.filter((type) => sources.some((source) => source.items.some((item) => (item.materialType ?? "วัสดุโรงงาน") === type)));
  const [activeType, setActiveType] = useState(availableTypes[0] ?? "วัสดุโรงงาน");
  const shownType = availableTypes.includes(activeType) ? activeType : availableTypes[0];
  const toggle = (id) => setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  return <div className="combine-step">
    <div className="combine-heading"><div><strong>{preview ? "ตรวจสอบความถูกต้องของรายการที่รวม" : "เลือกรายการจัดซื้อที่ต้องการรวม"}</strong><span>{preview ? "ตรวจสอบแต่ละแท็บและสีประจำเอกสารก่อนอนุมัติ" : "รายการทุกชุดยังคงเลขเอกสารและชื่อผู้เสนอเดิมเพื่อให้ตรวจสอบย้อนหลังได้"}</span></div></div>
    {!preview ? <div className="combine-selection">
      {candidates.map((candidate) => <label className={`combine-option ${selectedIds.includes(candidate.databaseId) ? "selected" : ""}`} key={candidate.databaseId}><input type="checkbox" checked={selectedIds.includes(candidate.databaseId)} disabled={readOnly} onChange={() => toggle(candidate.databaseId)} /><span className="combine-doc"><strong>{candidate.id}</strong><small>{candidate.requester}</small></span><span><strong>{candidate.title}</strong><small>{candidate.items.length} รายการ · {Number(candidate.amount).toLocaleString("th-TH", { minimumFractionDigits: 2 })} บาท</small></span></label>)}
      {!candidates.length && <div className="combine-empty"><Package size={36} /><strong>ไม่มีรายการอื่นที่รอหัวหน้างานตรวจสอบ</strong><span>สามารถอนุมัติเฉพาะรายการปัจจุบันได้ทันที</span></div>}
    </div> : <div className="combine-preview">
      <div className="summary-tabs">{availableTypes.map((type) => <button type="button" className={type === shownType ? "active" : ""} onClick={() => setActiveType(type)} key={type}>{type}<b>{sources.reduce((count, source) => count + source.items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === type).length, 0)}</b></button>)}</div>
      <div className="combine-preview-body">{sources.map((source, sourceIndex) => {
        const sourceItems = source.items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === shownType);
        if (!sourceItems.length) return null;
        const factor = 1 + (source.taxIncluded ? (Number(source.taxRate) || 0) / 100 : 0) + (Number(source.overheadRate) || 0) / 100;
        // The group header reflects only the items visible in the current material tab.
        // The same source document can have items in other tabs, which must not inflate this subtotal.
        const sourceGroupTotal = sourceItems.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0) * factor, 0);
        return <section className={`owner-group source-color-${sourceIndex % 6}`} key={source.databaseId}><header><div><strong>{source.requester}</strong><span>{source.id} · {source.title}</span></div><div className="owner-group-summary"><span>รวมรายการนี้</span><strong>{sourceGroupTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong><b>{sourceItems.length} รายการ</b></div></header>{sourceItems.map((item, index) => <div className="combined-item" key={item.id}><span>{index + 1}</span><div><strong>{item.name}</strong><small>{(item.specs ?? []).filter(Boolean).join(" · ") || "ไม่มีรายละเอียดสเปก"}</small></div><span>{item.quantity} {item.unit}</span><strong>{((Number(item.price) || 0) * (Number(item.quantity) || 0) * factor).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong></div>)}</section>;
      })}</div>
    </div>}
    <div className="combine-note"><div><CheckCircle size={20} /><span>{selected.length ? `จะอนุมัติรวมทั้งหมด ${selected.length + 1} เอกสาร` : "ไม่ได้เลือกรายการอื่น — จะอนุมัติเฉพาะเอกสารปัจจุบัน"}</span></div><div className="combine-total"><span>ราคารวมชุดอนุมัติ</span><strong>{combinedTotal.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong></div></div>
  </div>;
}

function ProcurementDocumentStep({ currentPurchase, editedItems, candidates, selectedIds, headings, setHeadings }) {
  const selected = candidates.filter((candidate) => selectedIds.includes(candidate.databaseId));
  const sources = [{ ...currentPurchase, items: editedItems }, ...selected];
  const preferredTypes = ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"];
  const discoveredTypes = [...new Set(sources.flatMap((source) => source.items.map((item) => item.materialType ?? "วัสดุโรงงาน")))];
  const materialTypes = [...preferredTypes.filter((type) => discoveredTypes.includes(type)), ...discoveredTypes.filter((type) => !preferredTypes.includes(type))];
  const [activeType, setActiveType] = useState(materialTypes[0] ?? "วัสดุโรงงาน");
  const shownType = materialTypes.includes(activeType) ? activeType : materialTypes[0];
  const rows = sources.flatMap((source) => source.items
    .filter((item) => (item.materialType ?? "วัสดุโรงงาน") === shownType)
    .map((item) => ({ ...item, requester: source.requester, documentId: source.id })));
  const reasons = sources.filter((source) => source.items.some((item) => (item.materialType ?? "วัสดุโรงงาน") === shownType));

  return <div className="procurement-document-step">
    <div className="summary-tabs document-tabs">{materialTypes.map((type) => <button type="button" className={type === shownType ? "active" : ""} onClick={() => setActiveType(type)} key={type}>{type}<b>{sources.reduce((count, source) => count + source.items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === type).length, 0)}</b></button>)}</div>
    <div className="procurement-document-scroll">
      <article className="procurement-document">
        <div className="document-draft-label">แบบร่างเอกสาร · {shownType}</div>
        <label className="document-title-field">ส่วนหัวเอกสาร<input value={headings[shownType] ?? ""} onChange={(event) => setHeadings((current) => ({ ...current, [shownType]: event.target.value }))} placeholder="พิมพ์ชื่อหรือส่วนหัวเอกสาร" /></label>
        <section className="document-section"><h3>หลักการและเหตุผล</h3>{reasons.map((source) => <div className="document-reason" key={source.databaseId}><strong>{source.requester} · {source.id}</strong><p>{source.note?.trim() || "ยังไม่ได้ระบุหลักการและเหตุผล"}</p></div>)}</section>
        <section className="document-section"><h3>รายการวัสดุ</h3><table className="document-items-table"><thead><tr><th>ลำดับ</th><th>ชื่อรายการ</th><th>สเปก / คุณสมบัติ</th><th>จำนวน / หน่วย</th><th>ผู้เสนอรายการ</th></tr></thead><tbody>{rows.map((item, index) => <tr key={`${item.documentId}-${item.id}`}><td>{index + 1}</td><td><strong>{item.name}</strong></td><td><ol>{(item.specs ?? []).filter(Boolean).map((spec, specIndex) => <li key={specIndex}>{spec}</li>)}</ol></td><td>{item.quantity} {item.unit}</td><td>{item.requester}<small>{item.documentId}</small></td></tr>)}</tbody></table></section>
      </article>
    </div>
  </div>;
}

function ReceiptInspectionStep({ currentPurchase, candidates, selectedIds, checks, setChecks }) {
  const selected = candidates.filter((candidate) => selectedIds.includes(candidate.databaseId));
  const sources = [currentPurchase, ...selected];
  const preferredTypes = ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"];
  const discoveredTypes = [...new Set(sources.flatMap((source) => source.items.map((item) => item.materialType ?? "วัสดุโรงงาน")))];
  const materialTypes = [...preferredTypes.filter((type) => discoveredTypes.includes(type)), ...discoveredTypes.filter((type) => !preferredTypes.includes(type))];
  const [activeType, setActiveType] = useState(materialTypes[0] ?? "วัสดุโรงงาน");
  const shownType = materialTypes.includes(activeType) ? activeType : materialTypes[0];
  const rows = sources.flatMap((source) => source.items
    .filter((item) => (item.materialType ?? "วัสดุโรงงาน") === shownType)
    .map((item) => ({ item, source })));

  const checkFor = (source, item) => checks[source.databaseId]?.[item.id] ?? source.receiptChecks?.[item.id] ?? { item: "pending", specs: (item.specs ?? []).map(() => "pending") };
  const saveCheck = (source, item, nextCheck) => setChecks((current) => ({
    ...current,
    [source.databaseId]: { ...(source.receiptChecks ?? {}), ...(current[source.databaseId] ?? {}), [item.id]: nextCheck },
  }));
  const resultIcon = (result) => result === "pass" ? <Check size={20} weight="bold" /> : result === "fail" ? <X size={20} weight="bold" /> : <Minus size={20} weight="bold" />;
  const toggleSpec = (source, item, specIndex) => {
    const current = checkFor(source, item);
    const specs = (item.specs ?? []).map((_, index) => current.specs?.[index] ?? "pending");
    specs[specIndex] = specs[specIndex] === "pending" ? "pass" : specs[specIndex] === "pass" ? "fail" : "pending";
    const itemResult = specs.some((result) => result === "fail") ? "fail" : specs.length > 0 && specs.every((result) => result === "pass") ? "pass" : "pending";
    saveCheck(source, item, { item: itemResult, specs });
  };
  const toggleItem = (source, item) => {
    const current = checkFor(source, item);
    const result = current.item === "pass" ? "pending" : "pass";
    saveCheck(source, item, { item: result, specs: (item.specs ?? []).map(() => result) });
  };

  return <div className="receipt-inspection-step">
    <div className="summary-tabs receipt-tabs">{materialTypes.map((type) => <button type="button" className={type === shownType ? "active" : ""} onClick={() => setActiveType(type)} key={type}>{type}<b>{sources.reduce((count, source) => count + source.items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === type).length, 0)}</b></button>)}</div>
    <div className="receipt-table-wrap">
      <div className="receipt-table">
        <div className="receipt-grid receipt-head"><span>ลำดับ</span><span>ชื่อรายการ</span><span>ผล</span><span>สเปก / คุณสมบัติ</span><span>จำนวน / หน่วย</span><span>ผู้เสนอรายการ</span><span>รูป</span></div>
        {rows.map(({ source, item }, index) => {
          const current = checkFor(source, item);
          return <div className="receipt-grid receipt-row" key={`${source.databaseId}-${item.id}`}>
            <strong className="receipt-number">{index + 1}</strong>
            <textarea readOnly rows="2" value={item.name} aria-label={`ชื่อรายการ ${index + 1}`} />
            <button type="button" className={`receipt-result receipt-${current.item}`} onClick={() => toggleItem(source, item)} title="กดเพื่อเลือกผ่านทั้งรายการ">{resultIcon(current.item)}</button>
            <div className="receipt-specs">{(item.specs ?? []).filter(Boolean).map((spec, specIndex) => {
              const result = current.specs?.[specIndex] ?? "pending";
              return <div className="receipt-spec" key={specIndex}><span>{specIndex + 1}.</span><input readOnly value={spec} /><button type="button" className={`receipt-result receipt-${result}`} onClick={() => toggleSpec(source, item, specIndex)}>{resultIcon(result)}</button></div>;
            })}</div>
            <span className="receipt-plain">{item.quantity} {item.unit}</span>
            <span className="receipt-plain receipt-owner"><strong>{source.requester}</strong><small>{source.id}</small></span>
            <div className="receipt-image">{item.image ? <img src={item.image} alt={item.name} /> : <ImageSquare size={32} />}</div>
          </div>;
        })}
      </div>
    </div>
  </div>;
}

function ConsiderationInspectionStep({ currentPurchase, candidates, selectedIds, checks, setChecks, supplierName, supplierIndex, offerTypes, setOfferTypes }) {
  const selected = candidates.filter((candidate) => selectedIds.includes(candidate.databaseId));
  const sources = [currentPurchase, ...selected];
  const preferredTypes = ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"];
  const discoveredTypes = [...new Set(sources.flatMap((source) => source.items.map((item) => item.materialType ?? "วัสดุโรงงาน")))];
  const materialTypes = [...preferredTypes.filter((type) => discoveredTypes.includes(type)), ...discoveredTypes.filter((type) => !preferredTypes.includes(type))];
  const selectedTypes = offerTypes[supplierIndex] ?? [];
  const [activeType, setActiveType] = useState(selectedTypes[0] ?? materialTypes[0] ?? "วัสดุโรงงาน");
  const shownType = selectedTypes.includes(activeType) ? activeType : selectedTypes[0];
  const rows = sources.flatMap((source) => source.items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === shownType).map((item) => ({ item, source })));
  const supplierKey = String(supplierIndex);
  const checkFor = (source, item) => checks[supplierKey]?.[source.databaseId]?.[item.id] ?? { item: "pending", specs: (item.specs ?? []).map(() => "pending"), note: "" };
  const saveCheck = (source, item, nextCheck) => setChecks((current) => ({ ...current, [supplierKey]: { ...(current[supplierKey] ?? {}), [source.databaseId]: { ...(current[supplierKey]?.[source.databaseId] ?? {}), [item.id]: nextCheck } } }));
  const resultIcon = (result) => result === "pass" ? <Check size={20} weight="bold" /> : result === "fail" ? <X size={20} weight="bold" /> : <Question size={20} weight="bold" />;
  const toggleSpec = (source, item, specIndex) => {
    const current = checkFor(source, item);
    const specs = (item.specs ?? []).map((_, index) => current.specs?.[index] ?? "pending");
    specs[specIndex] = specs[specIndex] === "pending" ? "pass" : specs[specIndex] === "pass" ? "fail" : "pending";
    const itemResult = specs.some((result) => result === "fail") ? "fail" : specs.length > 0 && specs.every((result) => result === "pass") ? "pass" : "pending";
    saveCheck(source, item, { ...current, item: itemResult, specs });
  };
  const toggleItem = (source, item) => {
    const current = checkFor(source, item);
    const result = current.item === "pass" ? "pending" : "pass";
    saveCheck(source, item, { ...current, item: result, specs: (item.specs ?? []).map(() => result) });
  };

  const toggleOfferType = (type) => setOfferTypes((current) => {
    const next = [...current];
    const values = next[supplierIndex] ?? [];
    next[supplierIndex] = values.includes(type) ? values.filter((value) => value !== type) : [...values, type];
    return next;
  });

  return <div className="receipt-inspection-step consideration-inspection-step">
    <div className="supplier-review-bar"><div><span>กำลังพิจารณาผู้เสนอราคา</span><strong>{supplierName}</strong></div><div className="supplier-type-picker"><span className="supplier-type-label">ประเภทวัสดุที่บริษัทนี้เสนอ</span><div className="supplier-type-options">{materialTypes.map((type) => <label key={type}><input type="checkbox" checked={selectedTypes.includes(type)} onChange={() => toggleOfferType(type)} /><span>{type}</span></label>)}</div></div></div>
    {selectedTypes.length > 0 ? <><div className="summary-tabs receipt-tabs">{selectedTypes.map((type) => <button type="button" className={type === shownType ? "active" : ""} onClick={() => setActiveType(type)} key={type}>{type}<b>{sources.reduce((count, source) => count + source.items.filter((item) => (item.materialType ?? "วัสดุโรงงาน") === type).length, 0)}</b></button>)}</div>
    <div className="receipt-table-wrap"><div className="receipt-table consideration-table">
      <div className="receipt-grid consideration-grid receipt-head"><span>ลำดับ</span><span>ชื่อรายการ</span><span>ผล</span><span>สเปก / คุณสมบัติ</span><span>จำนวน / หน่วย</span><span>รูป</span><span>ผลการพิจารณา</span></div>
      {rows.map(({ source, item }, index) => {
        const current = checkFor(source, item);
        return <div className="receipt-grid consideration-grid receipt-row" key={`${source.databaseId}-${item.id}`}>
          <strong className="receipt-number">{index + 1}</strong><div className="consideration-item-name">{item.name}</div>
          <button type="button" className={`receipt-result receipt-${current.item}`} onClick={() => toggleItem(source, item)} title="กดเพื่อเลือกผ่านทั้งรายการ">{resultIcon(current.item)}</button>
          <div className="receipt-specs">{(item.specs ?? []).filter(Boolean).map((spec, specIndex) => { const result = current.specs?.[specIndex] ?? "pending"; return <div className="receipt-spec" key={specIndex}><span>{specIndex + 1}.</span><input readOnly value={spec} /><button type="button" className={`receipt-result receipt-${result}`} onClick={() => toggleSpec(source, item, specIndex)}>{resultIcon(result)}</button></div>; })}</div>
          <span className="receipt-plain">{item.quantity} {item.unit}</span><div className="receipt-image">{item.image ? <img src={item.image} alt={item.name} /> : <ImageSquare size={32} />}</div>
          <div className="consideration-note"><textarea aria-label={`ผลการพิจารณา ${item.name}`} value={current.note ?? ""} onChange={(event) => saveCheck(source, item, { ...current, note: event.target.value })} placeholder="ระบุเหตุผลหรือข้อสังเกต เช่น ไม่ผ่านเพราะคุณสมบัติไม่ตรงตามข้อกำหนด" /></div>
        </div>;
      })}
    </div></div>
    </> : <div className="consideration-empty-offer"><Package size={42} weight="light" /><strong>ยังไม่ได้เลือกประเภทวัสดุที่บริษัทเสนอ</strong><span>เลือกอย่างน้อยหนึ่งประเภทจากด้านบนเพื่อแสดงรายการสำหรับพิจารณา</span></div>}
  </div>;
}

function SupplierNamesStep({ names, setNames }) {
  return <div className="supplier-step">
    <div className="supplier-card"><div className="supplier-intro"><h3>รายชื่อห้างร้านหรือบริษัท</h3><p>ระบุผู้เสนอราคาที่นำมาใช้ในขั้นตอนพิจารณาผล กรอกได้สูงสุด 5 บริษัท</p></div>
      <div className="supplier-fields">{names.map((name, index) => <label key={index}><span>บริษัทที่ {index + 1}</span><input value={name} onChange={(event) => setNames((current) => current.map((value, position) => position === index ? event.target.value : value))} placeholder="กรอกชื่อห้างร้านหรือบริษัท" autoFocus={index === 0} /></label>)}</div>
    </div>
  </div>;
}

function ConsiderationSummaryStep({ currentPurchase, candidates, selectedIds, checks, supplierNames, offerTypes }) {
  const sources = [currentPurchase, ...candidates.filter((candidate) => selectedIds.includes(candidate.databaseId))];
  const companies = supplierNames.map((name, supplierIndex) => {
    const types = offerTypes[supplierIndex] ?? [];
    const rows = sources.flatMap((source) => source.items.filter((item) => types.includes(item.materialType ?? "วัสดุโรงงาน")).map((item) => ({ source, item, check: checks[String(supplierIndex)]?.[source.databaseId]?.[item.id] ?? { item: "pending", specs: [], note: "" } })));
    const failed = rows.filter(({ check }) => check.item === "fail" || check.specs?.some((result) => result === "fail"));
    const pending = rows.filter(({ check }) => check.item === "pending" || check.specs?.some((result) => result === "pending"));
    return { name, types, rows, failed, pending };
  });
  const failedCount = companies.reduce((count, company) => count + company.failed.length, 0);
  const pendingCount = companies.reduce((count, company) => count + company.pending.length, 0);
  return <div className="consideration-summary-step">
    <div className="consideration-summary-heading"><div><h3>สรุปผลการพิจารณาแยกตามบริษัท</h3><p>ตรวจสอบว่าบริษัทใดผ่านทั้งหมด หรือตกคุณสมบัติข้อใดบ้าง</p></div><div className="consideration-summary-counts"><span className="receipt-fail">ไม่ผ่าน {failedCount} รายการ</span><span className="receipt-pending">ยังไม่ตรวจ {pendingCount} รายการ</span></div></div>
    <div className="company-summary-list">{companies.map((company, companyIndex) => <section className="company-summary-card" key={`${company.name}-${companyIndex}`}><header><div><strong>{companyIndex + 1}. {company.name}</strong><span>{company.types.length ? company.types.join(" · ") : "ยังไม่ได้ระบุประเภทวัสดุ"}</span></div><b className={company.failed.length ? "receipt-fail" : company.pending.length ? "receipt-pending" : "receipt-pass"}>{company.failed.length ? `ไม่ผ่าน ${company.failed.length} รายการ` : company.pending.length ? `ยังไม่ตรวจ ${company.pending.length} รายการ` : "ผ่านทั้งหมด"}</b></header>{company.failed.length > 0 && <div className="consideration-summary-list">{company.failed.map(({ source, item, check }, index) => <article key={`${source.databaseId}-${item.id}`}><strong>{index + 1}. {item.name}</strong><small>{source.id} · {item.materialType ?? "วัสดุโรงงาน"}</small><ul>{(item.specs ?? []).filter((_, specIndex) => check.specs?.[specIndex] === "fail").map((spec, specIndex) => <li key={specIndex}>{spec}</li>)}</ul><p><b>ผลการพิจารณา:</b> {check.note?.trim() || "ยังไม่ได้ระบุเหตุผล"}</p></article>)}</div>}</section>)}</div>
  </div>;
}

function CommitteeMemberSelect({ index, member, users, selectedIds, onSelect, onRemove }) {
  const [open, setOpen] = useState(false);
  const availableUsers = users.filter((user) => user.id === member?.userId || !selectedIds.has(user.id));

  useEffect(() => {
    const closeWhenClickAway = (event) => {
      if (!event.target.closest(`[data-committee-index="${index}"]`)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeWhenClickAway);
    return () => document.removeEventListener("pointerdown", closeWhenClickAway);
  }, [index]);

  return <div className="committee-row">
    <span className="committee-number">{index + 1}</span>
    <span className="committee-role">{index === 0 ? "ประธานกรรมการ" : "กรรมการ"}</span>
    <div className={`committee-select ${open ? "open" : ""}`} data-committee-index={index}>
      <button type="button" className="committee-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <span>{member ? <><strong>{member.name}</strong><small>{member.department || "ไม่ระบุหน่วยงาน"}</small></> : <em>เลือกรายชื่อผู้ใช้งาน</em>}</span><CaretDown size={18} />
      </button>
      {open && <div className="fiscal-menu committee-menu" role="listbox" aria-label={`เลือก${index === 0 ? "ประธานกรรมการ" : `กรรมการลำดับที่ ${index + 1}`}`}>{availableUsers.map((user) => <button type="button" role="option" aria-selected={member?.userId === user.id} className={member?.userId === user.id ? "selected" : ""} key={user.id} onClick={() => { onSelect({ userId: user.id, name: user.name, department: user.department || "" }); setOpen(false); }}><strong>{user.name}</strong><small>{user.department || "ไม่ระบุหน่วยงาน"}</small></button>)}</div>}
    </div>
    {member && <button type="button" className="committee-remove" onClick={onRemove} aria-label={`ลบ${index === 0 ? "ประธานกรรมการ" : `กรรมการลำดับที่ ${index + 1}`}`}><X size={17} /></button>}
  </div>;
}

function CommitteeSelectors({ title, members, setMembers, users }) {
  const selectedIds = new Set(members.map((member) => member.userId));
  const slots = [...members, null];
  return <section className="committee-field">
    <header><strong>{title}</strong><small>คนแรกเป็นประธานกรรมการ และระบบจะเพิ่มช่องถัดไปให้อัตโนมัติ</small></header>
    <div className="committee-list">{slots.map((member, index) => <CommitteeMemberSelect key={member?.userId ?? `blank-${index}`} index={index} member={member} users={users} selectedIds={selectedIds} onSelect={(selected) => setMembers((current) => index < current.length ? current.map((item, position) => position === index ? selected : item) : [...current, selected])} onRemove={() => setMembers((current) => current.filter((_, position) => position !== index))} />)}</div>
  </section>;
}

function CommitteeAppointmentStep({ committees, setCommittees, users }) {
  return <div className="committee-appointment-step">
    <div className="committee-appointment-heading"><h3>แต่งตั้งคณะกรรมการ</h3><p>เลือกผู้ปฏิบัติหน้าที่ในแต่ละคณะจากรายชื่อผู้ใช้งานของระบบ</p></div>
    <div className="committee-columns">
      <CommitteeSelectors title="คณะกรรมการพิจารณาผล" members={committees.consideration} setMembers={(updater) => setCommittees((current) => ({ ...current, consideration: typeof updater === "function" ? updater(current.consideration) : updater }))} users={users} />
      <CommitteeSelectors title="คณะกรรมการตรวจรับ" members={committees.receiving} setMembers={(updater) => setCommittees((current) => ({ ...current, receiving: typeof updater === "function" ? updater(current.receiving) : updater }))} users={users} />
    </div>
  </div>;
}

function PurchaseDialog({ purchase, mode, currentUser, purchases, userDirectory, initialStep = 1, onClose, onSave, onSaveDraft, onSendToProcurement, onMoveToConsideration, onMoveToReceiving, onSaveReceiptChecks, onSaveConsiderationChecks, onEditFromReceipt, onResumeReceipt }) {
  const isBatchView = mode === "batch-view";
  const isProcurementEdit = mode === "procurement-edit";
  const isProcurementSingleProcessing = mode === "procurement-single-processing";
  const isProcurementSingle = mode === "procurement-single" || isProcurementSingleProcessing;
  const isReceivingInspection = mode === "receiving-inspection";
  const isView = mode === "view" || isBatchView;
  const isApproval = mode === "review";
  const [operationType, setOperationType] = useState(purchase?.operationType ?? "การจัดซื้อ");
  const [title, setTitle] = useState(purchase?.title ?? "");
  const [note, setNote] = useState(purchase?.note ?? "");
  const [taxIncluded, setTaxIncluded] = useState(purchase?.taxIncluded ?? false);
  const [taxRate, setTaxRate] = useState(String(purchase?.taxRate ?? 7));
  const [overheadRate, setOverheadRate] = useState(String(purchase?.overheadRate ?? 0));
  const [purchaseStatus, setPurchaseStatus] = useState(purchase?.status ?? "รอหัวหน้างานตรวจสอบ");
  const [committees, setCommittees] = useState(() => ({ consideration: purchase?.committees?.consideration ?? [], receiving: purchase?.committees?.receiving ?? [] }));
  const [step, setStep] = useState(initialStep);
  const isReceiptRevisionStep = isProcurementSingleProcessing && purchase?.status === "รอตรวจรับ" && step === 5;
  const isReceiptStage = isReceivingInspection || isReceiptRevisionStep;
  const isConsiderationFlow = ["พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(purchase?.status) && (isProcurementEdit || isProcurementSingleProcessing);
  const considerationSupplierStep = isProcurementEdit ? 7 : 5;
  const considerationReviewStep = considerationSupplierStep + 1;
  const considerationSummaryStep = considerationReviewStep + 1;
  const isConsiderationSupplierStep = isConsiderationFlow && step === considerationSupplierStep;
  const isConsiderationReviewStep = isConsiderationFlow && step === considerationReviewStep;
  const isConsiderationSummaryStep = isConsiderationFlow && step === considerationSummaryStep;
  const [error, setError] = useState("");
  const initialBatchPeerIds = purchase?.approvalBatchId ? purchases.filter((candidate) => candidate.approvalBatchId === purchase.approvalBatchId && candidate.databaseId !== purchase.databaseId).map((candidate) => candidate.databaseId) : [];
  const [combinePurchaseIds, setCombinePurchaseIds] = useState(initialBatchPeerIds);
  const [documentHeadings, setDocumentHeadings] = useState(purchase?.documentHeadings ?? {});
  const [receiptChecks, setReceiptChecks] = useState(() => Object.fromEntries((purchase?.approvalBatchId ? purchases.filter((candidate) => candidate.approvalBatchId === purchase.approvalBatchId) : purchase ? [purchase] : []).map((candidate) => [candidate.databaseId, candidate.receiptChecks ?? {}])));
  const [considerationChecks, setConsiderationChecks] = useState(purchase?.considerationChecks ?? {});
  const [supplierNames, setSupplierNames] = useState(() => Array.from({ length: 5 }, (_, index) => purchase?.supplierNames?.[index] ?? ""));
  const [supplierOfferTypes, setSupplierOfferTypes] = useState(() => Array.from({ length: 5 }, (_, index) => purchase?.supplierOfferTypes?.[index] ?? []));
  const [considerationSupplierIndex, setConsiderationSupplierIndex] = useState(0);
  const effectiveSupplierNames = supplierNames.map((name) => name.trim()).filter(Boolean);
  const batchPurchases = purchase?.approvalBatchId ? purchases.filter((candidate) => candidate.approvalBatchId === purchase.approvalBatchId) : purchase ? [purchase] : [];
  const batchIsApproved = isApproval && batchPurchases.length > 0 && batchPurchases.every((candidate) => candidate.status !== "รอหัวหน้างานตรวจสอบ");
  const combineCandidates = (isApproval || isBatchView || isProcurementEdit || isReceivingInspection) ? purchases.filter((candidate) => candidate.databaseId !== purchase?.databaseId && (candidate.status === "รอหัวหน้างานตรวจสอบ" || candidate.approvalBatchId === purchase?.approvalBatchId)) : [];
  const blankItem = (overrides = {}) => ({ id: createLocalId(), name: "", specs: [""], price: "", quantity: "1", unit: "ชิ้น", materialType: "วัสดุโรงงาน", status: "รอ", image: "", link: "", ...overrides });
  const [items, setItems] = useState(() => purchase?.items?.length
    ? purchase.items.map((item) => ({ ...item, id: item.id || createLocalId() }))
    : [blankItem()]);
  const [undoHistory, setUndoHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);

  function editorSnapshot(itemValue = items) {
    return { operationType, title, note, taxIncluded, taxRate, overheadRate, purchaseStatus, committees, combinePurchaseIds, documentHeadings, receiptChecks, considerationChecks, supplierNames, supplierOfferTypes, items: itemValue };
  }

  function rememberEditorState(snapshot) {
    setUndoHistory((history) => [...history.slice(-99), snapshot]);
    setRedoHistory([]);
  }

  function updateItemsWithHistory(updater) {
    const next = typeof updater === "function" ? updater(items) : updater;
    if (next === items) return;
    rememberEditorState(editorSnapshot());
    setItems(next);
  }

  function updateEditorSetting(setter, value) {
    rememberEditorState(editorSnapshot());
    setter(value);
  }

  function restoreEditorSnapshot(snapshot) {
    setOperationType(snapshot.operationType);
    setTitle(snapshot.title);
    setNote(snapshot.note);
    setItems(snapshot.items);
    setTaxIncluded(snapshot.taxIncluded);
    setTaxRate(snapshot.taxRate);
    setOverheadRate(snapshot.overheadRate);
    setPurchaseStatus(snapshot.purchaseStatus);
    setCommittees(snapshot.committees);
    setCombinePurchaseIds(snapshot.combinePurchaseIds);
    setDocumentHeadings(snapshot.documentHeadings);
    setReceiptChecks(snapshot.receiptChecks);
    setConsiderationChecks(snapshot.considerationChecks);
    setSupplierNames(snapshot.supplierNames);
    setSupplierOfferTypes(snapshot.supplierOfferTypes);
  }

  function undoEditorChange() {
    if (!undoHistory.length) return;
    const previous = undoHistory.at(-1);
    setRedoHistory((history) => [...history.slice(-99), editorSnapshot()]);
    setUndoHistory((history) => history.slice(0, -1));
    restoreEditorSnapshot(previous);
  }

  function redoEditorChange() {
    if (!redoHistory.length) return;
    const next = redoHistory.at(-1);
    setUndoHistory((history) => [...history.slice(-99), editorSnapshot()]);
    setRedoHistory((history) => history.slice(0, -1));
    restoreEditorSnapshot(next);
  }

  function updateItem(index, key, value) {
    updateItemsWithHistory((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
  }

  function updateSpec(itemIndex, specIndex, value) {
    updateItemsWithHistory((current) => current.map((item, index) => {
      if (index !== itemIndex) return item;
      const specs = [...item.specs];
      if (specIndex >= specs.length) specs.push(value);
      else specs[specIndex] = value;
      if (specIndex === specs.length - 1 && value.trim()) specs.push("");
      return { ...item, specs };
    }));
  }

  function removeSpec(itemIndex, specIndex) {
    updateItemsWithHistory((current) => current.map((item, index) => index === itemIndex ? { ...item, specs: item.specs.length === 1 ? [""] : item.specs.filter((_, position) => position !== specIndex) } : item));
  }

  function pasteSpecs(event, itemIndex, specIndex) {
    const pastedText = event.clipboardData.getData("text/plain");
    if (!/[\r\n]/.test(pastedText)) return;
    event.preventDefault();

    const stripListNumber = (line) => line
      .replace(/^\s*\([0-9๐-๙]+(?:\.[0-9๐-๙]+)*\)\s*/, "")
      .replace(/^\s*[0-9๐-๙]+(?:\.[0-9๐-๙]+)*[.)\]:-]\s*/, "")
      .trim();
    const pastedLines = pastedText.split(/\r?\n/).map(stripListNumber).filter(Boolean);
    if (!pastedLines.length) return;

    const selectionStart = event.currentTarget.selectionStart ?? 0;
    const selectionEnd = event.currentTarget.selectionEnd ?? selectionStart;
    updateItemsWithHistory((current) => current.map((item, index) => {
      if (index !== itemIndex) return item;
      const currentSpec = item.specs[specIndex] ?? "";
      const insertedSpecs = pastedLines.map((line, lineIndex) => {
        const prefix = lineIndex === 0 ? currentSpec.slice(0, selectionStart) : "";
        const suffix = lineIndex === pastedLines.length - 1 ? currentSpec.slice(selectionEnd) : "";
        return `${prefix}${line}${suffix}`.trim();
      });
      const specs = [...item.specs.slice(0, specIndex), ...insertedSpecs, ...item.specs.slice(specIndex + 1)];
      if (specs.at(-1)?.trim()) specs.push("");
      return { ...item, specs };
    }));
  }

  function storeImage(index, file) {
    if (!file?.type?.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => updateItem(index, "image", reader.result);
    reader.readAsDataURL(file);
  }

  function pasteImage(event, index) {
    const imageFile = [...event.clipboardData.items].find((item) => item.type.startsWith("image/"))?.getAsFile();
    if (imageFile) { event.preventDefault(); storeImage(index, imageFile); }
  }

  function goNext() {
    if (!title.trim()) return setError("กรุณาระบุชื่อรายการจัดซื้อ");
    setError(""); setStep(2);
  }

  function exportRows() {
    const tax = taxIncluded ? (Number(taxRate) || 0) : 0;
    const allowance = Number(overheadRate) || 0;
    const factor = 1 + tax / 100 + allowance / 100;
    return items.map((item, index) => {
      const basePrice = Number(item.price) || 0;
      const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
      return {
        "ลำดับ": index + 1,
        "ชื่อรายการ": item.name,
        "สเปก / คุณสมบัติ": (item.specs ?? []).filter((spec) => spec.trim()).join("\n"),
        "ราคาดั้งเดิม/หน่วย": basePrice,
        "ภาษี (%)": tax,
        "ค่าเผื่อดำเนินการ (%)": allowance,
        "ราคาสุทธิ/หน่วย": Number((basePrice * factor).toFixed(2)),
        "จำนวน": quantity,
        "หน่วย": item.unit,
        "ราคารวมสุทธิ": Number((basePrice * quantity * factor).toFixed(2)),
        "ประเภทวัสดุ": item.materialType ?? "วัสดุโรงงาน",
        "สถานะ": item.status ?? "รอ",
        "รูป": item.image ? "มีรูปภาพ" : "",
        "ลิงก์": item.link,
      };
    });
  }

  async function imageAsPngDataUrl(source) {
    if (!source || /^data:image\/(png|jpeg);/i.test(source)) return source;
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext("2d").drawImage(image, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      };
      image.onerror = () => resolve("");
      image.src = source;
    });
  }

  async function exportWorkbook(target) {
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ระบบจัดซื้อจัดจ้าง";
    const worksheet = workbook.addWorksheet("รายการวัสดุ", { views: [{ state: "frozen", ySplit: 1 }] });
    const rows = exportRows();
    const headers = Object.keys(rows[0] ?? { "ลำดับ": "", "ชื่อรายการ": "", "สเปก / คุณสมบัติ": "", "ราคาดั้งเดิม/หน่วย": "", "ภาษี (%)": "", "ค่าเผื่อดำเนินการ (%)": "", "ราคาสุทธิ/หน่วย": "", "จำนวน": "", "หน่วย": "", "ราคารวมสุทธิ": "", "ประเภทวัสดุ": "", "สถานะ": "", "รูป": "", "ลิงก์": "" });
    worksheet.columns = headers.map((header, index) => ({ header, key: header, width: [8, 28, 55, 19, 12, 23, 18, 10, 12, 19, 18, 12, 18, 45][index] }));
    worksheet.getRow(1).height = 28;
    worksheet.getRow(1).eachCell((cell) => { cell.font = { name: "Sarabun", bold: true, color: { argb: "FFFFFFFF" } }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF087C84" } }; cell.alignment = { vertical: "middle", horizontal: "center" }; });
    rows.forEach((row, index) => {
      const excelRow = worksheet.addRow(row);
      excelRow.height = items[index]?.image ? 100 : 36;
      excelRow.eachCell((cell) => { cell.font = { name: "Sarabun", size: 11 }; cell.alignment = { vertical: "top", wrapText: true }; });
    });
    for (let index = 0; index < items.length; index += 1) {
      const dataUrl = await imageAsPngDataUrl(items[index].image);
      if (!dataUrl) continue;
      const isJpeg = /^data:image\/jpeg;/i.test(dataUrl);
      const imageId = workbook.addImage({ base64: dataUrl, extension: isJpeg ? "jpeg" : "png" });
      worksheet.addImage(imageId, { tl: { col: 12.08, row: index + 1.08 }, ext: { width: 120, height: 120 }, editAs: "oneCell" });
      worksheet.getCell(index + 2, 13).value = "";
    }
    worksheet.autoFilter = { from: "A1", to: "N1" };
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${purchase?.id ?? "รายการจัดซื้อ"}-${target === "sheets" ? "Google-Sheets" : "วัสดุ"}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const exportExcel = () => exportWorkbook("excel");
  const exportGoogleSheets = () => exportWorkbook("sheets");

  function purchasePayload(approve = isApproval) {
    if (!title.trim()) { setError("กรุณาระบุชื่อรายการจัดซื้อ"); return null; }
    if (!items.length || items.some((item) => !item.name.trim())) { setError("กรุณาระบุชื่อวัสดุให้ครบทุกแถว"); return null; }
    const cleanItems = items.map((item) => ({ ...item, quantity: Math.max(1, parseInt(item.quantity, 10) || 1), price: Number(item.price || 0).toFixed(2), materialType: ["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"].includes(item.materialType) ? item.materialType : "วัสดุโรงงาน", status: ["รอ", "อนุมัติ", "ทำเรื่อง", "ตรวจรับ"].includes(item.status) ? item.status : "รอ", specs: item.specs.filter((spec) => spec.trim()) }));
    const baseAmount = cleanItems.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const cleanTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
    const cleanOverheadRate = Math.min(100, Math.max(0, Number(overheadRate) || 0));
    const amount = (baseAmount + (taxIncluded ? baseAmount * cleanTaxRate / 100 : 0) + baseAmount * cleanOverheadRate / 100).toFixed(2);
    setError("");
    return { ...purchase, operationType, title, amount, note, items: cleanItems, documentHeadings, ...(isApproval ? { committees } : {}), taxIncluded, taxRate: cleanTaxRate, overheadRate: cleanOverheadRate, status: purchaseStatus, approve, combinePurchaseIds: approve ? combinePurchaseIds : [] };
  }

  async function submit(event) {
    event.preventDefault();
    if (isApproval) {
      if (step === 1) return goNext();
      if (step === 2) { setError(""); setStep(3); return; }
      if (step === 3) {
        if (!items.length || items.some((item) => !item.name.trim())) return setError("กรุณาระบุชื่อวัสดุให้ครบทุกแถว");
        setError(""); setStep(4); return;
      }
      if (step === 4) { setStep(5); return; }
      if (step === 5 && combinePurchaseIds.length) { setStep(6); return; }
      const payload = purchasePayload();
      if (payload) onSave?.(payload);
      return;
    }
    if (step === 1) return goNext();
    if (step === 2) {
      if (!items.length || items.some((item) => !item.name.trim())) return setError("กรุณาระบุชื่อวัสดุให้ครบทุกแถว");
      setError("");
      setStep(3);
      return;
    }
    if (step === 3 && (isApproval || isProcurementSingle || isProcurementEdit)) { setStep(4); return; }
    if (step === 4 && isProcurementSingleProcessing && purchase?.status === "รอตรวจรับ") { setStep(5); return; }
    if (step === 4 && isApproval && combinePurchaseIds.length) { setStep(5); return; }
    if (step === 4 && isProcurementEdit) { setStep(5); return; }
    if (step === 5 && isProcurementEdit) { setStep(6); return; }
    if (step === 4 && isBatchView) { setStep(5); return; }
    if (step === 5 && isBatchView) { setStep(6); return; }
    const payload = purchasePayload();
    if (payload) onSave?.(payload);
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <section className={`dialog purchase-dialog ${step >= 2 || isReceiptStage || isConsiderationSupplierStep || isConsiderationReviewStep || isConsiderationSummaryStep ? "items-dialog" : ""}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="dialog-header">
          <div>
            <p className="eyebrow">{isReceivingInspection ? `${purchase?.id} · ตรวจรับรายการวัสดุ` : `${purchase?.id ?? "รายการใหม่"} · ขั้นตอนที่ ${step} จาก ${isConsiderationFlow ? considerationSummaryStep : isProcurementSingleProcessing && purchase?.status === "รอตรวจรับ" ? 5 : isProcurementSingle ? 4 : isBatchView || isProcurementEdit ? 6 : isApproval && combinePurchaseIds.length ? 6 : isApproval ? 5 : 3}`}</p>
            <h2 id="dialog-title">{isReceiptStage ? "ตรวจรับรายการวัสดุ" : isConsiderationSupplierStep ? "ระบุผู้เสนอราคา" : isConsiderationReviewStep ? `พิจารณาคุณสมบัติ · ${effectiveSupplierNames[considerationSupplierIndex] ?? "บริษัท"}` : isConsiderationSummaryStep ? "สรุปผลการพิจารณา" : step === 1 ? (mode === "create" ? "สร้างรายการจัดซื้อ" : isView ? "รายละเอียดการจัดซื้อ" : "แก้ไขรายการจัดซื้อ") : isApproval && step === 2 ? "แต่งตั้งคณะกรรมการ" : step === (isApproval ? 3 : 2) ? "รายละเอียดวัสดุและรายการสินค้า" : step === (isApproval ? 4 : 3) ? "สรุปรายการจัดซื้อ" : step === 4 && isProcurementSingle ? "จัดทำแบบร่างเอกสารจัดซื้อ" : step === (isApproval ? 5 : 4) ? "รวมรายการเพื่ออนุมัติ" : step === (isApproval ? 6 : 5) ? "ตรวจสอบรายการรวมก่อนอนุมัติ" : "จัดทำแบบร่างเอกสารจัดซื้อ"}</h2>
          </div>
          <div className="dialog-header-actions">
            {!isView && <div className="history-actions" aria-label="ประวัติการแก้ไขในหน้าต่างนี้">
              <button type="button" className="history-button" onClick={undoEditorChange} disabled={!undoHistory.length} aria-label="ย้อนกลับการแก้ไข" title="ย้อนกลับการแก้ไข"><ArrowCounterClockwise size={20} /><span>ย้อนกลับ</span></button>
              <button type="button" className="history-button" onClick={redoEditorChange} disabled={!redoHistory.length} aria-label="ทำซ้ำการแก้ไข" title="ทำซ้ำการแก้ไข"><ArrowClockwise size={20} /><span>ทำซ้ำ</span></button>
            </div>}
            <button className="icon-button" onClick={onClose} aria-label="ปิด"><X size={22} /></button>
          </div>
        </header>
        {isView && <div className="read-only-note"><Eye size={18} /> รายการนี้สร้างโดย {purchase.requester} คุณจึงเปิดดูได้อย่างเดียว</div>}
        <form onSubmit={submit} onKeyDown={(event) => { if (event.key === "Enter" && event.target.tagName !== "TEXTAREA" && event.target.tagName !== "BUTTON") event.preventDefault(); }}>
          {error && <div className="form-error">{error}</div>}
          {isReceiptStage ? <ReceiptInspectionStep currentPurchase={purchase} candidates={combineCandidates} selectedIds={combinePurchaseIds} checks={receiptChecks} setChecks={(value) => updateEditorSetting(setReceiptChecks, value)} /> : isConsiderationSupplierStep ? <SupplierNamesStep names={supplierNames} setNames={(value) => updateEditorSetting(setSupplierNames, value)} /> : isConsiderationReviewStep ? <ConsiderationInspectionStep currentPurchase={purchase} candidates={combineCandidates} selectedIds={combinePurchaseIds} checks={considerationChecks} setChecks={(value) => updateEditorSetting(setConsiderationChecks, value)} supplierName={effectiveSupplierNames[considerationSupplierIndex]} supplierIndex={considerationSupplierIndex} offerTypes={supplierOfferTypes} setOfferTypes={(value) => updateEditorSetting(setSupplierOfferTypes, value)} /> : isConsiderationSummaryStep ? <ConsiderationSummaryStep currentPurchase={purchase} candidates={combineCandidates} selectedIds={combinePurchaseIds} checks={considerationChecks} supplierNames={effectiveSupplierNames} offerTypes={supplierOfferTypes} /> : step === 1 ? <div className="purchase-basic-fields">
          <label>
            ประเภทการดำเนินการ
            <select className="form-select" value={operationType} onChange={(event) => updateEditorSetting(setOperationType, event.target.value)} disabled={isView}>
              <option value="การจัดซื้อ">การจัดซื้อ</option>
              <option value="การจัดจ้าง">การจัดจ้าง</option>
              <option value="การจัดจ้างเพื่อสั่งผลิตชิ้นงาน">การจัดจ้างเพื่อสั่งผลิตชิ้นงาน</option>
            </select>
          </label>
          <label>
            ชื่อรายการจัดซื้อ
            <input value={title} onChange={(event) => updateEditorSetting(setTitle, event.target.value)} disabled={isView} placeholder="เช่น ซื้อวัสดุสำนักงาน" autoFocus={!isView} />
          </label>
          <label>ชื่อผู้จัดทำ<input value={purchase?.requester ?? currentUser.name} disabled /></label>
          <label>
            เหตุผลและความจำเป็น
            <textarea value={note} onChange={(event) => updateEditorSetting(setNote, event.target.value)} disabled={isView} placeholder="ระบุวัตถุประสงค์ของการจัดซื้อ" rows="4" />
          </label>
          {purchase && <div className="detail-strip"><span>วันที่สร้าง <strong>{purchase.date}</strong></span>{["supervisor", "admin", "administrative_officer"].includes(currentUser.role) && purchase.status !== "รอหัวหน้างานตรวจสอบ" ? <label className="purchase-status-control"><span>สถานะ</span><select value={purchaseStatus} onChange={(event) => updateEditorSetting(setPurchaseStatus, event.target.value)}><option value="รอหัวหน้างานตรวจสอบ">รอหัวหน้างานตรวจสอบ</option><option value="พร้อมนำไปซื้อ">พร้อมทำเรื่องจัดซื้อ</option><option value="อยู่ระหว่างพัสดุดำเนินการ">ส่งเรื่องเข้าพัสดุ</option><option value="พิจารณาผล">พิจารณาผล</option><option value="รอตรวจรับ">รอตรวจรับ</option><option value="ตรวจรับแล้ว">ตรวจรับแล้ว</option></select></label> : <span>สถานะ <Status value={purchase.status} /></span>}</div>}
          </div> : isApproval && step === 2 ? <CommitteeAppointmentStep committees={committees} setCommittees={(value) => updateEditorSetting(setCommittees, value)} users={userDirectory} /> : step === (isApproval ? 3 : 2) ? <ItemEditor items={items} isView={isView} taxIncluded={taxIncluded} setTaxIncluded={(value) => updateEditorSetting(setTaxIncluded, value)} taxRate={taxRate} setTaxRate={(value) => updateEditorSetting(setTaxRate, value)} overheadRate={overheadRate} setOverheadRate={(value) => updateEditorSetting(setOverheadRate, value)} updateItem={updateItem} updateSpec={updateSpec} pasteSpecs={pasteSpecs} removeSpec={removeSpec} setItems={updateItemsWithHistory} blankItem={blankItem} storeImage={storeImage} pasteImage={pasteImage} /> : step === (isApproval ? 4 : 3) ? <PurchaseSummary items={items} taxIncluded={taxIncluded} taxRate={taxRate} overheadRate={overheadRate} /> : (step === 6 && !isApproval) || (step === 4 && isProcurementSingle) ? <ProcurementDocumentStep currentPurchase={{ ...purchase, note }} editedItems={items} candidates={combineCandidates} selectedIds={combinePurchaseIds} headings={documentHeadings} setHeadings={(value) => updateEditorSetting(setDocumentHeadings, value)} /> : <CombinePurchaseStep currentPurchase={{ ...purchase, taxIncluded, taxRate, overheadRate }} editedItems={items} candidates={combineCandidates} selectedIds={combinePurchaseIds} setSelectedIds={(value) => updateEditorSetting(setCombinePurchaseIds, value)} preview={step === (isApproval ? 6 : 5)} readOnly={isBatchView} />}
          {isReceiptStage ? <footer className="dialog-actions"><div className="dialog-left-actions"><button type="button" className="button save-close" onClick={() => onSaveReceiptChecks?.(purchase, receiptChecks, false)}><FloppyDisk size={19} /> บันทึก</button></div><button type="button" className="button secondary" onClick={onClose}>ปิด</button><button type="button" className="button secondary" onClick={() => isReceiptRevisionStep ? setStep(4) : onEditFromReceipt?.(purchase)}><ArrowLeft size={18} /> ย้อนกลับไปแก้ไข</button><button type="button" className="button primary" onClick={() => onSaveReceiptChecks?.(purchase, receiptChecks, true)}><FloppyDisk size={19} /> บันทึกผลตรวจรับและปิด</button></footer> : isConsiderationSupplierStep ? <footer className="dialog-actions"><div className="dialog-left-actions"><button type="button" className="button save-close" onClick={() => onSaveConsiderationChecks?.(purchase, considerationChecks, false, supplierNames, supplierOfferTypes)}><FloppyDisk size={19} /> บันทึก</button></div><button type="button" className="button secondary" onClick={() => setStep(considerationSupplierStep - 1)}><ArrowLeft size={18} /> ย้อนกลับ</button><button type="button" className="button primary" onClick={async () => { if (!effectiveSupplierNames.length) return setError("กรุณาระบุชื่อห้างร้านหรือบริษัทอย่างน้อย 1 บริษัท"); setError(""); const entries = supplierNames.map((name, index) => ({ name: name.trim(), types: supplierOfferTypes[index] ?? [] })).filter(({ name }) => name); const compactNames = [...entries.map(({ name }) => name), ...Array(5 - entries.length).fill("")]; const compactOffers = [...entries.map(({ types }) => types), ...Array(5 - entries.length).fill(null).map(() => [])]; const saved = await onSaveConsiderationChecks?.(purchase, considerationChecks, false, compactNames, compactOffers); if (saved !== false) { setSupplierNames(compactNames); setSupplierOfferTypes(compactOffers); setConsiderationSupplierIndex(0); setStep(considerationReviewStep); } }}>ต่อไป <ArrowRight size={18} /></button></footer> : isConsiderationReviewStep ? <footer className="dialog-actions"><div className="dialog-left-actions"><button type="button" className="button save-close" onClick={() => onSaveConsiderationChecks?.(purchase, considerationChecks, false, supplierNames, supplierOfferTypes)}><FloppyDisk size={19} /> บันทึก</button></div><button type="button" className="button secondary" onClick={() => considerationSupplierIndex > 0 ? setConsiderationSupplierIndex((index) => index - 1) : setStep(considerationSupplierStep)}><ArrowLeft size={18} /> ย้อนกลับ</button><button type="button" className="button primary" onClick={async () => { if (!(supplierOfferTypes[considerationSupplierIndex] ?? []).length) return setError("กรุณาเลือกประเภทวัสดุที่บริษัทนี้เสนออย่างน้อย 1 ประเภท"); setError(""); const saved = await onSaveConsiderationChecks?.(purchase, considerationChecks, false, supplierNames, supplierOfferTypes); if (saved !== false) { if (considerationSupplierIndex < effectiveSupplierNames.length - 1) setConsiderationSupplierIndex((index) => index + 1); else setStep(considerationSummaryStep); } }}>ต่อไป <ArrowRight size={18} /></button></footer> : isConsiderationSummaryStep ? <footer className="dialog-actions"><div className="dialog-left-actions"><button type="button" className="button save-close" onClick={() => onSaveConsiderationChecks?.(purchase, considerationChecks, false, supplierNames, supplierOfferTypes)}><FloppyDisk size={19} /> บันทึก</button></div><button type="button" className="button secondary" onClick={() => { setConsiderationSupplierIndex(Math.max(0, effectiveSupplierNames.length - 1)); setStep(considerationReviewStep); }}><ArrowLeft size={18} /> ย้อนกลับ</button><button type="button" className="button primary" onClick={() => onSaveConsiderationChecks?.(purchase, considerationChecks, true, supplierNames, supplierOfferTypes)}><FloppyDisk size={19} /> บันทึกและปิด</button></footer> : <footer className="dialog-actions"><div className="dialog-left-actions">{!isView && mode !== "create" && purchase && <button type="button" className="button save-close" onClick={() => onSaveDraft?.(purchasePayload(false))}><FloppyDisk size={19} /> บันทึก</button>}{step === (isApproval ? 3 : 2) && <div className="export-actions"><button type="button" className="button secondary export-button excel" onClick={exportExcel}><FileXls size={20} /> Export Excel</button><button type="button" className="button secondary export-button sheets" onClick={exportGoogleSheets}><FileCsv size={20} /> Export Google Sheets</button></div>}{((step === 6 && !isApproval) || (step === 4 && isProcurementSingle)) && <button type="button" className="button save-close print-document-button" onClick={() => window.print()}><Printer size={19} /> พิมพ์ / บันทึกเป็น PDF</button>}</div><button type="button" className="button secondary" onClick={() => step > 1 ? setStep(step - 1) : onClose()}>{step > 1 ? <><ArrowLeft size={18} /> ย้อนกลับ</> : isView ? "ปิด" : "ยกเลิก"}</button>{step === 4 && isProcurementSingleProcessing ? purchase.status === "รอตรวจรับ" ? <button className="button primary" type="submit">ต่อไป <ArrowRight size={18} /></button> : purchase.status === "พิจารณาผล" ? <button type="button" className="button primary" onClick={() => setStep(considerationSupplierStep)}>ต่อไป <ArrowRight size={18} /></button> : <button type="button" className="button primary" onClick={() => onMoveToConsideration?.(purchase, purchasePayload(false))}><ClipboardText size={19} /> พิจารณาผล</button> : step === 4 && isProcurementSingle ? <button type="button" className="button primary" onClick={() => onSendToProcurement?.(purchase, purchasePayload(false))}><Package size={19} /> ส่งเรื่องเข้าพัสดุ</button> : step === 6 && isProcurementEdit ? purchase.status === "รอตรวจรับ" ? <button type="button" className="button primary" onClick={() => onResumeReceipt?.(purchase, purchasePayload(false))}><Package size={19} /> กลับไปตรวจรับ</button> : purchase.status === "พิจารณาผล" ? <button type="button" className="button primary" onClick={() => setStep(considerationSupplierStep)}>ต่อไป <ArrowRight size={18} /></button> : <button type="button" className="button primary" onClick={() => onMoveToConsideration?.(purchase, purchasePayload(false))}><ClipboardText size={19} /> พิจารณาผล</button> : step === 6 && isBatchView ? <button type="button" className="button primary" onClick={() => onSendToProcurement?.(purchase, purchasePayload(false))}><Package size={19} /> ส่งเรื่องเข้าพัสดุ</button> : isApproval && step === 6 && batchIsApproved ? <button type="button" className="button primary" onClick={onClose}><CheckCircle size={19} /> รายการจัดซื้อได้อนุมัติแล้ว</button> : step < 3 || (isProcurementSingle && step === 3) || isProcurementEdit || (isApproval && (step < 5 || (step === 5 && combinePurchaseIds.length > 0))) || (isBatchView && (step === 4 || step === 5)) ? <button className="button primary" type="submit">ต่อไป <ArrowRight size={18} /></button> : step === 6 && !isApproval ? null : !isView && <button className="button primary" type="submit">{isApproval ? "อนุมัติรายการจัดซื้อ" : "บันทึกรายการจัดซื้อ"}</button>}</footer>}
        </form>
      </section>
    </div>
  );
}

function UserDialog({ user, currentUser, onClose, onSave }) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState(user?.password ?? "");
  const [department, setDepartment] = useState(user?.department ?? "");
  const [role, setRole] = useState(user?.role ?? "engineer");
  const [error, setError] = useState("");
  const [undoHistory, setUndoHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);

  const snapshot = () => ({ name, email, password, department, role });
  const restore = (state) => { setName(state.name); setEmail(state.email); setPassword(state.password); setDepartment(state.department); setRole(state.role); };
  const change = (setter, value) => { setUndoHistory((history) => [...history.slice(-99), snapshot()]); setRedoHistory([]); setter(value); };
  const undo = () => { if (!undoHistory.length) return; const previous = undoHistory.at(-1); setRedoHistory((history) => [...history.slice(-99), snapshot()]); setUndoHistory((history) => history.slice(0, -1)); restore(previous); };
  const redo = () => { if (!redoHistory.length) return; const next = redoHistory.at(-1); setUndoHistory((history) => [...history.slice(-99), snapshot()]); setRedoHistory((history) => history.slice(0, -1)); restore(next); };

  function submit(event) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || (!user && !password.trim())) return setError("กรุณากรอกชื่อ อีเมล และรหัสผ่านให้ครบ");
    if (password && password.length < 8) return setError("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
    onSave({ ...user, name: name.trim(), email: email.trim().toLowerCase(), password, department: department.trim(), role, active: user?.active ?? true });
  }

  return <div className="dialog-backdrop" role="presentation">
    <section className="dialog user-dialog" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
      <header className="dialog-header"><div><p className="eyebrow">เฉพาะ Admin</p><h2>{user ? "แก้ไขบัญชีผู้ใช้งาน" : "เพิ่มผู้ใช้งาน"}</h2></div><div className="dialog-header-actions"><div className="history-actions" aria-label="ประวัติการแก้ไขบัญชี"><button type="button" className="history-button" onClick={undo} disabled={!undoHistory.length} aria-label="ย้อนกลับการแก้ไข" title="ย้อนกลับการแก้ไข"><ArrowCounterClockwise size={20} /><span>ย้อนกลับ</span></button><button type="button" className="history-button" onClick={redo} disabled={!redoHistory.length} aria-label="ทำซ้ำการแก้ไข" title="ทำซ้ำการแก้ไข"><ArrowClockwise size={20} /><span>ทำซ้ำ</span></button></div><button className="icon-button" onClick={onClose} aria-label="ปิด"><X size={22} /></button></div></header>
      <form onSubmit={submit}>
        {error && <div className="form-error">{error}</div>}
        <div className="form-grid"><label>ชื่อ-นามสกุล<input value={name} onChange={(e) => change(setName, e.target.value)} autoFocus /></label><div className="user-department-field"><span>หน่วยงาน</span><DepartmentSelect value={department} onChange={(value) => change(setDepartment, value)} /></div></div>
        <label>อีเมลสำหรับเข้าสู่ระบบ<input type="email" value={email} onChange={(e) => change(setEmail, e.target.value)} placeholder="name@organization.local" /></label>
        <label>{user ? "ตั้งรหัสผ่านใหม่ (เว้นว่างเพื่อใช้รหัสเดิม)" : "รหัสผ่านเริ่มต้น"}<input type="text" value={password} onChange={(e) => change(setPassword, e.target.value)} placeholder={user ? "ไม่เปลี่ยนรหัสผ่าน" : "อย่างน้อย 8 ตัวอักษร"} /></label>
        <fieldset className="role-picker"><legend>สิทธิ์การใช้งาน</legend><label><input type="radio" name="role" checked={role === "engineer"} onChange={() => change(setRole, "engineer")} /><span><User size={21} /><strong>วิศวกร/ช่างเทคนิค</strong><small>สร้างรายการและแก้ไขเฉพาะรายการของตนเอง</small></span></label><label><input type="radio" name="role" checked={role === "administrative_officer"} onChange={() => change(setRole, "administrative_officer")} /><span><UsersThree size={21} /><strong>เจ้าหน้าที่อำนวยการ</strong><small>ใช้สิทธิ์พื้นฐานระหว่างรอกำหนดขั้นตอนเพิ่มเติม</small></span></label><label><input type="radio" name="role" checked={role === "supervisor"} onChange={() => change(setRole, "supervisor")} /><span><CheckCircle size={21} /><strong>หัวหน้างาน</strong><small>ตรวจสอบ แก้ไข และอนุมัติรายการจัดซื้อ</small></span></label><label><input type="radio" name="role" checked={role === "admin"} onChange={() => change(setRole, "admin")} /><span><ShieldCheck size={21} /><strong>ผู้ดูแลระบบ (Admin)</strong><small>จัดการระบบ ผู้ใช้งาน และรายการทั้งหมด</small></span></label></fieldset>
        {user?.id === currentUser.id && <div className="read-only-note">คุณกำลังแก้ไขบัญชีที่ใช้งานอยู่</div>}
        <footer className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>ยกเลิก</button><button className="button primary" type="submit">บันทึกบัญชี</button></footer>
      </form>
    </section>
  </div>;
}

const departmentOptions = [
  "งานวิศวกรรม Mechatronics",
  "งานขึ้นรูปชิ้นงานความละเอียดสูง",
  "งานหอดูดาวแห่งชาติ",
  "ศูนย์ปฏิบัติการหอดูดาวและวิศวกรรม",
];

function DepartmentSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const closeWhenClickAway = (event) => {
      if (!event.target.closest(".department-select")) setOpen(false);
    };
    document.addEventListener("pointerdown", closeWhenClickAway);
    return () => document.removeEventListener("pointerdown", closeWhenClickAway);
  }, []);

  return <div className={`department-select ${open ? "open" : ""}`}>
    <button type="button" className="department-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}><span className={value ? "" : "placeholder"}>{value || "เลือกหน่วยงาน"}</span><CaretDown size={18} /></button>
    {open && <div className="fiscal-menu department-menu" role="listbox" aria-label="เลือกหน่วยงาน">{departmentOptions.map((option) => <button type="button" role="option" aria-selected={value === option} className={value === option ? "selected" : ""} key={option} onClick={() => { onChange(option); setOpen(false); }}>{option}</button>)}</div>}
  </div>;
}

function SettingsDialog({ currentUser, onClose, onSave }) {
  const isAdmin = currentUser.role === "admin";
  const [canSupervise, setCanSupervise] = useState(currentUser.canSupervise ?? currentUser.role === "supervisor");
  const [undoHistory, setUndoHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);
  const changeSupervision = (value) => { setUndoHistory((history) => [...history.slice(-99), canSupervise]); setRedoHistory([]); setCanSupervise(value); };
  const undo = () => { if (!undoHistory.length) return; const previous = undoHistory.at(-1); setRedoHistory((history) => [...history.slice(-99), canSupervise]); setUndoHistory((history) => history.slice(0, -1)); setCanSupervise(previous); };
  const redo = () => { if (!redoHistory.length) return; const next = redoHistory.at(-1); setUndoHistory((history) => [...history.slice(-99), canSupervise]); setRedoHistory((history) => history.slice(0, -1)); setCanSupervise(next); };
  return <div className="dialog-backdrop" role="presentation">
    <section className="dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title" onMouseDown={(event) => event.stopPropagation()}>
      <header className="dialog-header"><div><p className="eyebrow">การตั้งค่าบัญชี</p><h2 id="settings-title">สิทธิ์การใช้งานของฉัน</h2></div><div className="dialog-header-actions">{isAdmin && <div className="history-actions" aria-label="ประวัติการแก้ไขการตั้งค่า"><button type="button" className="history-button" onClick={undo} disabled={!undoHistory.length} aria-label="ย้อนกลับการแก้ไข" title="ย้อนกลับการแก้ไข"><ArrowCounterClockwise size={20} /><span>ย้อนกลับ</span></button><button type="button" className="history-button" onClick={redo} disabled={!redoHistory.length} aria-label="ทำซ้ำการแก้ไข" title="ทำซ้ำการแก้ไข"><ArrowClockwise size={20} /><span>ทำซ้ำ</span></button></div>}<button className="icon-button" onClick={onClose} aria-label="ปิด"><X size={22} /></button></div></header>
      <div className="settings-content">
        <div className="settings-identity"><img className="avatar" src="/assets/user-avatar.png" alt={currentUser.name} /><div><strong>{currentUser.name}</strong><span>{currentUser.email}</span></div></div>
        <div className="permission-list">
          <div className="permission-card fixed"><ShieldCheck size={24} /><div><strong>{roleLabel(currentUser.role)}</strong><span>สิทธิ์หลักของบัญชี กำหนดโดยผู้ดูแลระบบ</span></div><b>สิทธิ์หลัก</b></div>
          {isAdmin && <label className={`permission-card selectable ${canSupervise ? "selected" : ""}`}><CheckCircle size={24} /><div><strong>ทำหน้าที่หัวหน้างานเพิ่มเติม</strong><span>ตรวจสอบ แก้ไข และอนุมัติรายการที่รอหัวหน้างานตรวจสอบ</span></div><input type="checkbox" checked={canSupervise} onChange={(event) => changeSupervision(event.target.checked)} /></label>}
          {!isAdmin && <div className="settings-note">บัญชีนี้ใช้สิทธิ์หลักตามที่ Admin กำหนด และไม่สามารถเพิ่มสิทธิ์ให้ตนเองได้</div>}
        </div>
      </div>
      <footer className="dialog-actions settings-actions"><button type="button" className="button secondary" onClick={onClose}>ยกเลิก</button>{isAdmin && <button type="button" className="button primary" onClick={() => onSave(canSupervise)}>บันทึกการตั้งค่า</button>}</footer>
    </section>
  </div>;
}

function Login({ onLogin }) {
  const rememberedLogin = (() => { try { return JSON.parse(localStorage.getItem("procurement-remembered-login")) || {}; } catch { return {}; } })();
  const [email, setEmail] = useState(rememberedLogin.email ?? "");
  const [password, setPassword] = useState(rememberedLogin.password ?? "");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    try {
      const { user } = await api("/login", { method: "POST", body: JSON.stringify({ email, password }) });
      localStorage.setItem("procurement-remembered-login", JSON.stringify({ email: user.email, password }));
      setError(""); onLogin(user);
    } catch (error) { setError(error.message); }
  }

  return (
    <main className="login-page">
      <form className="login-panel" onSubmit={submit}>
        <div className="brand-mark"><ShoppingCart size={34} weight="light" /></div>
        <p className="eyebrow">องค์กรของเรา</p>
        <h1>ระบบจัดซื้อจัดจ้าง</h1>
        <p className="login-copy">เข้าสู่ระบบเพื่อสร้างและติดตามรายการจัดซื้อขององค์กร</p>
        {error && <div className="form-error">{error}</div>}
        <label>อีเมล<input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>รหัสผ่าน<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="button primary login-button" type="submit">เข้าสู่ระบบ</button>
        <p className="prototype-hint">ใช้บัญชีที่ Admin สร้างให้</p>
      </form>
    </main>
  );
}

function FirstAdminSetup({ onComplete }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password) return setError("กรุณากรอกข้อมูลให้ครบทุกช่อง");
    if (password.length < 8) return setError("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
    if (password !== confirmPassword) return setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const { user } = await api("/setup", { method: "POST", body: JSON.stringify({ name: name.trim(), email: normalizedEmail, password }) });
      localStorage.setItem("procurement-remembered-login", JSON.stringify({ email: normalizedEmail, password }));
      onComplete(user);
    } catch (requestError) { setError(requestError.message); }
  }

  return <main className="login-page setup-page">
    <form className="login-panel setup-panel" onSubmit={submit}>
      <div className="brand-mark"><ShieldCheck size={34} weight="light" /></div>
      <p className="eyebrow">เริ่มต้นใช้งานครั้งแรก</p>
      <h1>สร้างบัญชีผู้ดูแลระบบ</h1>
      <p className="login-copy">ระบบยังไม่มีบัญชีผู้ใช้งาน กรุณาสร้าง Admin คนแรกเพื่อเริ่มตั้งค่าระบบ</p>
      <div className="setup-security-note"><ShieldCheck size={20} /><span>บัญชีนี้จะได้รับสิทธิ์สูงสุด และใช้เพิ่มผู้ใช้งานหรือ Admin คนอื่นภายหลัง</span></div>
      {error && <div className="form-error">{error}</div>}
      <label>ชื่อ-นามสกุล<input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="ชื่อผู้ดูแลระบบ" /></label>
      <label>อีเมลสำหรับเข้าสู่ระบบ<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@organization.local" /></label>
      <div className="form-grid"><label>รหัสผ่าน<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="อย่างน้อย 8 ตัวอักษร" /></label><label>ยืนยันรหัสผ่าน<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="กรอกรหัสผ่านอีกครั้ง" /></label></div>
      <button className="button primary login-button" type="submit">สร้าง Admin และเข้าสู่ระบบ</button>
      <p className="setup-footnote">หน้าตั้งค่านี้จะไม่แสดงอีกเมื่อสร้างบัญชีแรกสำเร็จ</p>
    </form>
  </main>;
}

function UsersView({ users, query, setQuery, onAdd, onEdit, onToggle }) {
  const visible = users.filter((user) => `${user.name} ${user.email} ${user.department}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <div className="page-heading"><div><p className="eyebrow">สำหรับผู้ดูแลระบบ</p><h1>จัดการผู้ใช้งาน</h1><p className="heading-copy">ผู้ใช้งานสมัครเองไม่ได้ บัญชีทั้งหมดต้องสร้างโดย Admin</p></div><button className="button primary create-button" onClick={onAdd}><Plus size={24} /> เพิ่มผู้ใช้งาน</button></div>
    <div className="user-summary"><div><UsersThree size={25} /><span>บัญชีทั้งหมด<strong>{users.length}</strong></span></div><div><ShieldCheck size={25} /><span>ผู้ดูแลระบบ<strong>{users.filter((user) => user.role === "admin" && user.active).length}</strong></span></div><div><CheckCircle size={25} /><span>หัวหน้างาน<strong>{users.filter((user) => user.role === "supervisor" && user.active).length}</strong></span></div><div><User size={25} /><span>ผู้ปฏิบัติงาน<strong>{users.filter((user) => ["engineer", "administrative_officer"].includes(user.role) && user.active).length}</strong></span></div></div>
    <div className="toolbar user-toolbar"><label className="search"><MagnifyingGlass size={24} weight="light" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาชื่อ อีเมล หรือหน่วยงาน" /></label></div>
    <section className="users-table">
      <div className="users-row users-head"><span>ผู้ใช้งาน</span><span>หน่วยงาน</span><span>สิทธิ์</span><span>สถานะ</span><span>วันที่เพิ่ม</span><span>การดำเนินการ</span></div>
      {visible.map((user) => <div className="users-row" key={user.id}>
        <div className="user-identity"><span className="user-initial">{user.name.slice(0, 1)}</span><span><strong>{user.name}</strong><small>{user.email}</small></span></div>
        <span>{user.department || "—"}</span>
        <span className={`role-badge ${user.role}`} >{user.role === "admin" ? <ShieldCheck size={17} /> : user.role === "supervisor" ? <CheckCircle size={17} /> : <User size={17} />}{roleLabel(user.role)}</span>
        <span className={`account-status ${user.active ? "active" : "inactive"}`}><i />{user.active ? "ใช้งาน" : "ปิดใช้งาน"}</span>
        <span>{user.created}</span>
        <div className="user-actions"><button className="action-button" onClick={() => onEdit(user)}><NotePencil size={18} />แก้ไข</button><button className={`toggle-button ${user.active ? "danger" : "success"}`} onClick={() => onToggle(user)}>{user.active ? "ปิดบัญชี" : "เปิดบัญชี"}</button></div>
      </div>)}
      {!visible.length && <div className="empty"><UsersThree size={42} /><strong>ไม่พบผู้ใช้งาน</strong></div>}
    </section>
  </>;
}

function AuditLogView({ logs, loading }) {
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const visible = logs.filter((log) => `${log.documentNo || ""} ${log.userName} ${log.action} ${log.summary}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className="page-heading audit-heading"><div><p className="eyebrow">ตรวจสอบย้อนหลัง</p><h1>ประวัติการดำเนินการ</h1><p className="heading-copy">บันทึกการสร้าง แก้ไข อนุมัติ และเปลี่ยนสถานะเอกสาร โดยไม่สามารถแก้ไขหรือลบประวัติได้</p></div><div className="audit-total"><ClockCounterClockwise size={24} /><span>กิจกรรมล่าสุด<strong>{logs.length}</strong></span></div></div>
    <div className="toolbar audit-toolbar"><label className="search"><MagnifyingGlass size={24} weight="light" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาเลขที่เอกสาร ผู้ดำเนินการ หรือการกระทำ" /></label></div>
    <section className="audit-table">
      <div className="audit-row audit-head"><span>วันและเวลา</span><span>เลขที่เอกสาร</span><span>การดำเนินการ</span><span>ผู้ดำเนินการ</span><span>รายละเอียด</span></div>
      {visible.map((log) => <div className={`audit-entry ${expandedId === log.id ? "expanded" : ""}`} key={log.id}>
        <div className="audit-row">
          <span className="audit-time"><strong>{log.date}</strong><small>{log.time} น.</small></span>
          <span className="audit-document">{log.documentNo || "—"}</span>
          <span><b className="audit-action">{log.action}</b><small className="audit-summary">{log.summary}</small></span>
          <span className="audit-user"><User size={16} />{log.userName}</span>
          <button type="button" className="audit-detail-button" onClick={() => setExpandedId((current) => current === log.id ? null : log.id)}>{expandedId === log.id ? "ซ่อนรายละเอียด" : "ดูรายละเอียด"}<CaretDown size={15} /></button>
        </div>
        {expandedId === log.id && <div className="audit-detail-panel">
          <div><span>ประเภทข้อมูล</span><strong>{log.entityType === "purchase" ? "เอกสารจัดซื้อ" : log.entityType === "user" ? "บัญชีผู้ใช้งาน" : "ระบบ"}</strong></div>
          <div><span>การกระทำ</span><strong>{log.action}</strong></div>
          <div><span>เอกสารที่เกี่ยวข้อง</span><strong>{log.details?.documents?.map((document) => `${document.documentNo}${document.status ? ` (${document.status})` : ""}`).join(", ") || log.documentNo || "—"}</strong></div>
          <div><span>ข้อมูลสรุป</span><strong>{log.summary || "—"}</strong></div>
        </div>}
      </div>)}
      {loading && <div className="empty"><ClockCounterClockwise size={42} /><strong>กำลังโหลดประวัติ…</strong></div>}
      {!loading && !visible.length && <div className="empty"><ClockCounterClockwise size={42} /><strong>ไม่พบประวัติการดำเนินการ</strong><span>ลองเปลี่ยนคำค้นหา</span></div>}
    </section>
  </>;
}

export function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [userDirectory, setUserDirectory] = useState([]);
  const [purchases, setPurchases] = useState(initialPurchases);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ทั้งหมด");
  const [fiscalYear, setFiscalYear] = useState(() => currentThaiFiscalYear());
  const [activeView, setActiveView] = useState("all");
  const [dialog, setDialog] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [userDialog, setUserDialog] = useState(null);
  const [userQuery, setUserQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const bootstrap = await api("/bootstrap");
        setNeedsSetup(bootstrap.needsSetup);
        if (!bootstrap.needsSetup) {
          try {
            const { user } = await api("/me");
            setCurrentUser(user);
            const purchaseData = await api("/purchases");
            setPurchases(purchaseData.purchases);
            setUserDirectory((await api("/user-directory")).users);
            if (user.role === "admin") setUsers((await api("/users")).users);
          } catch { /* No active session; Login renders. */ }
        }
      } catch (error) { setToast(error.message); }
      finally { setLoading(false); }
    })();
  }, []);

  const visiblePurchases = useMemo(() => purchases.filter((item) => {
    const matchesQuery = `${item.id} ${item.title} ${item.requester}`.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = status === "ทั้งหมด" || item.status === status;
    const matchesFiscalYear = fiscalYear === "ทั้งหมด" || item.fiscalYear === Number(fiscalYear);
    const viewStatuses = viewConfig[activeView]?.statuses;
    const matchesView = !viewStatuses || viewStatuses.includes(item.status);
    return matchesQuery && matchesStatus && matchesFiscalYear && matchesView;
  }), [purchases, query, status, fiscalYear, activeView]);

  const groupedPurchases = useMemo(() => {
    const groups = [];
    const batchIndexes = new Map();
    visiblePurchases.forEach((purchase) => {
      if (!purchase.approvalBatchId) { groups.push({ id: `single-${purchase.databaseId}`, purchases: [purchase] }); return; }
      if (!batchIndexes.has(purchase.approvalBatchId)) {
        batchIndexes.set(purchase.approvalBatchId, groups.length);
        groups.push({ id: purchase.approvalBatchId, batchId: purchase.approvalBatchId, purchases: [] });
      }
      groups[batchIndexes.get(purchase.approvalBatchId)].purchases.push(purchase);
    });
    return groups;
  }, [visiblePurchases]);

  function openPurchaseDialog(nextDialog, viewedPurchases = [nextDialog.purchase]) {
    setDialog(nextDialog);
    viewedPurchases.filter(Boolean).forEach((viewedPurchase) => {
      api(`/purchases/${viewedPurchase.databaseId}/view`, { method: "POST" })
        .then(({ purchase: updatedPurchase }) => setPurchases((current) => current.map((item) => item.databaseId === updatedPurchase.databaseId ? updatedPurchase : item)))
        .catch(() => { /* Viewing remains available if analytics cannot be updated. */ });
    });
  }

  const purchaseTableStyle = { "--action-column-width": "210px" };

  function changeView(view) {
    setActiveView(view);
    setStatus("ทั้งหมด");
    setFiscalYear(currentThaiFiscalYear());
    setQuery("");
  }

  async function openAuditLogs() {
    setActiveView("audit");
    setAuditLoading(true);
    try { setAuditLogs((await api("/audit-logs?limit=500")).logs); }
    catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
    finally { setAuditLoading(false); }
  }

  async function savePurchase(updated) {
    try {
    if (dialog.mode === "create") {
      const { purchase } = await api("/purchases", { method: "POST", body: JSON.stringify(updated) });
      setPurchases([purchase, ...purchases]);
      setActiveView("review");
      setStatus("ทั้งหมด");
      setQuery("");
      setToast("สร้างรายการแล้ว และส่งไปรอหัวหน้างานตรวจสอบเรียบร้อย");
    } else {
      const { purchase, combinedPurchases = [] } = await api(`/purchases/${updated.databaseId}`, { method: "PUT", body: JSON.stringify(updated) });
      const updates = new Map([purchase, ...combinedPurchases].map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setToast(updated.approve ? "อนุมัติรายการแล้ว และส่งต่อให้เจ้าหน้าที่ดำเนินการซื้อ" : "บันทึกการแก้ไขแล้ว");
    }
    setDialog(null);
    window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function savePurchaseDraft(updated) {
    if (!updated) return;
    try {
      const { purchase, combinedPurchases = [] } = await api(`/purchases/${updated.databaseId}`, { method: "PUT", body: JSON.stringify({ ...updated, approve: false }) });
      const updates = new Map([purchase, ...combinedPurchases].map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog((current) => current ? { ...current, purchase: updates.get(current.purchase?.databaseId) ?? current.purchase } : current);
      setToast("บันทึกข้อมูลแล้ว");
      window.setTimeout(() => setToast(""), 2200);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function sendBatchToProcurement(purchase, payload) {
    try {
      if (payload) await api(`/purchases/${purchase.databaseId}`, { method: "PUT", body: JSON.stringify(payload) });
      const { purchases: updatedPurchases } = await api(`/purchases/${purchase.databaseId}/send-to-procurement`, { method: "POST" });
      const updates = new Map(updatedPurchases.map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog(null);
      setToast("ส่งเรื่องเข้าพัสดุเรียบร้อย");
      window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function moveBatchToReceiving(purchase, payload) {
    if (!payload) return;
    try {
      const { purchase: savedPurchase } = await api(`/purchases/${purchase.databaseId}`, { method: "PUT", body: JSON.stringify(payload) });
      const { purchases: updatedPurchases } = await api(`/purchases/${purchase.databaseId}/move-to-receiving`, { method: "POST" });
      const updates = new Map([savedPurchase, ...updatedPurchases].map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog(null);
      setToast("เปลี่ยนสถานะเป็นรอตรวจรับเรียบร้อย");
      window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function moveBatchToConsideration(purchase, payload) {
    if (!payload) return;
    try {
      const { purchase: savedPurchase } = await api(`/purchases/${purchase.databaseId}`, { method: "PUT", body: JSON.stringify(payload) });
      const { purchases: updatedPurchases } = await api(`/purchases/${purchase.databaseId}/move-to-consideration`, { method: "POST" });
      const updates = new Map([savedPurchase, ...updatedPurchases].map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog(null);
      setToast("เปลี่ยนสถานะเป็นพิจารณาผลเรียบร้อย");
      window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function saveReceiptChecks(purchase, checksByPurchase, closeAfterSave = true) {
    try {
      const { purchases: updatedPurchases } = await api(`/purchases/${purchase.databaseId}/receipt-checks`, { method: "PUT", body: JSON.stringify({ checksByPurchase }) });
      const updates = new Map(updatedPurchases.map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog((current) => closeAfterSave ? null : current ? { ...current, purchase: updates.get(current.purchase?.databaseId) ?? current.purchase } : current);
      setToast(closeAfterSave ? "บันทึกผลการตรวจรับเรียบร้อย" : "บันทึกข้อมูลแล้ว");
      window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function saveConsiderationChecks(purchase, checksByPurchase, closeAfterSave = true, supplierNames = purchase.supplierNames ?? [], supplierOfferTypes = purchase.supplierOfferTypes ?? []) {
    try {
      const supplierEntries = supplierNames.map((name, index) => ({ name: name.trim(), types: supplierOfferTypes[index] ?? [] })).filter(({ name }) => name);
      const { purchases: updatedPurchases } = await api(`/purchases/${purchase.databaseId}/consideration-checks`, { method: "PUT", body: JSON.stringify({ checksByPurchase, supplierNames: supplierEntries.map(({ name }) => name), supplierOfferTypes: supplierEntries.map(({ types }) => types) }) });
      const updates = new Map(updatedPurchases.map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog((current) => closeAfterSave ? null : current ? { ...current, purchase: updates.get(current.purchase?.databaseId) ?? current.purchase } : current);
      setToast(closeAfterSave ? "บันทึกผลการพิจารณาเรียบร้อย" : "บันทึกข้อมูลแล้ว");
      window.setTimeout(() => setToast(""), 2600);
      return true;
    } catch (error) {
      setToast(error.message);
      window.setTimeout(() => setToast(""), 3200);
      return false;
    }
  }

  async function resumeReceiptInspection(purchase, payload) {
    if (!payload) return;
    try {
      const { purchase: savedPurchase, combinedPurchases = [] } = await api(`/purchases/${purchase.databaseId}`, { method: "PUT", body: JSON.stringify(payload) });
      const updates = new Map([savedPurchase, ...combinedPurchases].map((item) => [item.databaseId, item]));
      setPurchases((items) => items.map((item) => updates.get(item.databaseId) ?? item));
      setDialog({ mode: "receiving-inspection", purchase: savedPurchase });
    } catch (error) {
      setToast(error.message);
      window.setTimeout(() => setToast(""), 3200);
    }
  }

  function editFromReceipt(purchase) {
    setDialog({
      mode: purchase.approvalBatchId ? "procurement-edit" : "procurement-single-processing",
      purchase,
      initialStep: purchase.approvalBatchId ? 6 : 4,
    });
  }

  async function saveUser(updated) {
    try {
    const result = updated.id
      ? await api(`/users/${updated.id}`, { method: "PUT", body: JSON.stringify(updated) })
      : await api("/users", { method: "POST", body: JSON.stringify(updated) });
    const nextUsers = updated.id ? users.map((item) => item.id === result.user.id ? result.user : item) : [...users, result.user];
    setUsers(nextUsers);
    setUserDirectory((current) => updated.id ? current.map((item) => item.id === result.user.id ? result.user : item).filter((item) => item.active) : result.user.active ? [...current, result.user] : current);
    if (result.user.id === currentUser.id) setCurrentUser(result.user);
    setUserDialog(null);
    setToast(updated.id ? "บันทึกข้อมูลบัญชีแล้ว" : "เพิ่มบัญชีผู้ใช้งานแล้ว");
    window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  async function toggleUser(user) {
    await saveUser({ ...user, active: !user.active, password: "" });
  }

  async function saveSettings(canSupervise) {
    try {
      const { user } = await api("/me/settings", { method: "PUT", body: JSON.stringify({ canSupervise }) });
      setCurrentUser(user);
      setUsers((current) => current.map((item) => item.id === user.id ? user : item));
      setSettingsOpen(false);
      setToast("บันทึกการตั้งค่าสิทธิ์แล้ว");
      window.setTimeout(() => setToast(""), 2600);
    } catch (error) { setToast(error.message); window.setTimeout(() => setToast(""), 3200); }
  }

  if (loading) return <main className="login-page"><div className="loading-state">กำลังเชื่อมต่อฐานข้อมูล…</div></main>;
  if (needsSetup) return <FirstAdminSetup onComplete={(admin) => { setUsers([admin]); setUserDirectory([admin]); setCurrentUser(admin); setNeedsSetup(false); setActiveView("all"); }} />;
  if (!currentUser) return <Login onLogin={async (user) => { setCurrentUser(user); setActiveView("all"); setPurchases((await api("/purchases")).purchases); setUserDirectory((await api("/user-directory")).users); if (user.role === "admin") setUsers((await api("/users")).users); }} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><ShoppingCart size={40} weight="light" /><div><strong>ระบบจัดซื้อจัดจ้าง</strong><span className="brand-organization">ศูนย์ปฏิบัติการหอดูดาวและวิศวกรรม</span></div></div>
        <nav aria-label="เมนูหลัก">
          {navItems.filter((item) => !item.adminOnly || currentUser.role === "admin").map(({ id, label, icon: Icon }) => (
            <button key={id} className={activeView === id ? "active" : ""} onClick={() => id === "create" ? setDialog({ mode: "create" }) : viewConfig[id] ? changeView(id) : setToast(`${label} จะพัฒนาในขั้นถัดไป`)}>
              <Icon size={24} weight="light" /><span>{label}</span>
              {viewConfig[id]?.statuses && <b className="nav-count">{purchases.filter((item) => viewConfig[id].statuses.includes(item.status)).length}</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className={activeView === "audit" ? "active" : ""} onClick={openAuditLogs}><ClockCounterClockwise size={24} weight="light" /><span>ประวัติการดำเนินการ</span></button>
          <button><Question size={24} weight="light" /><span>ช่วยเหลือ</span></button>
          <button onClick={() => setSettingsOpen(true)}><Gear size={24} weight="light" /><span>ตั้งค่า</span></button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <button className="notification" aria-label="การแจ้งเตือน"><Bell size={20} weight="light" /><span /></button>
          <div className="account-wrap">
            <button className="account" onClick={() => setAccountOpen((value) => !value)}>
              <img className="avatar" src="/assets/user-avatar.png" alt={currentUser.name} /><div><strong>{currentUser.name}</strong><span>{roleLabel(currentUser.role)}</span></div><CaretDown size={18} />
            </button>
            {accountOpen && <div className="account-menu"><button onClick={async () => { try { await api("/logout", { method: "POST" }); } finally { setCurrentUser(null); setUsers([]); setPurchases([]); setAccountOpen(false); } }}><SignOut size={18} /> ออกจากระบบ</button></div>}
          </div>
        </header>

        <main className="content">
          {activeView === "users" ? <UsersView users={users} query={userQuery} setQuery={setUserQuery} onAdd={() => setUserDialog({})} onEdit={(user) => setUserDialog({ user })} onToggle={toggleUser} /> : activeView === "audit" ? <AuditLogView logs={auditLogs} loading={auditLoading} /> : <>
          <div className="page-heading"><div><p className="eyebrow">{viewConfig[activeView].eyebrow}</p><h1>{viewConfig[activeView].title}</h1></div><button className="button primary create-button" onClick={() => setDialog({ mode: "create" })}><Plus size={24} /> สร้างรายการจัดซื้อ</button></div>
          <div className="toolbar">
            <label className="search"><MagnifyingGlass size={24} weight="light" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหาเลขที่เอกสาร, ชื่อรายการ, ผู้ขอซื้อ" /><span className="shortcut">⌘ K</span></label>
            <StatusFilter value={status} onChange={setStatus} />
            <FiscalYearFilter value={fiscalYear} onChange={setFiscalYear} />
          </div>

          <section className="purchase-table" aria-label="รายการจัดซื้อ" style={purchaseTableStyle}>
            <div className="table-row table-head"><span /><span>เลขที่เอกสาร</span><span>ชื่อรายการจัดซื้อ</span><span>ผู้ขอซื้อ</span><span>ยอดเงิน</span><span>วันที่สร้าง</span><span>สถานะ</span><span>การดำเนินการ</span></div>
            {groupedPurchases.map((group) => <div className={group.batchId ? "purchase-batch-group" : "purchase-single-group"} key={group.id}>
              {group.batchId && <button type="button" className="batch-overlay-action" disabled={!['supervisor', 'admin', 'administrative_officer'].includes(currentUser.role)} onClick={() => {
                const isProcurementBatch = currentUser.role === "administrative_officer" && group.purchases.every((item) => ["อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(item.status));
                const isReceivingBatch = group.purchases.every((item) => item.status === "รอตรวจรับ");
                const batchIsConsidering = group.purchases.every((item) => ["พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(item.status));
                openPurchaseDialog({ mode: isReceivingBatch ? "receiving-inspection" : isProcurementBatch ? "procurement-edit" : ['supervisor', 'admin'].includes(currentUser.role) ? "review" : "batch-view", purchase: group.purchases[0], initialStep: isProcurementBatch ? (batchIsConsidering ? 7 : 6) : ['supervisor', 'admin'].includes(currentUser.role) ? 5 : 5 }, group.purchases);
              }}><span className="batch-overlay-message">รายการจัดซื้อทั้ง {group.purchases.length} รายการนี้ถูกรวมเข้าด้วยกัน <u>{['supervisor', 'admin'].includes(currentUser.role) ? "(คลิกเพื่อแก้ไข)" : currentUser.role === 'administrative_officer' ? "(คลิกเพื่อตรวจสอบ)" : ""}</u></span><span className="batch-overlay-creator">ผู้สร้างเอกสาร: {[...new Set(group.purchases.map((item) => item.requester))].join(", ")}</span><strong className="batch-overlay-total">ยอดรวม {group.purchases.reduce((sum, item) => sum + (Number(item.amount) || 0), 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong></button>}
              {group.purchases.map((item) => {
              const mine = item.requester === currentUser.name;
              const isReadyCheck = activeView === "ready";
              const canProcessReady = currentUser.role === "administrative_officer" && isReadyCheck && ["พร้อมนำไปซื้อ", "อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(item.status);
              const canManageWorkflow = ["supervisor", "admin", "administrative_officer"].includes(currentUser.role) && ["พร้อมนำไปซื้อ", "อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน", "รอตรวจรับ", "ตรวจรับแล้ว"].includes(item.status);
              const canEdit = mine || currentUser.role === "admin" || canProcessReady || canManageWorkflow;
              const canReview = ["supervisor", "admin"].includes(currentUser.role) && ["รอหัวหน้างานตรวจสอบ", "พร้อมนำไปซื้อ"].includes(item.status);
              const verificationAction = canReview || isReadyCheck || (activeView === "all" && currentUser.role === "administrative_officer");
              return <div className="table-row" key={item.id}>
                <button className={`star ${mine ? "own" : Number(item.viewCount) >= 8 ? "popular" : ""}`} aria-label={mine ? "รายการของฉัน" : Number(item.viewCount) >= 8 ? `รายการนี้ถูกเปิดดู ${item.viewCount} ครั้ง` : "รายการจัดซื้อ"} title={mine ? "รายการของฉัน" : Number(item.viewCount) >= 8 ? `ถูกเปิดดู ${item.viewCount} ครั้ง` : "รายการจัดซื้อ"}><Star size={21} weight="fill" /></button>
                <div className="doc-id"><strong>{item.id}</strong><span><User size={15} /> {mine ? "ของฉัน" : item.requester}</span><small>ปีงบประมาณ {item.fiscalYear}</small></div>
                <div className="purchase-title">{item.title}<small>{item.note}</small></div>
                <span className="requester">{item.requester}</span>
                <strong className="purchase-amount">{(Number(item.amount) || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท</strong>
                <span className="date">{item.date}<small>{item.time} น.</small></span>
                <span><Status value={item.status} /></span>
                <div className="row-actions">{canReview ? <button className="action-button verify-action" onClick={() => openPurchaseDialog({ mode: "review", purchase: item })}><CheckCircle size={19} />ตรวจสอบความถูกต้อง</button> : <button className={`action-button ${verificationAction ? "verify-action" : ""}`} disabled={!canEdit} onClick={() => {
                  if (!canEdit) return;
                  const isSingleReadyFlow = currentUser.role === "administrative_officer" && item.status === "พร้อมนำไปซื้อ" && !item.approvalBatchId;
                  const isBatchProcurementEdit = currentUser.role === "administrative_officer" && ["อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(item.status) && item.approvalBatchId;
                  const isSingleProcurementEdit = currentUser.role === "administrative_officer" && ["อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(item.status) && !item.approvalBatchId;
                  const isConsidering = ["พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(item.status);
                  openPurchaseDialog({ mode: item.status === "รอตรวจรับ" ? "receiving-inspection" : isSingleReadyFlow ? "procurement-single" : isBatchProcurementEdit ? "procurement-edit" : isSingleProcurementEdit ? "procurement-single-processing" : "edit", purchase: item, initialStep: isBatchProcurementEdit ? (isConsidering ? 7 : 6) : isSingleProcurementEdit && isConsidering ? 5 : 1 });
                }}>{verificationAction ? <CheckCircle size={19} /> : <NotePencil size={19} />}{item.status === "รอตรวจรับ" ? "ตรวจรับ / แก้ไข" : verificationAction ? "ตรวจสอบความถูกต้อง" : "แก้ไข"}</button>}</div>
              </div>;
            })}</div>)}
            {visiblePurchases.length === 0 && <div className="empty"><Package size={42} weight="light" /><strong>{viewConfig[activeView].empty}</strong><span>ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะ</span></div>}
          </section>
          <footer className="pagination"><span>แสดง 1 - {visiblePurchases.length} จาก {visiblePurchases.length} รายการ</span><div><button disabled><CaretLeft /></button><button className="current">1</button><button>2</button><button>3</button><button><CaretRight /></button></div><label>แสดง<select defaultValue="10"><option>10</option><option>20</option></select>รายการ</label></footer>
          </>}
        </main>
        <footer className="statusbar"><span>วันนี้ 12 สิงหาคม 2569</span><span>09:30 น.</span><span className="system-ok"><i /> ระบบพร้อมใช้งาน</span></footer>
      </div>

      {dialog && <PurchaseDialog key={`${dialog.mode}-${dialog.purchase?.databaseId ?? "new"}-${dialog.initialStep ?? 1}`} purchase={dialog.purchase} mode={dialog.mode} currentUser={currentUser} purchases={purchases} userDirectory={userDirectory} initialStep={dialog.initialStep} onClose={() => setDialog(null)} onSave={savePurchase} onSaveDraft={savePurchaseDraft} onSendToProcurement={sendBatchToProcurement} onMoveToConsideration={moveBatchToConsideration} onMoveToReceiving={moveBatchToReceiving} onSaveReceiptChecks={saveReceiptChecks} onSaveConsiderationChecks={saveConsiderationChecks} onEditFromReceipt={editFromReceipt} onResumeReceipt={resumeReceiptInspection} />}
      {userDialog && <UserDialog user={userDialog.user} currentUser={currentUser} onClose={() => setUserDialog(null)} onSave={saveUser} />}
      {settingsOpen && <SettingsDialog currentUser={currentUser} onClose={() => setSettingsOpen(false)} onSave={saveSettings} />}
      {toast && <div className="toast"><CheckCircle size={20} weight="fill" />{toast}</div>}
    </div>
  );
}
