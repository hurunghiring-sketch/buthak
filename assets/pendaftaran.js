(() => {
  "use strict";
  const { $, today, details, people, trip, request, localFile } = window.pendakian;
  let draftChecklist = null;
  const { icon } = window.ruang;
  const signup = $("#signup");
  const stages = [...document.querySelectorAll(".stage")];
  const count = $("#count"), start = $("#departure"), end = $("#return_date");
  const next = $("#next"), back = $("#back");
  const fields = ["departure","return_date","leader","phone","city","emergency","emergencyPhone"];
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,"0")).join("");
  let requestId = newId(), step = 0, online = false, result = null, busy = false;
  const memberNames = [];
  const normalize = s => s.replace(/[\s()-]/g,"").replace(/^0/,"62").replace(/^\+/,"");
  const validPhone = s => /^[1-9]\d{8,14}$/.test(normalize(s));

  async function connection() {
    try { online = !localFile && (await request("ready")).available === true; }
    catch { online = false; }
    $("#availability").hidden = online;
    $("#connection").textContent = localFile
      ? "Pendaftaran dan pengecekan status hanya tersedia melalui server."
      : "Server pendaftaran belum terhubung. Periksa koneksi dan coba lagi.";
    $("#localServer").hidden = !localFile;
    if (localFile) $("#localServer").hash = location.hash;
    signup.inert = $("#lookup").inert = $("#draftTools").inert = !online;
    $("#retry").hidden = localFile;
    updateActions();
  }
  $("#retry").onclick = connection;

  function updateActions() {
    next.querySelector("span").textContent = step < 2 ? "Lanjut" :
      busy ? "Mengirim…" : "Kirim pengajuan";
    back.hidden = step === 0;
    back.disabled = next.disabled = busy;
    $("#load").hidden = step !== 0;
  }

  function route() {
    const lookup = location.hash === "#status";
    $("#pageTitle").textContent = lookup ? "Status pendakian" : "Pendaftaran pendaki";
    $("#switch").href = lookup ? "#daftar" : "#status";
    $("#switch").innerHTML = lookup ? icon("calendar") + "Daftar pendakian" : icon("ticket") + "Cek status";
    $("#lookup").hidden = !lookup || !!result;
    signup.hidden = $("#draftTools").hidden = lookup || !!result;
    $("#receipt").hidden = !result;
    $("#switch").hidden = !!result;
    if (localFile) $("#localServer").hash = location.hash;
    if (lookup && localFile) $("#lookup button").disabled = true;
  }
  window.addEventListener("hashchange",() => {
    if (result) $("#finish").click();
    else route();
  });
  window.addEventListener("online",connection);
  window.addEventListener("offline",connection);

  function duration() {
    start.min = today();
    end.min = start.value || start.min;
    const days = (end.valueAsNumber - start.valueAsNumber) / 86400000;
    $("#duration span").textContent = !Number.isFinite(days) ? "Pilih kedua tanggal untuk melihat durasi." :
      days < 0 ? "Tanggal turun lebih awal dari tanggal naik." :
      days === 0 ? "1 hari · Pulang pada hari yang sama" : (days+1) + " hari · " + days + " malam";
    $("#less").disabled = count.valueAsNumber <= 1;
    $("#more").disabled = count.valueAsNumber >= Number(count.max);
  }
  function members() {
    const box = $("#members");
    const size = count.valueAsNumber-1;
    if (!count.validity.valid) return;
    while (box.childElementCount > size) {
      memberNames[box.childElementCount-1] = box.lastElementChild.querySelector("input").value;
      box.lastElementChild.remove();
    }
    while (box.childElementCount < size) {
      const i = box.childElementCount;
      const label = document.createElement("label");
      label.textContent = "Nama anggota " + (i+1);
      const input = document.createElement("input");
      input.required = true;
      input.maxLength = 100;
      input.placeholder = "Nama lengkap";
      input.value = memberNames[i] || "";
      label.append(input);
      box.append(label);
    }
  }
  function read() {
    const data = { requestId, members:[], consent:$("#consent").checked };
    for (const key of fields) data[key] = $("#" + key).value.trim();
    data.members = [...document.querySelectorAll("#members input")].map(input => input.value.trim());
    return data;
  }
  function showStage(i,focus=true) {
    step = i;
    stages.forEach((section,n) => section.hidden = n !== step);
    document.querySelectorAll(".progress li").forEach((item,n) => {
      if (step === n) item.setAttribute("aria-current","step");
      else item.removeAttribute("aria-current");
      item.classList.toggle("done",n < step);
      item.querySelector("span").innerHTML = n < step ? icon("check") : String(n+1);
    });
    if (step === 2) {
      const data = read();
      details($("#review"),[...trip({...data,hikers:data.members.length+1}),...people(data)]);
    }
    $("#formError").textContent = "";
    updateActions();
    if (focus) {
      stages[i].querySelector("h2").focus({preventScroll:true});
      $(".panel").scrollIntoView({block:"start"});
    }
  }
  function invalid(i, field, message) {
    if (step !== i) showStage(i);
    $("#formError").textContent = message;
    field.setAttribute("aria-invalid","true");
    field.focus();
    return false;
  }
  function valid() {
    duration();
    if (!start.value || !start.checkValidity()) return invalid(0,start,"Pilih tanggal naik mulai hari ini menurut waktu WIB.");
    if (!end.value || !end.checkValidity()) return invalid(0,end,"Pilih tanggal turun pada atau setelah tanggal naik.");
    if (!count.checkValidity()) return invalid(0,count,"Isi antara 1 dan 50 orang per formulir.");
    members();
    if (step === 0) return true;
    for (const field of stages[1].querySelectorAll("input")) {
      if (field.type === "tel") {
        if (!validPhone(field.value)) return invalid(1,field,"Periksa nomor HP beserta kode wilayah atau negara.");
      } else if (!/\p{L}/u.test(field.value) || /[<>\p{Cc}]/u.test(field.value)) {
        return invalid(1,field,"Periksa isian " + field.parentNode.textContent.toLowerCase() + ".");
      }
    }
    if (normalize($("#phone").value) === normalize($("#emergencyPhone").value)) {
      return invalid(1,$("#emergencyPhone"),"Gunakan nomor kontak darurat yang berbeda dari nomor ketua.");
    }
    if (step === 2 && !$("#consent").checked) return invalid(2,$("#consent"),"Konfirmasikan izin penggunaan data terlebih dahulu.");
    return true;
  }

  $("#less").onclick = () => { count.stepDown(); count.dispatchEvent(new Event("input",{bubbles:true})); };
  $("#more").onclick = () => { count.stepUp(); count.dispatchEvent(new Event("input",{bubbles:true})); };
  signup.oninput = e => {
    e.target.removeAttribute("aria-invalid");
    $("#formError").textContent = $("#draftMessage").textContent = "";
    if (e.target !== $("#consent")) $("#consent").checked = false;
    duration();
  };
  back.onclick = () => showStage(step-1);
  signup.onsubmit = async e => {
    e.preventDefault();
    if (busy || !valid()) return;
    if (step < 2) return showStage(step+1);
    if (!online) { connection(); return; }
    busy = true;
    updateActions();
    $("#formError").textContent = "";
    try {
      const data = read();
      const row = await request("register",{...data,withSteps:true});
      present(row,data.phone);
    } catch (error) {
      $("#formError").textContent = error.message;
      connection();
    } finally { busy = false; updateActions(); }
  };

  $("#load").onclick = () => $("#draft").click();
  $("#draft").onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      if (file.size > 16384) throw Error();
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || typeof data.requestId !== "string" || !Array.isArray(data.members) || data.members.length > 49 ||
          data.phone?.length > 24 || data.emergencyPhone?.length > 24 ||
          !/^[0-9a-f]{32}$/.test(data.requestId) ||
          [...fields.map(f => data[f]),...data.members].some(s => typeof s !== "string" || s.length > 100)) throw Error();
      if (fields.some(f => $("#" + f).value) && !confirm("Ganti isian saat ini dengan draf yang dipilih?")) return;
      requestId = data.requestId;
      draftChecklist = data.checklist || null;
      for (const key of fields) $("#" + key).value = data[key];
      memberNames.splice(0,memberNames.length,...data.members);
      $("#members").replaceChildren();
      count.value = data.members.length+1;
      members();
      duration();
      $("#consent").checked = false;
      showStage(0);
      $("#draftMessage").textContent = "Draf dimuat. Periksa kembali sebelum mengirim.";
    } catch {
      $("#draftMessage").textContent = "Berkas tidak sesuai. Pilih draf JSON yang diunduh dari Ruang Peta.";
    }
  };

  function present(row,phone) {
    result = {code:row.code,phone};
    route();
    $("#availability").hidden = true;
    window.checkout.open(row,phone,draftChecklist);
  }
  $("#lookup").onsubmit = async e => {
    e.preventDefault();
    const submit = e.target.querySelector("button");
    const phone = $("#lookupPhone").value;
    if (!validPhone(phone)) {
      $("#lookupError").textContent = "Periksa nomor HP ketua.";
      return;
    }
    submit.disabled = true;
    $("#lookupError").textContent = "";
    try { present(await request("status",{code:$("#code").value,phone,withSteps:true}),phone); }
    catch (error) { $("#lookupError").textContent = error.message; }
    finally { submit.disabled = false; }
  };
  $("#cancel").onclick = async () => {
    if (!confirm("Batalkan pengajuan ini untuk seluruh rombongan?")) return;
    $("#cancel").disabled = true;
    try { present(await request("cancel",result),result.phone); }
    catch (error) { $("#resultError").textContent = error.message; }
    finally { $("#cancel").disabled = false; }
  };
  $("#finish").onclick = () => {
    draftChecklist = null;
    window.checkout.reset();
    result = null;
    signup.reset();
    $("#lookup").reset();
    requestId = newId();
    $("#members").replaceChildren();
    memberNames.length = 0;
    $("#review").replaceChildren();
    $("#copyMessage").textContent = $("#resultError").textContent = "";
    $("#resultCode").textContent = $("#draftMessage").textContent = "";
    route();
    duration();
    showStage(0,false);
    $("#pageTitle").scrollIntoView({block:"start"});
  };
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(result.code);
      $("#copyMessage").textContent = "Kode disalin.";
    } catch { $("#copyMessage").textContent = "Pilih kode di atas lalu salin secara manual."; }
  };
  $("#print").onclick = () => window.print();

  route();
  duration();
  showStage(0,false);
  connection();
})();
