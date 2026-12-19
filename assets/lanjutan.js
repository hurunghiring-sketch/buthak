(() => {
  "use strict";
  const { $, labels, trip, details, wasteRows, request } = window.pendakian;
  const { icon } = window.ruang;
  const form = $("#logistics"), payment = $("#payment");
  const counts = ["bottles","wrappers","cans","other"];
  let row, credentials, page, busy = false;

  function checklist() {
    return Object.fromEntries([...form.elements].filter(el => el.name).map(el =>
      [el.name, el.type === "checkbox" ? el.checked : el.valueAsNumber]
    ));
  }
  function updateTotal() {
    const data = checklist();
    const total = counts.reduce((n,k) => n + data[k],0);
    $("#wasteTotal").textContent = counts.every(k => form.elements[k].validity.valid)
      ? "Total kemasan yang dibawa · " + total + " buah"
      : "Isi jumlah kemasan dengan bilangan bulat antara 0 dan 9.999.";
  }
  function fillChecklist(values) {
    form.reset();
    if (values) for (const el of form.elements) {
      if (!el.name) continue;
      const value = values[el.name];
      if (el.type === "checkbox") el.checked = value === true;
      if (el.type === "number" && Number.isInteger(value)) el.value = value;
    }
    updateTotal();
  }
  form.oninput = updateTotal;

  function drawReference() {
    // This encodes a registration code only. Never infer a payment from it.
    const qr = qrcode(0,"M");
    qr.addData(row.code);
    qr.make();
    const size = qr.getModuleCount();
    const canvas = $("#qr");
    const unit = 10;
    canvas.width = canvas.height = (size + 8) * unit;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0,0,canvas.width,canvas.height);
    context.fillStyle = "#000000";
    for (let y=0; y<size; y++) {
      for (let x=0; x<size; x++) {
        if (qr.isDark(y,x)) context.fillRect((x+4)*unit,(y+4)*unit,unit,unit);
      }
    }
    $("#saveQr").href = canvas.toDataURL("image/png");
    $("#saveQr").download = "referensi-" + row.code + ".png";
  }

  function letter() {
    const { leader, city, members } = row.steps.letter;
    $("#letterCode").textContent = row.code;
    details($("#letterData"),[
      ["Status",labels[row.status]],
      ["Jalur","Gunung Buthak via Kucur"],
      ...trip(row),["Nama ketua",leader],["Kota asal",city],["Nomor HP ketua",credentials.phone],
      ...members.map((name,i) => ["Anggota " + (i+1),name]),
      ...wasteRows(row.steps.checklist),
      ["Pembayaran","Offline di basecamp"]
    ]);
    $("#letterNote").textContent = "Tunjukkan surat ini kepada petugas Basecamp Kucur. Surat ini tidak menyatakan pelunasan atau izin mendaki.";
    $("#leaderSign").textContent = leader;
  }

  function render(target) {
    page = target;
    const closed = ["rejected","cancelled"].includes(row.status);
    const status = labels[row.status];
    $("#afterProgress").hidden = closed;
    const current = page === "logistics" ? 1 : 2;
    document.querySelectorAll("#afterProgress li").forEach((el,i) => {
      el.classList.toggle("done",i < current);
      if (current === i) el.setAttribute("aria-current","step");
      else el.removeAttribute("aria-current");
      el.querySelector("span").innerHTML = i < current ? icon("check") : String(i+1);
    });

    $("#applicationStatus").textContent = status;
    $("#codeBox").hidden = false;
    $("#resultCode").textContent = row.code || "";
    $("#copyMessage").textContent = $("#resultError").textContent = "";
    form.hidden = page !== "logistics";
    payment.hidden = page !== "payment";
    $("#onlineResult").hidden = page !== "online";
    $("#letter").hidden = page !== "offline";
    $("#receiptDetails").hidden = !closed && page !== "online";
    $("#cancel").hidden = row.status !== "pending";
    $("#print").hidden = !["offline","online","closed"].includes(page);
    $("#changeMethod").hidden = !["offline","online"].includes(page);
    $("#finish").textContent = ["logistics","payment"].includes(page) ? "Lanjut nanti" : "Selesai";
    $("#previousStep").hidden = !!row.steps?.method;
    const titles = {
      logistics:"Cek logistik dan sampah", payment:"Pilih pembayaran",
      online:"QR referensi pengajuan", offline:"Surat pendaftaran", closed:status
    };
    const notes = {
      logistics:"Data pendaki tersimpan. Simpan kode di bawah untuk melanjutkan melalui Cek status.",
      payment:"Pilih satu cara pembayaran untuk seluruh rombongan.",
      online:"Pembayaran online belum aktif. QR ini hanya memuat kode pengajuan dan tidak dapat digunakan untuk membayar.",
      offline:"Cetak surat atau simpan sebagai PDF. Bawa surat ke basecamp untuk pembayaran.",
      closed:row.status === "cancelled" ? "Pengajuan telah dibatalkan." : "Pengajuan tidak disetujui pengelola."
    };
    $("#resultTitle").textContent = titles[page];
    $("#explanation").textContent = notes[page];
    if (page === "payment") {
      payment.reset();
      $("#onlineNote").textContent = "Dapatkan QR referensi. Pembayaran melalui QRIS belum tersedia.";
      if (row.steps.method) payment.elements.method.value = row.steps.method;
    }
    if (page === "online") drawReference();
    if (page === "offline") letter();
    if (!$("#receiptDetails").hidden) details($("#receiptDetails"),trip(row));
    $("#resultTitle").focus({preventScroll:true});
    $(".panel").scrollIntoView({block:"start"});
  }

  function open(data, phone, draftChecklist) {
    row = data;
    credentials = {code:data.code, phone};
    fillChecklist(row.steps?.checklist || draftChecklist);
    if (row.status === "rejected" || row.status === "cancelled") return render("closed");
    render(row.steps?.method || (row.steps?.checklist ? "payment" : "logistics"));
  }
  async function send(action, values) {
    if (busy) return;
    busy = true;
    const controls = document.querySelectorAll("#receipt button, #receipt input");
    const enabled = [...controls].filter(el => !el.disabled);
    enabled.forEach(el => el.disabled = true);
    $("#resultError").textContent = "";
    try {
      row = await request(action,{...credentials,...values});
      render(row.steps?.method || "payment");
    } catch (err) { $("#resultError").textContent = err.message; }
    finally {
      enabled.forEach(el => el.disabled = false);
      busy = false;
    }
  }
  form.onsubmit = event => {
    event.preventDefault();
    send("logistics",{checklist:checklist()});
  };
  payment.onsubmit = event => {
    event.preventDefault();
    const method = payment.elements.method.value;
    if (!method) return;
    send("payment",{method});
  };
  $("#previousStep").onclick = () => render("logistics");
  $("#changeMethod").onclick = () => render("payment");

  function reset() {
    row = credentials = page = null;
    form.reset();
    payment.reset();
    payment.querySelector('[value="online"]').disabled = false;
    $("#letterData").replaceChildren();
    $("#receiptDetails").replaceChildren();
    $("#leaderSign").textContent = $("#letterCode").textContent = "";
    $("#qr").width = 296;
    $("#saveQr").removeAttribute("href");
  }
  window.checkout = { open, reset, checklist };
})();
