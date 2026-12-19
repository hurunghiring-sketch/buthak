import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { createApp } from "./local.mjs";

const key = randomBytes(32).toString("hex");
const application = () => ({
  requestId:randomBytes(16).toString("hex"),
  departure:"2099-05-10", return_date:"2099-05-11",
  leader:"Pendaki Uji", phone:"081200000001", city:"Malang",
  members:["Anggota A","Anggota B"], emergency:"Kontak Uji", emergencyPhone:"081200000002",
  consent:true
});

async function start(t) {
  const server = createApp(":memory:",key);
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const send = async (action, body, auth, origin = base.slice(0,-1)) => {
    const headers = { "Content-Type":"application/json", Origin:origin };
    if (auth) headers.Authorization = "Bearer " + auth;
    const response = await fetch(base + "api/pendakian/" + action,{method:"POST",headers,body:JSON.stringify(body)});
    assert.equal(response.headers.get("cache-control"),"no-store");
    return { status:response.status, data:await response.json() };
  };
  return {base,send};
}

test("Akses statis dan pemeriksaan kesiapan tidak membuka data server", async t => {
  const {base,send} = await start(t);
  for (const path of ["","pendaftaran.html","pengelola.html","assets/pendakian.js","buthak-hirarc-gis.html"]) {
    assert.equal((await fetch(base + path)).status,200);
  }
  for (const path of ["server/local.mjs","server/schema.sql","kunci-pengelola.txt","pendakian.sqlite",".git/config",
    "buthak_kucur_hirarc_template.geojson","jalur_buthak_aktual.geojson","buthak_via_kucur_profile_data.js"]) {
    assert.equal((await fetch(base + path)).status,404);
  }
  const ready = await fetch(base + "api/pendakian/ready",{headers:{Origin:"null"}});
  assert.equal(ready.headers.get("access-control-allow-origin"),"null");
  assert.equal((await ready.json()).available,true);
  assert.equal((await send("register",application(),null,"null")).status,403);
  assert.equal((await send("list",{})).status,401);
  assert.equal((await send("decide",{}, "incorrect")).status,401);
});

test("Tanggal, persetujuan, nomor darurat dan anggota diperiksa server",async t => {
  const {send} = await start(t);
  for (const patch of [
    {departure:"2001-02-03"},{departure:"2099-02-29"},{return_date:"2099-05-01"},
    {consent:false},{leader:"   "},{members:[""]},{phone:"123"},{emergencyPhone:"+6281200000001"},
    {members:Array(50).fill("Nama")},{requestId:""}
  ]) {
    assert.equal((await send("register",{...application(),...patch})).status,400);
  }
  assert.equal((await send("list",{},key)).data.total,0);
});

test("Pengajuan ulang, cek status privat, filter dan verifikasi",async t => {
  const {send} = await start(t);
  const form = application();
  const row = await send("register",form);
  assert.equal(row.status,201);
  assert.equal(row.data.hikers,3);
  assert.equal(row.data.status,"pending");
  assert.deepEqual((await send("register",form)).data,row.data);
  assert.equal((await send("register",{...form,city:"Lain"})).status,409);
  const {code} = row.data;
  const lookup = {code,phone:"+62 812-0000-0001"};
  assert.equal((await send("status",{code,phone:"081200000005"})).status,404);
  const info = (await send("status",lookup)).data;
  assert.deepEqual(Object.keys(info).sort(),["code","created_at","departure","hikers","return_date","status"]);
  const list = (await send("list",{status:"pending",departure:form.departure},key)).data;
  assert.equal(list.total,1);
  assert.equal(list.people,3);
  assert.equal(list.rows[0].details.leader, form.leader);
  assert.equal((await send("decide",{code,status:"approved"},key)).status,200);
  assert.equal((await send("decide",{code,status:"rejected"},key)).status,409);
  assert.equal((await send("cancel",lookup)).status,409);
  assert.equal((await send("status",lookup)).data.status,"approved");
  assert.equal((await send("list",{status:"pending"},key)).data.total,0);
});

test("Logistik wajib sebelum pilihan pembayaran dan bisa dilanjutkan dengan kode", async t => {
  const {send} = await start(t);
  const form = application();
  const {code} = (await send("register",form)).data;
  const credentials = {code,phone:form.phone,withSteps:true};
  const checklist = {provisions:true,bag:true,takeBack:true,bottles:2,wrappers:5,cans:0,other:1};
  assert.equal((await send("payment",{...credentials,method:"online"})).status,409);
  assert.equal((await send("logistics",{...credentials,phone:"0811111111",checklist})).status,404);
  for (const patch of [{bag:false},{provisions:false},{takeBack:false},{cans:-1},{other:2.5},{bottles:"0"}]) {
    assert.equal((await send("logistics",{...credentials,checklist:{...checklist,...patch}})).status,400);
  }
  const ready = await send("logistics",{...credentials,checklist});
  assert.deepEqual(ready.data.steps.checklist,checklist);
  assert.equal(ready.data.steps.method,null);
  assert.equal((await send("payment",{...credentials,method:"paid"})).status,400);
  const online = (await send("payment",{...credentials,method:"online"})).data;
  assert.equal(online.steps.method,"online");
  assert.equal(online.status,"pending");
  assert.ok(!online.steps.letter);
  assert.deepEqual((await send("status",credentials)).data,online);
  const offline = (await send("payment",{...credentials,method:"offline"})).data;
  assert.deepEqual(offline.steps.letter.members,form.members);
  assert.equal(offline.steps.letter.leader,form.leader);
  assert.equal(offline.steps.letter.emergencyPhone,undefined);
  assert.deepEqual((await send("register",{...form,withSteps:true})).data,offline);
  assert.equal((await send("list",{},key)).data.rows[0].method,"offline");
  assert.equal((await send("logistics",{...credentials,checklist})).status,409);
  assert.equal((await send("cancel",credentials)).data.steps,undefined);
  assert.equal((await send("payment",{...credentials,method:"online"})).status,409);
});

test("Pendaki tunggal, pembatalan dan penolakan",async t => {
  const {send} = await start(t);
  for (const target of ["cancelled","rejected"]) {
    const form = {...application(), members:[],return_date:"2099-05-10"};
    const {code,hikers} = (await send("register",form)).data;
    assert.equal(hikers,1);
    const lookup = {code,phone:form.phone};
    if (target === "cancelled") await send("cancel",lookup);
    else await send("decide",{code,status:target},key);
    assert.equal((await send("status",lookup)).data.status,target);
    assert.equal((await send("decide",{code,status:"approved"},key)).status,409);
  }
});
