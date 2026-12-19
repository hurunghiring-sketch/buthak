(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const labels = {pending:"Menunggu verifikasi", approved:"Disetujui", rejected:"Ditolak", cancelled:"Dibatalkan"};
  const localFile = location.protocol === "file:";
  const date = value => new Date(value + "T00:00:00+07:00").toLocaleDateString("id-ID", {
    day:"numeric", month:"long", year:"numeric", timeZone:"Asia/Jakarta"
  });
  const today = () => new Intl.DateTimeFormat("sv-SE",{ timeZone:"Asia/Jakarta" }).format(new Date());
  function details(container, rows) {
    container.replaceChildren();
    for (const [key, value] of rows) {
      const pair = document.createElement("div");
      const title = document.createElement("dt");
      title.textContent = key;
      const text = document.createElement("dd");
      text.textContent = value;
      pair.append(title, text);
      container.append(pair);
    }
  }
  function trip(data) {
    return [
      ["Tanggal naik", date(data.departure)], ["Tanggal turun", date(data.return_date)],
      ["Jumlah pendaki", data.hikers + " orang"]
    ];
  }
  function people(data) {
    return [
      ["Ketua", data.leader + " · " + data.city], ["Nomor HP ketua", data.phone],
      ...data.members.map((name,i) => ["Anggota " + (i+1), name]),
      ["Kontak darurat",data.emergency], ["Nomor darurat",data.emergencyPhone]
    ];
  }

  async function request(action, body, key) {
    if (localFile) throw Error("Buka server pendaftaran untuk melanjutkan.");
    const headers = { "Content-Type":"application/json" };
    if (key) headers.Authorization = "Bearer " + key;
    let response, data;
    try {
      response = await fetch("api/pendakian/" + action, {
        method: body ? "POST" : "GET", cache:"no-store", headers,
        body:body ? JSON.stringify(body) : undefined, signal:AbortSignal.timeout(14000)
      });
      data = await response.json();
    } catch {
      throw Error(action === "register" ?
        "Belum ada konfirmasi dari server. Coba lagi dengan isian yang sama agar pengajuan tidak tercatat dua kali." :
        "Layanan pendaftaran tidak terjangkau. Periksa koneksi atau buka server pendaftaran.");
    }
    if (!response.ok) throw Error(data.error || "Permintaan belum berhasil.");
    return data;
  }
  function wasteRows(checklist) {
    if (!checklist) return [["Cek logistik","Belum dilengkapi"]];
    const { bottles, wrappers, cans, other } = checklist;
    return [
      ["Logistik","Bekal dan kantong sampah siap"],
      ["Botol plastik",bottles],["Bungkus makanan",wrappers],["Kaleng",cans],["Kemasan lain",other],
      ["Total kemasan",(bottles + wrappers + cans + other) + " buah"]
    ];
  }
  const methods = { online:"Online", offline:"Offline di basecamp" };
  window.pendakian = { $, labels, date, today, details, trip, people, wasteRows, methods, request, localFile };
})();
