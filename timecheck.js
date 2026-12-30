/* ตรวจช่องเวลา (input.t): ต้องเป็น 00.00–23.59
   ผิด → ช่องแดง + ข้อความใต้ช่อง และกดคัดลอก/แชร์/สร้างไฟล์ไม่ได้จนกว่าจะแก้
   หน้าที่ใช้ค่าจากร่างที่ไม่มีช่องให้เห็น (หน้า Word) เติมรายการตรวจผ่าน window.TIME_EXTRA() → [[ชื่อช่อง, ค่า], ...] */
(function () {
  var MSG = "เวลาไม่ถูกต้อง (00.00–23.59)";
  var BLOCK = "button.copy,button.share,button.img,button.doc,button.word,button.wordbtn,button.dl";

  function valid(x) {
    x = String(x == null ? "" : x).trim().replace(/[:,]/g, ".");
    if (!x) return true;
    var m = /^(\d{1,2})(?:\.(\d{0,2}))?$/.exec(x) || /^(\d{1,2})(\d{2})$/.exec(x);
    return !!m && +m[1] <= 23 && +(m[2] || 0) <= 59;
  }

  var css = document.createElement("style");
  css.textContent = "input.t.tc-bad{border-color:#d93025!important;box-shadow:0 0 0 2px rgba(217,48,37,.45)!important}" +
    ".tc-msg{display:block;margin-top:3px;font-size:12px;font-weight:600;line-height:1.35;color:var(--err-ink,#b3261e)}";
  document.head.appendChild(css);

  function msgOf(el) {
    var n = el.nextElementSibling;
    return n && n.classList.contains("tc-msg") ? n : null;
  }
  function mark(el) {
    var bad = !valid(el.value), m = msgOf(el);
    el.classList.toggle("tc-bad", bad);
    if (bad) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid");
    if (bad && !m) {
      m = document.createElement("span");
      m.className = "tc-msg";
      m.textContent = MSG;
      el.insertAdjacentElement("afterend", m);
    } else if (!bad && m) m.remove();
    return bad;
  }
  function inputs() { return [].slice.call(document.querySelectorAll("input.t")); }
  function scan() { inputs().forEach(function (el) { if (el !== document.activeElement) mark(el); }); }
  function later() { setTimeout(scan, 0); }

  function name(el) {
    var l = el.closest("label"), t = "";
    if (l) {
      var c = l.cloneNode(true);
      [].forEach.call(c.querySelectorAll(".tc-msg,input,select"), function (n) { n.remove(); });
      t = c.textContent.replace(/\s+/g, " ").trim();
    }
    return t || el.id || "เวลา";
  }

  function problems() {
    var out = [];
    inputs().forEach(function (el) {
      if (el.disabled || !el.getClientRects().length) return; // ช่องที่ซ่อน/ปิดอยู่ ไม่ได้อยู่ในรายงาน
      if (mark(el)) out.push({ label: name(el), value: el.value, el: el });
    });
    if (typeof window.TIME_EXTRA === "function") {
      try {
        window.TIME_EXTRA().forEach(function (p) {
          if (!valid(p[1])) out.push({ label: p[0], value: p[1], el: null });
        });
      } catch (e) {}
    }
    return out;
  }

  // ทำงานก่อน onclick ของปุ่ม (capture ที่ window)
  window.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest(BLOCK) : null;
    if (b) {
      var bad = problems();
      if (bad.length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        alert("ยังส่งไม่ได้ " + MSG + "\n\n" + bad.map(function (p) { return "• " + p.label + ": " + p.value; }).join("\n"));
        if (bad[0].el) { bad[0].el.scrollIntoView({ block: "center" }); bad[0].el.focus(); }
        return;
      }
    }
    later(); // ปุ่มล้าง/นำเข้า/เพิ่มเที่ยว เปลี่ยนค่าช่องด้วยโปรแกรม
  }, true);

  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.matches && el.matches("input.t.tc-bad")) mark(el); // ระหว่างพิมพ์: ลบคำเตือนเมื่อถูกแล้ว ไม่ขึ้นเตือนก่อนพิมพ์จบ
  });
  document.addEventListener("focusout", function (e) {
    var el = e.target;
    if (el.matches && el.matches("input.t")) setTimeout(function () { mark(el); }, 0); // หลังหน้าจัดรูปแบบแล้ว
  });
  window.addEventListener("load", function () { scan(); setTimeout(scan, 600); });
  window.addEventListener("pageshow", later);
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      for (var j = 0; j < list[i].addedNodes.length; j++) {
        var n = list[i].addedNodes[j];
        if (n.nodeType === 1 && !n.classList.contains("tc-msg") && (n.matches("input.t") || n.querySelector("input.t"))) return later();
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });

  window.TimeCheck = { valid: valid, problems: problems, scan: scan };
})();
