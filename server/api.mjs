const publicFields = "code, created_at, departure, return_date, hikers, status";
const pageSize = 25;
const maxBytes = 16384;
const reply = (data, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff" }
});
const error = (message, status = 400) => reply({ error:message }, status);

function validDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
function name(s) {
  if (typeof s !== "string" || s.length > 100 || !/\p{L}/u.test(s) || /[<>\p{Cc}]/u.test(s)) return "";
  return s.trim().replace(/\s+/g, " ");
}
function phone(s) {
  if (typeof s !== "string" || s.length > 24) return "";
  const digits = s.replace(/[\s()-]/g,"").replace(/^0/,"62").replace(/^\+/,"");
  return /^[1-9]\d{8,14}$/.test(digits) ? digits : "";
}
function validate(data) {
  const { departure, return_date, members, consent, requestId } = data;
  if (typeof requestId !== "string" || !/^[a-f0-9]{32}$/.test(requestId)) return null;
  if (!validDate(departure) || !validDate(return_date) || return_date < departure) return null;
  if (!Array.isArray(members) || members.length >= 50 || consent !== true) return null;
  const normalized = {
    leader:name(data.leader), city:name(data.city), phone:phone(data.phone),
    emergency:name(data.emergency), emergencyPhone:phone(data.emergencyPhone),
    members:members.map(name), consent
  };
  if (Object.values(normalized).some(value => !value) || normalized.members.some(n => !n)) return null;
  if (normalized.phone === normalized.emergencyPhone) return null;
  return normalized;
}

// Only provide registration paperwork after verifying the code and the leader's phone.
function supplies(value) {
  if (!value || value.provisions !== true || value.bag !== true || value.takeBack !== true) return null;
  const { bottles, wrappers, cans, other } = value;
  if (![bottles,wrappers,cans,other].every(n => Number.isInteger(n) && n >= 0 && n <= 9999)) return null;
  return { provisions:true, bag:true, takeBack:true, bottles, wrappers, cans, other };
}

async function responseFor(db, row, withSteps) {
  const { details, ...summary } = row;
  if (!withSteps || !["pending","approved"].includes(row.status)) return summary;
  const saved = await db.get("SELECT checklist,method FROM registration_steps WHERE code=?",row.code);
  const method = saved?.method || null;
  summary.steps = { checklist:saved ? JSON.parse(saved.checklist) : null, method };
  if (method === "offline") {
    const { leader, city, members } = JSON.parse(details);
    summary.steps.letter = { leader, city, members };
  }
  return summary;
}

async function updateSteps(db, row, data, action) {
  if (!["pending","approved"].includes(row.status)) return error("Pengajuan ini tidak aktif.",409);
  if (action === "logistics") {
    const checklist = supplies(data.checklist);
    if (!checklist) return error("Periksa semua logistik dan jumlah kemasan rombongan.");
    const changed = await db.run(
      `INSERT INTO registration_steps(code,checklist)
       SELECT code,? FROM registrations WHERE code=? AND status IN ('pending','approved')
       ON CONFLICT(code) DO UPDATE SET checklist=excluded.checklist WHERE registration_steps.method IS NULL`,
      JSON.stringify(checklist),row.code
    );
    if (!changed) return error("Pengajuan telah diproses. Silakan cek status terbaru.",409);
  } else {
    if (!["online","offline"].includes(data.method)) return error("Pilih pembayaran online atau offline.");
    const changed = await db.run(
      `UPDATE registration_steps SET method=?
       WHERE code=? AND code IN (SELECT code FROM registrations WHERE code=? AND status IN ('pending','approved'))`,
      data.method,row.code,row.code
    );
    if (!changed) return error("Selesaikan pemeriksaan logistik terlebih dahulu.",409);
  }
  return reply(await responseFor(db,row,true));
}

async function register(db, data) {
  const details = validate(data);
  if (!details) return error("Periksa tanggal, nama, nomor telepon, anggota, dan persetujuan.");
  const { departure, return_date, requestId } = data;
  const serialized = JSON.stringify(details);
  const now = new Date();
  const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Jakarta"}).format(now);
  // An interrupted submission can be retried with the same ID, including after midnight.
  if (departure >= today) {
    const bytes = crypto.getRandomValues(new Uint8Array(10));
    const code = "BTK-" + Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("").toUpperCase().match(/.{4}/g).join("-");
    await db.run(
      "INSERT INTO registrations (code,request_id,created_at,departure,return_date,hikers,details) VALUES (?,?,?,?,?,?,?) ON CONFLICT(request_id) DO NOTHING",
      code,requestId,now.toISOString(),departure,return_date,details.members.length+1,serialized
    );
  }
  const row = await db.get("SELECT " + publicFields + ",details FROM registrations WHERE request_id=?", requestId);
  if (!row) return error("Tanggal naik sudah berlalu menurut waktu WIB.");
  if (row.details !== serialized || row.departure !== departure || row.return_date !== return_date) {
    return error("Data pada permintaan sebelumnya berbeda. Periksa pendaftaran sebelumnya sebelum mengirim lagi.",409);
  }
  return reply(await responseFor(db,row,data.withSteps === true),201);
}

async function lookup(db, data, action) {
  const code = typeof data.code === "string" ? data.code.trim().toUpperCase() : "";
  const row = await db.get("SELECT " + publicFields + ",details FROM registrations WHERE code=?",code);
  if (!row || JSON.parse(row.details).phone !== phone(data.phone)) {
    return error("Kode pendaftaran atau nomor ketua tidak cocok.",404);
  }
  if (action === "logistics" || action === "payment") return updateSteps(db,row,data,action);
  if (action === "cancel") {
    const result = await db.run("UPDATE registrations SET status='cancelled' WHERE code=? AND status='pending'",code);
    if (!result) return error("Status sudah berubah. Silakan cek ulang pendaftaran.",409);
    row.status = "cancelled";
  }
  return reply(await responseFor(db,row,data.withSteps === true));
}

async function manage(db, data, action) {
  if (action === "decide") {
    if (typeof data.code !== "string" || !["approved","rejected"].includes(data.status)) {
      return error("Keputusan tidak valid.");
    }
    const changed = await db.run("UPDATE registrations SET status=? WHERE code=? AND status='pending'",data.status,data.code);
    return changed ? reply({ok:true}) : error("Pengajuan sudah diproses. Muat ulang daftar.",409);
  }
  const { departure = "", status = "", page = 1 } = data;
  if ((departure && !validDate(departure)) || !["","pending","approved","rejected","cancelled"].includes(status) ||
      !Number.isSafeInteger(page) || page < 1 || page > 1000000) return error("Filter tidak valid.");
  const args = [], where = [];
  if (departure) { where.push("departure=?"); args.push(departure); }
  if (status) { where.push("status=?"); args.push(status); }
  const clause = " FROM registrations" + (where.length ? " WHERE " + where.join(" AND ") : "");
  const totals = await db.get("SELECT COUNT(*) AS total, COALESCE(SUM(hikers),0) AS people" + clause,...args);
  const rows = await db.all("SELECT " + publicFields + ",details," +
    "(SELECT checklist FROM registration_steps s WHERE s.code=registrations.code) AS checklist," +
    "(SELECT method FROM registration_steps s WHERE s.code=registrations.code) AS method" + clause +
    " ORDER BY created_at DESC, code LIMIT ? OFFSET ?",...args,pageSize,(page-1)*pageSize);
  return reply({ ...totals, pageSize, rows:rows.map(row => ({
    ...row, details:JSON.parse(row.details), checklist:row.checklist && JSON.parse(row.checklist)
  })) });
}

async function readJSON(request) {
  if (!request.body || Number(request.headers.get("content-length")) > maxBytes) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, raw = "";
  while (true) {
    const { value,done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); return null; }
    raw += decoder.decode(value,{stream:true});
  }
  return JSON.parse(raw + decoder.decode());
}

export async function api(request, db, adminKey) {
  const url = new URL(request.url);
  const action = url.pathname.slice("/api/pendakian/".length);
  if (!db) return error("Server pendaftaran belum tersedia.",503);
  if (action === "ready" && request.method === "GET") {
    try {
      await db.get("SELECT 1 FROM registrations LEFT JOIN registration_steps USING(code) LIMIT 1");
      return reply({ available:true, service:"ruang-peta" });
    } catch { return error("Penyimpanan pendaftaran belum tersedia.",503); }
  }
  if (request.method !== "POST") return error("Gunakan POST.",405);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return error("Asal permintaan tidak sesuai.",403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return error("Gunakan JSON.",415);
  if (["list","decide"].includes(action) &&
      (!adminKey || adminKey.length < 24 || request.headers.get("authorization") !== "Bearer " + adminKey)) {
    return error("Kunci pengelola tidak valid.",401);
  }
  const data = await readJSON(request).catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data)) return error("Isi formulir tidak valid.");
  try {
    if (action === "register") return await register(db, data);
    if (["status","cancel","logistics","payment"].includes(action)) return await lookup(db, data, action);
    if (action === "list" || action === "decide") return await manage(db, data, action);
    return error("Layanan tidak ditemukan.",404);
  } catch {
    return error("Pendaftaran belum dapat dikonfirmasi. Coba lagi tanpa mengubah isian.",503);
  }
}
