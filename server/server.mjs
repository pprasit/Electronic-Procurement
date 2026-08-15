import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import express from "express";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const line of fs.readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/)) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
const app = express();
app.use(express.json({ limit: "25mb" }));

const cookieName = "procurement_session";
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const parseCookies = (header = "") => Object.fromEntries(header.split(";").map((part) => part.trim().split("=")).filter(([key]) => key).map(([key, value]) => [key, decodeURIComponent(value || "")]));
const publicUser = (row) => ({ id: row.id, name: row.name, email: row.email, role: row.role, canSupervise: row.role === "supervisor" || (row.role === "admin" && row.can_supervise), department: row.department, active: row.active, created: new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric" }).format(row.created_at) });
const publicAuditLog = (row) => ({
  id: String(row.id),
  userId: row.user_id,
  userName: row.user_name,
  action: row.action,
  entityType: row.entity_type,
  entityId: row.entity_id,
  documentNo: row.document_no,
  summary: row.summary,
  details: row.details || {},
  date: new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" }).format(row.created_at),
  time: new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(row.created_at),
});

function auditActionFor(req) {
  const pathName = req.path;
  if (req.method === "POST" && pathName === "/api/setup") return "สร้างบัญชีผู้ดูแลระบบแรก";
  if (req.method === "POST" && pathName === "/api/login") return "เข้าสู่ระบบ";
  if (req.method === "POST" && pathName === "/api/logout") return "ออกจากระบบ";
  if (req.method === "PUT" && pathName === "/api/me/settings") return "แก้ไขสิทธิ์ส่วนบุคคล";
  if (req.method === "POST" && pathName === "/api/users") return "เพิ่มผู้ใช้งาน";
  if (req.method === "PUT" && /^\/api\/users\/[^/]+$/.test(pathName)) return "แก้ไขผู้ใช้งาน";
  if (req.method === "POST" && pathName === "/api/purchases") return "สร้างรายการจัดซื้อ";
  if (req.method === "POST" && /\/view$/.test(pathName)) return "เปิดดูเอกสาร";
  if (req.method === "POST" && /\/send-to-procurement$/.test(pathName)) return "ส่งเรื่องเข้าพัสดุ";
  if (req.method === "POST" && /\/move-to-consideration$/.test(pathName)) return "ส่งเข้าสู่การพิจารณาผล";
  if (req.method === "POST" && /\/move-to-receiving$/.test(pathName)) return "ส่งไปรอตรวจรับ";
  if (req.method === "PUT" && /\/receipt-checks$/.test(pathName)) return "บันทึกผลการตรวจรับ";
  if (req.method === "PUT" && /\/consideration-checks$/.test(pathName)) return "บันทึกผลการพิจารณา";
  if (req.method === "PUT" && /^\/api\/purchases\/[^/]+$/.test(pathName)) return req.body?.approve ? "อนุมัติรายการจัดซื้อ" : "แก้ไขรายการจัดซื้อ";
  return null;
}

function auditDetailsFor(req, responsePayload) {
  const documents = [responsePayload?.purchase, ...(responsePayload?.purchases || []), ...(responsePayload?.combinedPurchases || [])]
    .filter(Boolean)
    .map((purchase) => ({ id: purchase.databaseId, documentNo: purchase.id, title: purchase.title, status: purchase.status }));
  const uniqueDocuments = [...new Map(documents.map((document) => [document.id, document])).values()];
  const requestInfo = req.path.startsWith("/api/purchases") ? {
    title: typeof req.body?.title === "string" ? req.body.title : undefined,
    requestedStatus: req.body?.status,
    itemCount: Array.isArray(req.body?.items) ? req.body.items.length : undefined,
    combinedDocumentCount: Array.isArray(req.body?.combinePurchaseIds) ? req.body.combinePurchaseIds.length + 1 : undefined,
  } : req.path.startsWith("/api/users") ? {
    targetName: req.body?.name,
    targetEmail: req.body?.email,
    role: req.body?.role,
    active: req.body?.active,
  } : req.path === "/api/me/settings" ? { canSupervise: Boolean(req.body?.canSupervise) } : {};
  return { documents: uniqueDocuments, request: Object.fromEntries(Object.entries(requestInfo).filter(([, value]) => value !== undefined)) };
}

async function writeAuditLog({ user, action, entityType, entityId, documentNo, summary, details, ipAddress }) {
  try {
    await pool.query("INSERT INTO audit_logs(user_id,user_name,action,entity_type,entity_id,document_no,summary,details,ip_address) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [user?.id || null, user?.name || "ระบบ", action, entityType, entityId || null, documentNo || null, summary, JSON.stringify(details || {}), ipAddress || null]);
  } catch (error) { console.error("Unable to write audit log", error); }
}

app.use((req, res, next) => {
  const action = auditActionFor(req);
  if (!action) return next();
  let responsePayload;
  const sendJson = res.json.bind(res);
  res.json = (payload) => { responsePayload = payload; return sendJson(payload); };
  res.on("finish", () => {
    if (res.statusCode < 200 || res.statusCode >= 300 || !req.user) return;
    const details = auditDetailsFor(req, responsePayload);
    const primaryDocument = details.documents[0];
    const entityType = req.path.startsWith("/api/purchases") ? "purchase" : req.path.startsWith("/api/users") || req.path === "/api/me/settings" ? "user" : "system";
    const responseUser = responsePayload?.user;
    const entityId = primaryDocument?.id || responseUser?.id || req.path.match(/^\/api\/(?:purchases|users)\/([^/]+)/)?.[1];
    const documentNo = primaryDocument?.documentNo || null;
    const summary = primaryDocument ? `${action} ${primaryDocument.documentNo}${primaryDocument.title ? ` · ${primaryDocument.title}` : ""}` : responseUser ? `${action} ${responseUser.name}` : action;
    void writeAuditLog({ user: req.user, action, entityType, entityId, documentNo, summary, details, ipAddress: String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim() });
  });
  next();
});

async function migrate() {
  await pool.query(fs.readFileSync(path.join(root, "server/schema.sql"), "utf8"));
  await pool.query("DELETE FROM sessions WHERE expires_at <= now()");
}

async function authenticate(req, res, next) {
  const token = parseCookies(req.headers.cookie)[cookieName];
  if (!token) return res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
  const { rows } = await pool.query(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active=true`, [sha256(token)]);
  if (!rows[0]) return res.status(401).json({ error: "Session หมดอายุ กรุณาเข้าสู่ระบบใหม่" });
  req.user = rows[0]; next();
}

function adminOnly(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "เฉพาะผู้ดูแลระบบ" });
  next();
}

async function createSession(userId, res) {
  const token = crypto.randomBytes(32).toString("base64url");
  const days = Number(process.env.SESSION_DAYS || 30);
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+($3||' days')::interval)", [sha256(token), userId, days]);
  res.setHeader("Set-Cookie", `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}`);
}

app.get("/api/bootstrap", async (_req, res) => {
  const { rows } = await pool.query("SELECT count(*)::int AS count FROM users");
  res.json({ needsSetup: rows[0].count === 0 });
});

app.post("/api/setup", async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("LOCK TABLE users IN EXCLUSIVE MODE");
    const count = await client.query("SELECT count(*)::int AS count FROM users");
    if (count.rows[0].count) { await client.query("ROLLBACK"); return res.status(409).json({ error: "ระบบมีบัญชีแรกแล้ว" }); }
    const { name, email, password } = req.body;
    if (!name?.trim() || !email?.trim() || !password || password.length < 8) { await client.query("ROLLBACK"); return res.status(400).json({ error: "ข้อมูลไม่ครบหรือรหัสผ่านสั้นกว่า 8 ตัวอักษร" }); }
    const inserted = await client.query("INSERT INTO users(name,email,password_hash,role,department) VALUES($1,lower($2),$3,'admin','บริหาร') RETURNING *", [name.trim(), email.trim(), await bcrypt.hash(password, 12)]);
    await client.query("COMMIT");
    await createSession(inserted.rows[0].id, res);
    req.user = inserted.rows[0];
    res.status(201).json({ user: publicUser(inserted.rows[0]) });
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
});

app.post("/api/login", async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE email=lower($1)", [req.body.email || ""]);
  const user = rows[0];
  if (!user || !await bcrypt.compare(req.body.password || "", user.password_hash)) return res.status(401).json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" });
  if (!user.active) return res.status(403).json({ error: "บัญชีถูกปิดใช้งาน" });
  await createSession(user.id, res);
  req.user = user;
  res.json({ user: publicUser(user) });
});

app.post("/api/logout", authenticate, async (req, res) => {
  const token = parseCookies(req.headers.cookie)[cookieName];
  await pool.query("DELETE FROM sessions WHERE token_hash=$1", [sha256(token)]);
  res.setHeader("Set-Cookie", `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  res.status(204).end();
});

app.get("/api/me", authenticate, (req, res) => res.json({ user: publicUser(req.user) }));
app.get("/api/audit-logs", authenticate, async (req, res) => {
  const query = String(req.query.q || "").trim();
  const action = String(req.query.action || "").trim();
  const limit = Math.min(1000, Math.max(1, Number(req.query.limit) || 500));
  const values = [];
  const conditions = [];
  if (query) {
    values.push(`%${query}%`);
    conditions.push(`(document_no ILIKE $${values.length} OR user_name ILIKE $${values.length} OR action ILIKE $${values.length} OR summary ILIKE $${values.length})`);
  }
  if (action) { values.push(action); conditions.push(`action=$${values.length}`); }
  values.push(limit);
  const { rows } = await pool.query(`SELECT * FROM audit_logs${conditions.length ? ` WHERE ${conditions.join(" AND ")}` : ""} ORDER BY created_at DESC,id DESC LIMIT $${values.length}`, values);
  res.json({ logs: rows.map(publicAuditLog) });
});
app.put("/api/me/settings", authenticate, async (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "สิทธิ์เพิ่มเติมนี้กำหนดได้เฉพาะ Admin" });
  const { rows } = await pool.query("UPDATE users SET can_supervise=$1,updated_at=now() WHERE id=$2 RETURNING *", [Boolean(req.body.canSupervise), req.user.id]);
  res.json({ user: publicUser(rows[0]) });
});
app.get("/api/users", authenticate, adminOnly, async (_req, res) => { const { rows } = await pool.query("SELECT * FROM users ORDER BY created_at,id"); res.json({ users: rows.map(publicUser) }); });
app.get("/api/user-directory", authenticate, async (_req, res) => {
  const { rows } = await pool.query("SELECT id,name,department FROM users WHERE active=true ORDER BY name,id");
  res.json({ users: rows });
});

app.post("/api/users", authenticate, adminOnly, async (req, res) => {
  const { name, email, password, role, department = "" } = req.body;
  if (!name?.trim() || !email?.trim() || !password || password.length < 8 || !["admin", "supervisor", "engineer", "administrative_officer"].includes(role)) return res.status(400).json({ error: "ข้อมูลบัญชีไม่ถูกต้อง" });
  try {
    const { rows } = await pool.query("INSERT INTO users(name,email,password_hash,role,department) VALUES($1,lower($2),$3,$4,$5) RETURNING *", [name.trim(), email.trim(), await bcrypt.hash(password, 12), role, department.trim()]);
    res.status(201).json({ user: publicUser(rows[0]) });
  } catch (error) { if (error.code === "23505") return res.status(409).json({ error: "อีเมลนี้มีบัญชีอยู่แล้ว" }); throw error; }
});

app.put("/api/users/:id", authenticate, adminOnly, async (req, res) => {
  const { name, email, password, role, department = "", active = true } = req.body;
  if (!name?.trim() || !email?.trim() || !["admin", "supervisor", "engineer", "administrative_officer"].includes(role)) return res.status(400).json({ error: "ข้อมูลบัญชีไม่ถูกต้อง" });
  if (req.params.id === req.user.id && !active) return res.status(400).json({ error: "ปิดบัญชีที่กำลังใช้งานไม่ได้" });
  const activeAdmins = await pool.query("SELECT count(*)::int AS count FROM users WHERE role='admin' AND active=true AND id<>$1", [req.params.id]);
  if (activeAdmins.rows[0].count === 0 && (!active || role !== "admin")) return res.status(400).json({ error: "ระบบต้องมี Admin อย่างน้อย 1 คน" });
  const passwordClause = password ? ", password_hash=$6" : "";
  const values = [name.trim(), email.trim(), role, department.trim(), active];
  if (password) values.push(await bcrypt.hash(password, 12));
  values.push(req.params.id);
  const { rows } = await pool.query(`UPDATE users SET name=$1,email=lower($2),role=$3,department=$4,active=$5${passwordClause},updated_at=now() WHERE id=$${values.length} RETURNING *`, values);
  if (!rows[0]) return res.status(404).json({ error: "ไม่พบบัญชี" });
  res.json({ user: publicUser(rows[0]) });
});

const purchaseSelect = `SELECT p.*,u.name AS requester FROM purchases p JOIN users u ON u.id=p.created_by`;
const itemStatuses = new Set(["รอ", "อนุมัติ", "ทำเรื่อง", "ตรวจรับ"]);
const materialTypes = new Set(["วัสดุโรงงาน", "วัสดุอิเล็ก", "วัสดุคอม"]);
const normalizeItems = (items) => items.map((item) => ({ ...item, materialType: materialTypes.has(item.materialType) ? item.materialType : "วัสดุโรงงาน", status: itemStatuses.has(item.status) ? item.status : "รอ" }));
const fiscalYearFor = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", year: "numeric", month: "numeric" }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(({ type }) => type !== "literal").map(({ type, value }) => [type, Number(value)]));
  return values.year + 543 + (values.month >= 10 ? 1 : 0);
};
const publicPurchase = (row) => ({ id: row.document_no, databaseId: row.id, approvalBatchId: row.approval_batch_id, fiscalYear: row.fiscal_year, operationType: row.operation_type, title: row.title, requester: row.requester, creatorId: row.created_by, date: new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" }).format(row.created_at), time: new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(row.created_at), status: row.status, amount: Number(row.amount).toFixed(2), viewCount: Number(row.view_count || 0), note: row.note, items: row.items, documentHeadings: row.document_headings || {}, receiptChecks: row.receipt_checks || {}, considerationChecks: row.consideration_checks || {}, supplierNames: row.supplier_names || [], supplierOfferTypes: row.supplier_offer_types || [], committees: row.committee && !Array.isArray(row.committee) ? row.committee : { consideration: [], receiving: [] }, taxIncluded: row.tax_included, taxRate: Number(row.tax_rate), overheadRate: Number(row.overhead_rate) });
app.get("/api/purchases", authenticate, async (_req, res) => { const { rows } = await pool.query(`${purchaseSelect} ORDER BY p.created_at DESC`); res.json({ purchases: rows.map(publicPurchase) }); });

app.post("/api/purchases/:id/view", authenticate, async (req, res) => {
  const updated = await pool.query("UPDATE purchases SET view_count=view_count+1 WHERE id=$1 RETURNING id", [req.params.id]);
  if (!updated.rows[0]) return res.status(404).json({ error: "ไม่พบรายการ" });
  const { rows } = await pool.query(`${purchaseSelect} WHERE p.id=$1`, [req.params.id]);
  res.json({ purchase: publicPurchase(rows[0]) });
});

app.post("/api/purchases/:id/send-to-procurement", authenticate, async (req, res) => {
  if (!["admin", "supervisor", "administrative_officer"].includes(req.user.role)) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์ส่งเรื่องเข้าพัสดุ" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id,approval_batch_id FROM purchases WHERE id=$1 FOR UPDATE", [req.params.id]);
    const purchase = existing.rows[0];
    if (!purchase) throw Object.assign(new Error("ไม่พบรายการ"), { statusCode: 404 });
    const locked = purchase.approval_batch_id
      ? await client.query("SELECT id,status FROM purchases WHERE approval_batch_id=$1 FOR UPDATE", [purchase.approval_batch_id])
      : await client.query("SELECT id,status FROM purchases WHERE id=$1 FOR UPDATE", [purchase.id]);
    if (!locked.rows.length || locked.rows.some((row) => !["พร้อมนำไปซื้อ", "อยู่ระหว่างพัสดุดำเนินการ"].includes(row.status))) {
      throw Object.assign(new Error("บางรายการไม่อยู่ในขั้นตอนที่ส่งเรื่องเข้าพัสดุได้"), { statusCode: 409 });
    }

    if (purchase.approval_batch_id) await client.query("UPDATE purchases SET status='อยู่ระหว่างพัสดุดำเนินการ',updated_at=now() WHERE approval_batch_id=$1", [purchase.approval_batch_id]);
    else await client.query("UPDATE purchases SET status='อยู่ระหว่างพัสดุดำเนินการ',updated_at=now() WHERE id=$1", [purchase.id]);
    const updated = purchase.approval_batch_id
      ? await client.query(`${purchaseSelect} WHERE p.approval_batch_id=$1 ORDER BY p.created_at DESC`, [purchase.approval_batch_id])
      : await client.query(`${purchaseSelect} WHERE p.id=$1`, [purchase.id]);
    await client.query("COMMIT");
    res.json({ purchases: updated.rows.map(publicPurchase) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  } finally {
    client.release();
  }
});

app.post("/api/purchases/:id/move-to-consideration", authenticate, async (req, res) => {
  if (!["admin", "supervisor", "administrative_officer"].includes(req.user.role)) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์เปลี่ยนเป็นสถานะพิจารณาผล" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id,approval_batch_id FROM purchases WHERE id=$1 FOR UPDATE", [req.params.id]);
    const purchase = existing.rows[0];
    if (!purchase) throw Object.assign(new Error("ไม่พบรายการ"), { statusCode: 404 });
    const locked = purchase.approval_batch_id
      ? await client.query("SELECT id,status FROM purchases WHERE approval_batch_id=$1 FOR UPDATE", [purchase.approval_batch_id])
      : await client.query("SELECT id,status FROM purchases WHERE id=$1 FOR UPDATE", [purchase.id]);
    if (!locked.rows.length || locked.rows.some((row) => !["อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล"].includes(row.status))) {
      throw Object.assign(new Error("บางรายการไม่อยู่ในขั้นตอนที่เปลี่ยนเป็นพิจารณาผลได้"), { statusCode: 409 });
    }
    if (purchase.approval_batch_id) await client.query("UPDATE purchases SET status='พิจารณาผล',updated_at=now() WHERE approval_batch_id=$1", [purchase.approval_batch_id]);
    else await client.query("UPDATE purchases SET status='พิจารณาผล',updated_at=now() WHERE id=$1", [purchase.id]);
    const updated = purchase.approval_batch_id
      ? await client.query(`${purchaseSelect} WHERE p.approval_batch_id=$1 ORDER BY p.created_at DESC`, [purchase.approval_batch_id])
      : await client.query(`${purchaseSelect} WHERE p.id=$1`, [purchase.id]);
    await client.query("COMMIT");
    res.json({ purchases: updated.rows.map(publicPurchase) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  } finally {
    client.release();
  }
});

app.post("/api/purchases/:id/move-to-receiving", authenticate, async (req, res) => {
  if (!["admin", "supervisor", "administrative_officer"].includes(req.user.role)) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์เปลี่ยนเป็นสถานะรอตรวจรับ" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id,approval_batch_id FROM purchases WHERE id=$1 FOR UPDATE", [req.params.id]);
    const purchase = existing.rows[0];
    if (!purchase) throw Object.assign(new Error("ไม่พบรายการ"), { statusCode: 404 });
    const locked = purchase.approval_batch_id
      ? await client.query("SELECT id,status FROM purchases WHERE approval_batch_id=$1 FOR UPDATE", [purchase.approval_batch_id])
      : await client.query("SELECT id,status FROM purchases WHERE id=$1 FOR UPDATE", [purchase.id]);
    if (!locked.rows.length || locked.rows.some((row) => !["พิจารณาผล", "รอตรวจรับ"].includes(row.status))) {
      throw Object.assign(new Error("บางรายการไม่อยู่ในขั้นตอนที่เปลี่ยนเป็นรอตรวจรับได้"), { statusCode: 409 });
    }
    if (purchase.approval_batch_id) await client.query("UPDATE purchases SET status='รอตรวจรับ',updated_at=now() WHERE approval_batch_id=$1", [purchase.approval_batch_id]);
    else await client.query("UPDATE purchases SET status='รอตรวจรับ',updated_at=now() WHERE id=$1", [purchase.id]);
    const updated = purchase.approval_batch_id
      ? await client.query(`${purchaseSelect} WHERE p.approval_batch_id=$1 ORDER BY p.created_at DESC`, [purchase.approval_batch_id])
      : await client.query(`${purchaseSelect} WHERE p.id=$1`, [purchase.id]);
    await client.query("COMMIT");
    res.json({ purchases: updated.rows.map(publicPurchase) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  } finally {
    client.release();
  }
});

app.put("/api/purchases/:id/receipt-checks", authenticate, async (req, res) => {
  if (!["admin", "supervisor", "administrative_officer"].includes(req.user.role)) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์บันทึกผลการตรวจรับ" });
  const checksByPurchase = req.body?.checksByPurchase;
  if (!checksByPurchase || Array.isArray(checksByPurchase) || typeof checksByPurchase !== "object") return res.status(400).json({ error: "ข้อมูลผลการตรวจรับไม่ถูกต้อง" });
  const allowedResults = new Set(["pending", "pass", "fail"]);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id,approval_batch_id,status FROM purchases WHERE id=$1 FOR UPDATE", [req.params.id]);
    const purchase = existing.rows[0];
    if (!purchase) throw Object.assign(new Error("ไม่พบรายการ"), { statusCode: 404 });
    if (purchase.status !== "รอตรวจรับ") throw Object.assign(new Error("รายการนี้ไม่อยู่ในสถานะรอตรวจรับ"), { statusCode: 409 });
    const batchRows = purchase.approval_batch_id
      ? await client.query("SELECT id,status FROM purchases WHERE approval_batch_id=$1 FOR UPDATE", [purchase.approval_batch_id])
      : { rows: [purchase] };
    if (batchRows.rows.some((row) => row.status !== "รอตรวจรับ")) throw Object.assign(new Error("บางรายการในชุดไม่ได้อยู่ในสถานะรอตรวจรับ"), { statusCode: 409 });
    const batchIds = new Set(batchRows.rows.map((row) => row.id));
    for (const [purchaseId, itemChecks] of Object.entries(checksByPurchase)) {
      if (!batchIds.has(purchaseId) || !itemChecks || Array.isArray(itemChecks) || typeof itemChecks !== "object") continue;
      for (const check of Object.values(itemChecks)) {
        if (!check || !allowedResults.has(check.item) || !Array.isArray(check.specs) || check.specs.some((result) => !allowedResults.has(result))) {
          throw Object.assign(new Error("ค่าผลการตรวจรับไม่ถูกต้อง"), { statusCode: 400 });
        }
      }
      await client.query("UPDATE purchases SET receipt_checks=$1,updated_at=now() WHERE id=$2", [JSON.stringify(itemChecks), purchaseId]);
    }
    const updated = purchase.approval_batch_id
      ? await client.query(`${purchaseSelect} WHERE p.approval_batch_id=$1 ORDER BY p.created_at`, [purchase.approval_batch_id])
      : await client.query(`${purchaseSelect} WHERE p.id=$1`, [purchase.id]);
    await client.query("COMMIT");
    res.json({ purchases: updated.rows.map(publicPurchase) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  } finally {
    client.release();
  }
});

app.put("/api/purchases/:id/consideration-checks", authenticate, async (req, res) => {
  if (!["admin", "supervisor", "administrative_officer"].includes(req.user.role)) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์บันทึกผลการพิจารณา" });
  const checksByPurchase = req.body?.checksByPurchase;
  const supplierNames = req.body?.supplierNames;
  const supplierOfferTypes = req.body?.supplierOfferTypes;
  if (!checksByPurchase || Array.isArray(checksByPurchase) || typeof checksByPurchase !== "object") return res.status(400).json({ error: "ข้อมูลผลการพิจารณาไม่ถูกต้อง" });
  if (!Array.isArray(supplierNames) || supplierNames.length > 5 || supplierNames.some((name) => typeof name !== "string" || name.length > 300)) return res.status(400).json({ error: "รายชื่อห้างร้านหรือบริษัทไม่ถูกต้อง" });
  if (!Array.isArray(supplierOfferTypes) || supplierOfferTypes.length > 5 || supplierOfferTypes.some((types) => !Array.isArray(types) || types.some((type) => !materialTypes.has(type)))) return res.status(400).json({ error: "ประเภทวัสดุที่บริษัทเสนอไม่ถูกต้อง" });
  const allowedResults = new Set(["pending", "pass", "fail"]);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id,approval_batch_id,status FROM purchases WHERE id=$1 FOR UPDATE", [req.params.id]);
    const purchase = existing.rows[0];
    if (!purchase) throw Object.assign(new Error("ไม่พบรายการ"), { statusCode: 404 });
    if (!["พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(purchase.status)) throw Object.assign(new Error("รายการนี้ไม่อยู่ในสถานะพิจารณาผล"), { statusCode: 409 });
    const batchRows = purchase.approval_batch_id
      ? await client.query("SELECT id,status FROM purchases WHERE approval_batch_id=$1 FOR UPDATE", [purchase.approval_batch_id])
      : { rows: [purchase] };
    if (batchRows.rows.some((row) => !["พิจารณาผล", "พิจารณาผลไม่ผ่าน"].includes(row.status))) throw Object.assign(new Error("บางรายการในชุดไม่ได้อยู่ในสถานะพิจารณาผล"), { statusCode: 409 });
    const batchIds = new Set(batchRows.rows.map((row) => row.id));
    const cleanSupplierNames = supplierNames.map((name) => name.trim()).filter(Boolean);
    let hasFailedResult = false;
    for (const supplierChecks of Object.values(checksByPurchase)) {
      if (!supplierChecks || Array.isArray(supplierChecks) || typeof supplierChecks !== "object") throw Object.assign(new Error("ค่าผลการพิจารณาไม่ถูกต้อง"), { statusCode: 400 });
      for (const [purchaseId, itemChecks] of Object.entries(supplierChecks)) {
        if (!batchIds.has(purchaseId) || !itemChecks || Array.isArray(itemChecks) || typeof itemChecks !== "object") continue;
        for (const check of Object.values(itemChecks)) {
          if (!check || !allowedResults.has(check.item) || !Array.isArray(check.specs) || check.specs.some((result) => !allowedResults.has(result)) || typeof (check.note ?? "") !== "string" || (check.note ?? "").length > 5000) {
            throw Object.assign(new Error("ค่าผลการพิจารณาไม่ถูกต้อง"), { statusCode: 400 });
          }
          if (check.item === "fail" || check.specs.some((result) => result === "fail")) hasFailedResult = true;
        }
      }
    }
    const nextStatus = hasFailedResult ? "พิจารณาผลไม่ผ่าน" : "พิจารณาผล";
    await client.query("UPDATE purchases SET consideration_checks=$1,supplier_names=$2,supplier_offer_types=$3,status=$4,updated_at=now() WHERE id = ANY($5::uuid[])", [JSON.stringify(checksByPurchase), JSON.stringify(cleanSupplierNames), JSON.stringify(supplierOfferTypes.slice(0, cleanSupplierNames.length)), nextStatus, [...batchIds]]);
    const updated = purchase.approval_batch_id
      ? await client.query(`${purchaseSelect} WHERE p.approval_batch_id=$1 ORDER BY p.created_at`, [purchase.approval_batch_id])
      : await client.query(`${purchaseSelect} WHERE p.id=$1`, [purchase.id]);
    await client.query("COMMIT");
    res.json({ purchases: updated.rows.map(publicPurchase) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  } finally {
    client.release();
  }
});

app.post("/api/purchases", authenticate, async (req, res) => {
  const { operationType = "การจัดซื้อ", title, note = "", items = [], taxIncluded = false, taxRate = 7, overheadRate = 0 } = req.body;
  if (!["การจัดซื้อ", "การจัดจ้าง", "การจัดจ้างเพื่อสั่งผลิตชิ้นงาน"].includes(operationType) || !title?.trim() || !Array.isArray(items) || items.some((item) => !item.name?.trim())) return res.status(400).json({ error: "ข้อมูลรายการจัดซื้อไม่ครบ" });
  const normalizedItems = normalizeItems(items);
  const baseAmount = normalizedItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
  const safeTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
  const safeOverheadRate = Math.min(100, Math.max(0, Number(overheadRate) || 0));
  const amount = baseAmount + (taxIncluded ? baseAmount * safeTaxRate / 100 : 0) + baseAmount * safeOverheadRate / 100;
  const fiscalYear = fiscalYearFor();
  const sequence = await pool.query("SELECT coalesce(max(substring(document_no from '[0-9]+$')::int),0)+1 AS next FROM purchases WHERE document_no LIKE $1", [`PR-${new Date().getFullYear()}-%`]);
  const documentNo = `PR-${new Date().getFullYear()}-${String(sequence.rows[0].next).padStart(4, "0")}`;
  const { rows } = await pool.query("INSERT INTO purchases(document_no,operation_type,title,note,status,amount,items,created_by,tax_included,tax_rate,overhead_rate,fiscal_year) VALUES($1,$2,$3,$4,'รอหัวหน้างานตรวจสอบ',$5,$6,$7,$8,$9,$10,$11) RETURNING *", [documentNo, operationType, title.trim(), note, amount, JSON.stringify(normalizedItems), req.user.id, Boolean(taxIncluded), safeTaxRate, safeOverheadRate, fiscalYear]);
  rows[0].requester = req.user.name;
  res.status(201).json({ purchase: publicPurchase(rows[0]) });
});

app.put("/api/purchases/:id", authenticate, async (req, res) => {
  const existing = await pool.query(`${purchaseSelect} WHERE p.id=$1`, [req.params.id]);
  if (!existing.rows[0]) return res.status(404).json({ error: "ไม่พบรายการ" });
  const mayProcessReadyPurchase = req.user.role === "administrative_officer" && ["พร้อมนำไปซื้อ", "อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน", "รอตรวจรับ"].includes(existing.rows[0].status);
  if (!["admin", "supervisor"].includes(req.user.role) && existing.rows[0].created_by !== req.user.id && !mayProcessReadyPurchase) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์แก้ไขรายการในขั้นตอนปัจจุบัน" });
  const { operationType = "การจัดซื้อ", title, note = "", items = [], documentHeadings = {}, taxIncluded = false, taxRate = 7, overheadRate = 0, approve = false, combinePurchaseIds = [], status: requestedStatus } = req.body;
  const mayApprove = ["supervisor", "admin"].includes(req.user.role);
  const mayChangeWorkflowStatus = ["supervisor", "admin", "administrative_officer"].includes(req.user.role);
  const workflowStatuses = ["รอหัวหน้างานตรวจสอบ", "พร้อมนำไปซื้อ", "อยู่ระหว่างพัสดุดำเนินการ", "พิจารณาผล", "พิจารณาผลไม่ผ่าน", "รอตรวจรับ", "ตรวจรับแล้ว"];
  if (approve && !mayApprove) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์หัวหน้างานสำหรับอนุมัติ" });
  if (approve && !["รอหัวหน้างานตรวจสอบ", "พร้อมนำไปซื้อ"].includes(existing.rows[0].status)) return res.status(400).json({ error: "รายการนี้ไม่อยู่ในขั้นตอนตรวจสอบหรือจัดชุดอนุมัติ" });
  if (requestedStatus !== undefined && requestedStatus !== existing.rows[0].status) {
    if (!mayChangeWorkflowStatus) return res.status(403).json({ error: "บัญชีนี้ไม่มีสิทธิ์เปลี่ยนสถานะรายการจัดซื้อ" });
    if (!workflowStatuses.includes(requestedStatus)) return res.status(400).json({ error: "ไม่สามารถเปลี่ยนเป็นสถานะที่เลือกได้" });
  }
  if (!Array.isArray(combinePurchaseIds)) return res.status(400).json({ error: "รายการที่นำมารวมไม่ถูกต้อง" });
  if (!documentHeadings || Array.isArray(documentHeadings) || typeof documentHeadings !== "object") return res.status(400).json({ error: "ข้อมูลส่วนหัวเอกสารไม่ถูกต้อง" });
  let committees = existing.rows[0].committee && !Array.isArray(existing.rows[0].committee) ? existing.rows[0].committee : { consideration: [], receiving: [] };
  if (req.body.committees !== undefined) {
    if (!["admin", "supervisor"].includes(req.user.role)) return res.status(403).json({ error: "เฉพาะผู้ดูแลระบบหรือหัวหน้างานเท่านั้นที่กำหนดคณะกรรมการได้" });
    const requestedCommittees = req.body.committees;
    if (!requestedCommittees || Array.isArray(requestedCommittees) || typeof requestedCommittees !== "object") return res.status(400).json({ error: "ข้อมูลคณะกรรมการไม่ถูกต้อง" });
    const considerationIds = [...new Set((Array.isArray(requestedCommittees.consideration) ? requestedCommittees.consideration : []).map((member) => String(member?.userId || "")).filter(Boolean))];
    const receivingIds = [...new Set((Array.isArray(requestedCommittees.receiving) ? requestedCommittees.receiving : []).map((member) => String(member?.userId || "")).filter(Boolean))];
    if (considerationIds.length > 20 || receivingIds.length > 20) return res.status(400).json({ error: "กำหนดคณะกรรมการได้ชุดละไม่เกิน 20 คน" });
    const committeeIds = [...new Set([...considerationIds, ...receivingIds])];
    const directory = committeeIds.length ? await pool.query("SELECT id,name,department FROM users WHERE active=true AND id=ANY($1::uuid[])", [committeeIds]) : { rows: [] };
    const directoryById = new Map(directory.rows.map((member) => [member.id, member]));
    if (directory.rows.length !== committeeIds.length) return res.status(400).json({ error: "มีรายชื่อคณะกรรมการที่ไม่พร้อมใช้งาน" });
    const snapshot = (ids) => ids.map((userId) => ({ userId, name: directoryById.get(userId).name, department: directoryById.get(userId).department }));
    committees = { consideration: snapshot(considerationIds), receiving: snapshot(receivingIds) };
  }
  if (!["การจัดซื้อ", "การจัดจ้าง", "การจัดจ้างเพื่อสั่งผลิตชิ้นงาน"].includes(operationType)) return res.status(400).json({ error: "ประเภทการดำเนินการไม่ถูกต้อง" });
  const normalizedItems = normalizeItems(items).map((item) => approve && item.status === "รอ" ? { ...item, status: "อนุมัติ" } : item);
  const baseAmount = normalizedItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
  const safeTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0));
  const safeOverheadRate = Math.min(100, Math.max(0, Number(overheadRate) || 0));
  const amount = baseAmount + (taxIncluded ? baseAmount * safeTaxRate / 100 : 0) + baseAmount * safeOverheadRate / 100;
  const nextStatus = approve && existing.rows[0].status === "รอหัวหน้างานตรวจสอบ" ? "พร้อมนำไปซื้อ" : (requestedStatus && workflowStatuses.includes(requestedStatus) ? requestedStatus : existing.rows[0].status);
  const selectedIds = [...new Set(combinePurchaseIds)].filter((id) => id !== req.params.id);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let combinedRows = [];
    let batchId = existing.rows[0].approval_batch_id;
    let previousBatchIds = [];
    if (approve) {
      const selected = selectedIds.length ? await client.query(`${purchaseSelect} WHERE p.id=ANY($1::uuid[]) FOR UPDATE OF p`, [selectedIds]) : { rows: [] };
      const mergeableStatuses = new Set(["รอหัวหน้างานตรวจสอบ", "พร้อมนำไปซื้อ", "อยู่ระหว่างพัสดุดำเนินการ"]);
      if (selected.rows.length !== selectedIds.length || selected.rows.some((row) => !mergeableStatuses.has(row.status))) throw Object.assign(new Error("บางรายการที่เลือกไม่อยู่ในขั้นตอนที่สามารถรวมรายการได้แล้ว"), { statusCode: 409 });
      if (existing.rows[0].approval_batch_id) {
        previousBatchIds = (await client.query("SELECT id FROM purchases WHERE approval_batch_id=$1", [existing.rows[0].approval_batch_id])).rows.map((row) => row.id);
        await client.query("UPDATE purchases SET approval_batch_id=NULL,updated_at=now() WHERE approval_batch_id=$1", [existing.rows[0].approval_batch_id]);
      }
      batchId = selectedIds.length ? crypto.randomUUID() : null;
      for (const selectedPurchase of selected.rows) {
        const approvedItems = normalizeItems(selectedPurchase.items).map((item) => item.status === "รอ" ? { ...item, status: "อนุมัติ" } : item);
        await client.query("UPDATE purchases SET items=$1,status='พร้อมนำไปซื้อ',approval_batch_id=$2,updated_at=now() WHERE id=$3", [JSON.stringify(approvedItems), batchId, selectedPurchase.id]);
      }
    }
    const { rows } = await client.query("UPDATE purchases SET operation_type=$1,title=$2,note=$3,items=$4,amount=$5,tax_included=$6,tax_rate=$7,overhead_rate=$8,status=$9,approval_batch_id=$10,document_headings=$11,committee=$12,updated_at=now() WHERE id=$13 RETURNING *", [operationType, title.trim(), note, JSON.stringify(normalizedItems), amount, Boolean(taxIncluded), safeTaxRate, safeOverheadRate, nextStatus, batchId, JSON.stringify(documentHeadings), JSON.stringify(committees), req.params.id]);
    rows[0].requester = existing.rows[0].requester;
    if (approve) {
      const affectedIds = [...new Set([...selectedIds, ...previousBatchIds])];
      if (affectedIds.length) combinedRows = (await client.query(`${purchaseSelect} WHERE p.id=ANY($1::uuid[])`, [affectedIds])).rows;
    }
    await client.query("COMMIT");
    res.json({ purchase: publicPurchase(rows[0]), combinedPurchases: combinedRows.map(publicPurchase) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  } finally { client.release(); }
});

app.use((error, _req, res, _next) => { console.error(error); res.status(500).json({ error: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" }); });

await migrate();
app.listen(Number(process.env.API_PORT || 4174), "127.0.0.1", () => console.log(`Procurement API listening on ${process.env.API_PORT || 4174}`));
