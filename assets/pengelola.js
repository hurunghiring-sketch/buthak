(() => {
  "use strict";
  const { $, request, date, labels, details, people, trip, localFile } = window.pendakian;
  let key = "", filter = {}, page = 1, busy = false;

  function logout() {
    key = "";
    $("#key").value = "";
    $("#records").replaceChildren();
    $("#dashboard").hidden = true;
    $("#login").hidden = false;
    $("#loginError").textContent = "";
  }
  function card(row) {
    const wrapper = document.createElement("details");
    const summary = document.createElement("summary");
    const content = document.createElement("div");
    content.className = "record";
    for (const item of [row.details.leader,date(row.departure),row.hikers + " orang",labels[row.status]]) {
      const span = document.createElement("span");
      span.textContent = item;
      summary.append(span);
    }
    const code = document.createElement("strong");
    code.textContent = row.code;
    const list = document.createElement("dl");
    list.className = "details";
    details(list,[
      ...trip(row),...people(row.details),...window.pendakian.wasteRows(row.checklist),
      ["Metode pembayaran",window.pendakian.methods[row.method] || "Belum dipilih"]
    ]);
    content.append(code,list);
    if (row.status === "pending") {
      const actions = document.createElement("div");
      actions.className = "form-actions";
      for (const [status,label] of [["rejected","Tolak"],["approved","Setujui"]]) {
        const button = document.createElement("button");
        button.className = "btn " + (status === "approved" ? "primary" : "outline");
        button.textContent = label;
        button.onclick = () => {
          if (confirm(label + " pengajuan " + row.code + " untuk " + row.hikers + " pendaki?")) {
            refresh(page,{status,code:row.code});
          }
        };
        actions.append(button);
      }
      content.append(actions);
    }
    wrapper.append(summary,content);
    return wrapper;
  }

  async function refresh(target, decision) {
    if (busy) return;
    busy = true;
    $("#loginError").textContent = $("#dashboardError").textContent = "";
    $("#login button").disabled = $("#filters button").disabled = true;
    try {
      if (decision) await request("decide",decision,key);
      let result = await request("list",{...filter,page:target},key);
      if (target > 1 && !result.rows.length) {
        target = 1;
        result = await request("list",{...filter,page:target},key);
      }
      if (!key) return;
      page = target;
      $("#login").hidden = true;
      $("#dashboard").hidden = false;
      $("#records").replaceChildren(...result.rows.map(card));
      $("#totals").textContent = result.total ? result.total + " pengajuan · " + result.people + " pendaki" : "Belum ada pengajuan untuk pilihan ini.";
      $("#prev").disabled = page === 1;
      $("#next").disabled = page*result.pageSize >= result.total;
      $("#current").textContent = "Halaman " + page;
      $(".pages").hidden = result.total <= result.pageSize;
    } catch (err) {
      if (!$("#login").hidden) logout();
      $($("#login").hidden ? "#dashboardError" : "#loginError").textContent = err.message;
    } finally {
      busy = false;
      $("#login button").disabled = $("#filters button").disabled = false;
    }
  }
  $("#login").onsubmit = event => {
    event.preventDefault();
    key = $("#key").value.trim();
    $("#key").value = "";
    filter = {};
    $("#filters").reset();
    refresh(1);
  };
  $("#filters").onsubmit = event => {
    event.preventDefault();
    filter = {departure:$("#departure").value,status:$("#status").value};
    refresh(1);
  };
  $("#prev").onclick = () => refresh(page-1);
  $("#next").onclick = () => refresh(page+1);
  $("#exit").onclick = logout;
  window.addEventListener("pagehide",logout);
  if (localFile) {
    $("#key").disabled = $("#login button").disabled = true;
    $("#loginError").innerHTML = 'Akses ini memerlukan server. <a href="http://127.0.0.1:8787/pengelola.html"><u>Buka pengelola di server lokal</u></a>';
  }
})();
