/* ประวัติรายงาน: เก็บ 20 ฉบับล่าสุดที่คัดลอก ไว้ในเครื่องนี้เท่านั้น แยกตามฟอร์ม */
(function () {
  "use strict";
  var MAX = 20, KEY = "rep_history:" + location.pathname.replace(/index\.html$/, "").split("/").filter(Boolean).pop();
  var clickedAt = 0;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch (e) {} }

  function record(text) {
    if (!window.__handoff || !text) return;
    var code = window.__handoff.makeCode().code;
    // รายงานล่าช้ามีหลายเที่ยวบินได้ และข้อความไม่มีเลขเที่ยวบิน จึงเอาทุกช่องมาตั้งชื่อ และถือว่าซ้ำเมื่อข้อมูลในฟอร์มตรงกันด้วย
    var title = Array.prototype.map.call(document.querySelectorAll('[data-k="flight"], #flight, #flightNo'), function (f) { return f.value.trim(); }).filter(Boolean).join(", ");
    var list = load().filter(function (x) { return x.text !== text || x.code !== code; });
    list.unshift({ at: Date.now(), title: title || "ไม่ระบุเที่ยวบิน", text: text, code: code });
    save(list);
  }

  // จดเฉพาะการคัดลอกที่มาจากปุ่ม "คัดลอกไปวางในไลน์" (ปุ่มที่ถูกบล็อกเพราะเวลาผิดจะมาไม่ถึงตรงนี้)
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("button.copy")) clickedAt = Date.now(); }, true);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    var write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = function (t) {
      if (Date.now() - clickedAt < 1000) { clickedAt = 0; try { record(t); } catch (e) {} }
      return write(t);
    };
  }

  // ตัวอย่างข้อความ: เริ่มจากบรรทัดที่มีเลขเที่ยวบิน จะได้ไม่เห็นแต่หัวจดหมายซ้ำกัน
  function preview(x) {
    var lines = x.text.split("\n").filter(function (l) { return l.trim(); });
    var tight = function (s) { return s.replace(/\s/g, ""); };
    var i = lines.findIndex(function (l) { return tight(l).indexOf(tight(x.title)) >= 0; });
    return lines.slice(i < 0 ? 3 : i).join("\n");
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function when(t) { return new Date(t).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }); }

  var css = el("style");
  css.textContent =
    ".hs{position:fixed;inset:0;z-index:84;background:rgba(20,24,40,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px}" +
    ".hs-card{background:var(--card,#fff);color:var(--ink,#2b2f45);border-radius:18px 18px 12px 12px;width:min(520px,100%);max-height:88vh;overflow:auto;box-sizing:border-box;padding:14px 16px 16px;border:1px solid var(--line,#e2e0ea)}" +
    ".hs-card h3{margin:0;font-size:18px;color:var(--accent,#3a5a8c)}.hs-sub{font-size:13px;color:var(--muted2,#7a7f93);margin:4px 0 10px}" +
    ".hs-item{border:1px solid var(--line,#e2e0ea);border-radius:12px;padding:10px 12px;margin-bottom:10px}" +
    ".hs-head{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.hs-head b{font-size:16px}.hs-head span.hs-old{font-size:12.5px;font-weight:600;white-space:nowrap;padding:2px 8px;border-radius:8px;color:var(--warn-ink,#b4470f);background:var(--warn-bg,#fff3e6);border:1px solid var(--warn-line,#f1c08a)}" +
    ".hs-prev{font-size:13px;white-space:pre-line;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;margin:6px 0 8px;opacity:.85}" +
    ".hs-row{display:flex;gap:8px}.hs-row button,.hs-foot button{flex:1;min-height:44px;border:0;border-radius:12px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer}" +
    ".hs-a{background:var(--btn,#cddcf3);color:var(--btn-ink,#1f3a66)}.hs-b{background:var(--line-green,#15834a);color:#fff}.hs-m{background:var(--chip,#eceaf3);color:var(--ink,#2b2f45)}" +
    ".hs-foot{display:flex;gap:8px}";
  document.head.appendChild(css);

  // demo = ตอนสอนใช้งาน: โชว์ข้อมูลตัวอย่าง ปุ่มไม่แตะฟอร์ม คลิปบอร์ด หรือประวัติจริง
  var api = window.ReportHistory = { demo: false };

  function open() {
    var demo = api.demo;
    var sheet = el("div", "hs"), card = el("div", "hs-card");
    function close() { sheet.remove(); }
    function draw() {
      card.textContent = "";
      var list = demo ? [{ at: Date.now(), title: "XX101 (ตัวอย่าง)", text: "เที่ยวบิน XX101 (ตัวอย่าง)\nเวลา 08.15 น." }] : load();
      card.appendChild(el("h3", null, "ประวัติรายงาน (ข้อมูลเก่า)"));
      card.appendChild(el("div", "hs-sub", "20 ฉบับล่าสุดที่คัดลอก · เก็บในเครื่องนี้เท่านั้น"));
      if (!list.length) card.appendChild(el("div", "hs-item", "ยังไม่มีประวัติ กดคัดลอกรายงานแล้วจะขึ้นที่นี่"));
      list.forEach(function (x) {
        var it = el("div", "hs-item"), head = el("div", "hs-head");
        head.appendChild(el("b", null, x.title)); head.appendChild(el("span", "hs-old", "ข้อมูลเก่า · " + when(x.at)));
        it.appendChild(head); it.appendChild(el("div", "hs-prev", preview(x)));
        var row = el("div", "hs-row");
        var a = el("button", "hs-a", "✏️ แก้ข้อมูลเดิม");
        a.onclick = function () { if (demo || window.__handoff.applyImport(x.code) === "ok") close(); };
        var b = el("button", "hs-b", "📋 คัดลอกข้อความ");
        b.onclick = function () { (demo ? Promise.resolve() : navigator.clipboard.writeText(x.text)).then(function () { b.textContent = "คัดลอกแล้ว ✓"; }); };
        row.appendChild(a); row.appendChild(b); it.appendChild(row); card.appendChild(it);
      });
      var foot = el("div", "hs-foot");
      if (list.length && !demo) {
        var c = el("button", "hs-m", "ล้างประวัติ");
        c.onclick = function () { if (confirm("ล้างประวัติรายงานของฟอร์มนี้ทั้งหมด?")) { save([]); draw(); } };
        foot.appendChild(c);
      }
      var d = el("button", "hs-m", "ปิด"); d.onclick = close; foot.appendChild(d);
      card.appendChild(foot);
    }
    draw();
    sheet.appendChild(card);
    sheet.addEventListener("click", function (e) { if (e.target === sheet) close(); });
    document.body.appendChild(sheet);
  }

  addEventListener("load", function () {
    var top = document.querySelector(".topbar"), pill = document.getElementById("handoffPill");
    if (!top || document.getElementById("historyPill")) return;
    var b = el("button", "ho-pill", "🕘 ประวัติ"); b.type = "button"; b.id = "historyPill"; b.onclick = open;
    if (pill) { top.insertBefore(b, pill); pill.style.marginLeft = "0"; } else top.appendChild(b);
  });
})();
