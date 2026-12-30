/* Tutorial แนะนำของใหม่: จอมืด เหลือปุ่มที่ต้องกด กดตามแล้วไปขั้นถัดไป */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };

  var css = document.createElement("style");
  css.textContent =
    ".tu-shade{position:fixed;z-index:95;background:rgba(8,10,22,.72)}" +
    ".tu-ring{position:fixed;z-index:96;pointer-events:none;border:3px solid #ffd54a;border-radius:16px;box-shadow:0 0 14px #ffd54a;animation:tu-p 1.2s ease-in-out infinite}" +
    "@keyframes tu-p{50%{box-shadow:0 0 28px 6px #ffd54a}}" +
    "@media (prefers-reduced-motion:reduce){.tu-ring{animation:none}}" +
    ".tu-box{position:fixed;z-index:97;left:50%;transform:translateX(-50%);width:min(340px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#20243a;border-radius:16px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.35);font-size:15px;line-height:1.5}" +
    ".tu-box h3{margin:0 0 6px;font-size:18px;color:#3a5a8c}.tu-box p{margin:0}.tu-box ul{margin:6px 0 0;padding-left:20px}" +
    ".tu-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:12px}" +
    ".tu-row span{font-size:13px;color:#7a7f93}" +
    ".tu-row button{min-height:44px;padding:0 18px;border:0;border-radius:12px;font-family:inherit;font-size:15px;font-weight:600;cursor:pointer;background:#eceaf3;color:#2b2f45}" +
    ".tu-row button.go{background:#15834a;color:#fff}";
  document.head.appendChild(css);

  var parts = [], raf = 0, unbind = null;
  function end() {
    cancelAnimationFrame(raf);
    if (unbind) { unbind(); unbind = null; }   // กดข้ามแล้วปุ่มต้องไม่เรียกขั้นถัดไปอีก
    parts.forEach(function (n) { n.remove(); });
    parts = [];
  }
  function add(cls) { var n = document.createElement("div"); n.className = cls; document.body.appendChild(n); parts.push(n); return n; }
  function button(row, text, cls, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = text; if (cls) b.className = cls; b.onclick = fn; row.appendChild(b); }

  // o: {target, title, html, step, buttons:[[ข้อความ, class, ฟังก์ชัน]], next}
  function show(o) {
    end();
    var target = o.target ? $(o.target) : null;
    var shades = [add("tu-shade"), add("tu-shade"), add("tu-shade"), add("tu-shade")];
    var ring = target ? add("tu-ring") : null, box = add("tu-box");
    box.setAttribute("role", "dialog");
    box.innerHTML = "<h3>" + o.title + "</h3>" + o.html;
    var row = document.createElement("div"); row.className = "tu-row"; box.appendChild(row);
    if (o.step) { var s = document.createElement("span"); s.textContent = "ขั้นที่ " + o.step + " จาก 4"; row.appendChild(s); }
    (o.buttons || [["ข้าม", "", skip]]).forEach(function (b) { button(row, b[0], b[1], b[2]); });
    if (target) {
      target.scrollIntoView({ block: "center" });
      if (o.next && o.fake) {
        // ลองกดเฉยๆ: ดักก่อนถึงปุ่มจริง จะได้ไม่คัดลอกและไม่จดประวัติ
        var trap = function (e) { if (!target.contains(e.target)) return; e.preventDefault(); e.stopImmediatePropagation(); end(); setTimeout(o.next, 450); };
        addEventListener("click", trap, true);
        unbind = function () { removeEventListener("click", trap, true); };
      } else if (o.next) {
        var hit = function () { end(); setTimeout(o.next, 450); };
        target.addEventListener("click", hit);
        unbind = function () { target.removeEventListener("click", hit); };
      }
    }
    function rect(n, x, y, w, h) { n.style.left = x + "px"; n.style.top = y + "px"; n.style.width = Math.max(0, w) + "px"; n.style.height = Math.max(0, h) + "px"; }
    (function place() {
      var W = innerWidth, H = innerHeight;
      if (target) {
        var r = target.getBoundingClientRect(), x = r.left - 5, y = r.top - 5, w = r.width + 10, h = r.height + 10;
        rect(shades[0], 0, 0, W, y); rect(shades[1], 0, y + h, W, H - y - h);
        rect(shades[2], 0, y, x, h); rect(shades[3], x + w, y, W - x - w, h);
        rect(ring, x, y, w, h);
        var bh = box.offsetHeight;
        box.style.top = (y + h + 14 + bh < H ? y + h + 14 : Math.max(12, y - bh - 14)) + "px";
      } else {
        rect(shades[0], 0, 0, W, H); shades.slice(1).forEach(function (n) { rect(n, 0, 0, 0, 0); });
        box.style.top = Math.max(12, (H - box.offsetHeight) / 2) + "px";
      }
      raf = requestAnimationFrame(place);
    })();
  }

  var KEY = "tutorial_history";
  // URL ตอนเปิดหน้า (handoff ลบ #h= ออกไปก่อน จึงดูจาก location ตรงๆ ไม่ได้)
  var nav = performance.getEntriesByType("navigation")[0];
  var fromLink = /[#?&]h=/.test((nav && nav.name) || location.href);
  function demo(on) { if (window.ReportHistory) window.ReportHistory.demo = on; }
  function skip() {
    end(); demo(false);
    var sheet = $(".hs"); if (sheet) sheet.remove();
  }
  function mark() {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    if (/[?&]tutorial=1/.test(location.search)) history.replaceState(null, "", location.pathname);
  }

  function welcome() {
    show({
      title: "🎉 มีของใหม่",
      html: "<ul><li><b>ประวัติรายงาน</b> กดคัดลอกแล้วเก็บไว้ให้เอง</li><li><b>ช่องเวลา</b> ขึ้นสีแดงเมื่อพิมพ์ผิด</li></ul><p style='margin-top:8px'>ลองกดตามดู ใช้เวลาแป๊บเดียว</p>",
      buttons: [["ข้าม", "", function () { mark(); skip(); }], ["เริ่มเลย", "go", function () { mark(); step1(); }]]
    });
  }
  function step1() {
    demo(true);
    show({ target: "button.copy", fake: true, step: 1, title: "กดคัดลอก = บันทึกประวัติ", html: "<p>กดปุ่มนี้เมื่อไหร่ รายงานจะเข้าประวัติให้เอง ไม่ต้องกดบันทึกแยก</p><p style='margin-top:6px'>ลองกดดูค่ะ (รอบนี้ไม่คัดลอกจริง)</p>", next: step2 });
  }
  function step2() {
    show({ target: "#historyPill", step: 2, title: "ดูได้ที่ปุ่มประวัติ", html: "<p>👆 กดปุ่มที่เรืองแสงดูค่ะ</p>", next: step3 });
  }
  function step3() {
    show({ target: ".hs-b", step: 3, title: "คัดลอกข้อความ", html: "<p>ได้ข้อความฉบับเดิมไปวางในไลน์ ไม่ต้องกรอกใหม่ ลองกดดูค่ะ</p>", next: step4 });
  }
  function step4() {
    show({ target: ".hs-a", step: 4, title: "แก้ข้อมูลเดิม", html: "<p>ดึงข้อมูลเก่ากลับมาใส่ช่องกรอก เพื่อแก้หรือเติมต่อ ลองกดดูค่ะ</p>", next: done });
  }
  function done() {
    demo(false);
    show({
      title: "เรียบร้อย ✓",
      html: "<p>เมื่อกี้เป็นตัวอย่าง ของที่กรอกไว้ไม่เปลี่ยน</p><p style='margin-top:6px'>ดูวิธีใช้ซ้ำได้ที่หน้า Change log</p>",
      buttons: [["ดูอีกครั้ง", "", step1], ["เสร็จ", "go", end]]
    });
  }

  addEventListener("load", function () {
    setTimeout(function () {
      var force = /[?&]tutorial=1/.test(location.search), seen;
      try { seen = localStorage.getItem(KEY); } catch (e) { return; }
      // ไม่ขวางตอนเปิดลิงก์ส่งต่อข้อมูล (#h=)
      if ((seen && !force) || fromLink || !$("#historyPill")) return;
      welcome();
    }, 600);
  });
})();
