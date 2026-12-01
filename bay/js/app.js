(function () {
  'use strict';
  var T = window.BayTelex, KEY = 'bayTelex.v1';
  var $ = function (id) { return document.getElementById(id); };
  var doc = null;
  var LABELS = { inFlt: 'ขาเข้า (IN)', reg: 'ทะเบียน', inTime: 'เวลาเข้า', outFlt: 'ขาออก (OUT)', outTime: 'เวลาออก', pax: 'ผู้โดยสาร' };

  // Clearly fake demo data (not real flights)
  var DEMO = [
    'BAY INT RQ',
    '                    INTERNATIONAL',
    'PERIOD          0401-1400 LT / 01JAN00           PAGE   1',
    '--------------------------------------------------------------------',
    ': IN  : REG : TIME  : OUT : TIME :  TTL PAX : REMARK',
    '--------------------------------------------------------------------',
    'XX101   AAA   0500   XX102   0700   100/100   RQ C',
    'XX103   BBB   0530   XX104   0800   120/90    SAT-1',
    'XX105   CCC   0600                  80/0      RQ C/D',
    '                                              NEAR XX101',
    '**TOWING AIRCRAFT**',
    'XX200   DDD   0615   PARKING BAY  B1    P50',
    '--------------------------------------------------------------------',
    'ALL PAX FLT RQ BRIDGE',
    'STP RGDS/DEMO'
  ].join('\n');

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ input: $('input').value, edits: doc ? T.exportEdits(doc) : null, sig: $('sig').value, addSig: $('addSig').checked }));
    } catch (e) { /* storage full / disabled: ignore */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function doParse(edits) {
    doc = T.parse($('input').value);
    if (edits) T.importEdits(doc, edits);
    var nF = doc.rows.filter(function (r) { return r.kind === 'flight'; }).length;
    var nT = doc.rows.length - nF;
    if (!doc.rows.length) {
      $('parseInfo').textContent = $('input').value.trim() ? 'ไม่เจอแถวเที่ยวบินเลย ลองเช็กว่าก๊อปมาครบไหม' : '';
      $('step2').classList.add('hidden'); $('step3').classList.add('hidden');
      save(); return;
    }
    $('parseInfo').textContent = 'อ่านได้ ' + nF + ' เที่ยวบิน' + (nT ? ' และลากเครื่อง ' + nT + ' แถว' : '');
    renderRows();
    $('step2').classList.remove('hidden'); $('step3').classList.remove('hidden');
    refresh();
  }

  function colHead(kind) {
    var h = el('div', 'row colhead' + (kind === 'tow' ? ' tow' : ''));
    var cols = kind === 'tow' ? ['', 'เที่ยวบิน', 'ทะเบียน', 'เวลา', 'ที่ขอ / รายละเอียดเดิม', 'หลุมจอด', '']
      : ['', 'IN', 'REG', 'TIME', 'OUT', 'TIME', 'PAX', 'ที่ขอ (REMARK)', 'หลุมจอด', ''];
    cols.forEach(function (c) { h.appendChild(el('div', '', c)); });
    return h;
  }

  function renderRows() {
    var box = $('rows'); box.innerHTML = '';
    var lastKind = null, n = 0;
    doc.items.forEach(function (it) {
      if (it.kind === 'towhead') { box.appendChild(el('div', 'sect', 'ลากเครื่อง (TOWING AIRCRAFT)')); lastKind = null; return; }
      if (it.kind !== 'flight' && it.kind !== 'tow') return;
      if (lastKind !== it.kind) { box.appendChild(colHead(it.kind)); lastKind = it.kind; }
      box.appendChild(renderRow(it, ++n));
    });
    var unk = doc.items.filter(function (i) { return i.kind === 'unknown'; });
    var ub = $('unknownBox');
    if (unk.length) {
      ub.innerHTML = ''; ub.appendChild(el('b', '', 'บรรทัดที่อ่านไม่ออก ' + unk.length + ' บรรทัด — จะคงไว้ใน telex ส่งกลับตามเดิม'));
      ub.appendChild(el('pre', '', unk.map(function (u) { return u.text; }).join('\n')));
      ub.classList.remove('hidden');
    } else ub.classList.add('hidden');
  }

  function fieldInput(row, k) {
    var wrap = el('div');
    wrap.appendChild(el('label', 'ml', LABELS[k]));
    var inp = el('input', 'f'); inp.type = 'text'; inp.value = row.fields[k]; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('aria-label', LABELS[k]);
    inp.dataset.k = k;
    inp.addEventListener('input', function () {
      row.fields[k] = inp.value.toUpperCase();
      markChanged(row, inp, k); refresh();
      if (k === 'outFlt' || k === 'outTime') updateNightBtn(row);
    });
    markChanged(row, inp, k);
    wrap.appendChild(inp);
    return wrap;
  }
  function markChanged(row, inp, k) {
    var ch = T.changedKeys(row).indexOf(k) >= 0;
    inp.classList.toggle('changed', ch);
    inp.title = ch ? 'เดิม: ' + (row.orig[k] || '(ว่าง)') : '';
  }

  function isNight(row) { return row.fields.outFlt.trim().toUpperCase() === 'NIGHT STOP'; }
  function canNight(row) { return row.kind === 'flight' && !row.orig.outFlt; }
  function setNight(row, on) {
    row.fields.outFlt = on ? 'NIGHT STOP' : '';
    if (on) row.fields.outTime = '';
    var node = row._node; if (!node) return;
    var inp = node.querySelector('input[data-k=outFlt]'); inp.value = row.fields.outFlt; markChanged(row, inp, 'outFlt');
    var t = node.querySelector('input[data-k=outTime]'); t.value = row.fields.outTime; markChanged(row, t, 'outTime');
    updateNightBtn(row);
  }
  function updateNightBtn(row) {
    var b = row._nightBtn; if (b) b.textContent = isNight(row) ? 'เอา NIGHT STOP ออก' : 'NIGHT STOP';
  }

  function renderRow(row, n) {
    var r = el('div', 'row' + (row.kind === 'tow' ? ' tow' : ''));
    row._node = r;
    r.appendChild(el('div', 'idx', String(n)));
    (row.kind === 'tow' ? T.TOW_FIELDS : T.FIELDS).forEach(function (k) { r.appendChild(fieldInput(row, k)); });
    var req = row.kind === 'tow' ? [row.towText].join('') : row.remark.join('\n');
    var rq = el('div', 'req', req);
    rq.title = 'ที่การบินไทยขอ (จะไม่ถูกส่งกลับ)';
    r.appendChild(rq);
    var bw = el('div', 'baywrap');
    bw.appendChild(el('label', 'ml', 'หลุมจอด'));
    var bay = el('input', 'bay'); bay.type = 'text'; bay.value = row.bay; bay.autocomplete = 'off'; bay.spellcheck = false;
    bay.placeholder = 'หลุม'; bay.setAttribute('aria-label', 'หลุมจอด ' + row.fields.inFlt);
    bay.setAttribute('autocapitalize', 'characters');
    bay.addEventListener('input', function () {
      var p = bay.selectionStart, up = bay.value.toUpperCase();
      if (up !== bay.value) { bay.value = up; try { bay.setSelectionRange(p, p); } catch (e) {} }
      row.bay = up; refresh();
    });
    bay.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var all = Array.prototype.slice.call(document.querySelectorAll('input.bay'));
        var nx = all[all.indexOf(bay) + 1]; if (nx) nx.focus(); else $('btnCopy').focus();
      }
    });
    bw.appendChild(bay); r.appendChild(bw);
    row._bay = bay;
    var acts = el('div', 'acts');
    var rm = el('button', '', row.removed ? 'เอากลับมา' : 'ตัดออก');
    rm.type = 'button';
    rm.title = 'ไม่ใส่แถวนี้ใน telex ส่งกลับ (กดอีกครั้งเพื่อเอากลับ)';
    rm.addEventListener('click', function () {
      row.removed = !row.removed; rm.textContent = row.removed ? 'เอากลับมา' : 'ตัดออก';
      r.classList.toggle('removed', row.removed); refresh();
    });
    acts.appendChild(rm);
    if (canNight(row)) {
      var nb = el('button', ''); nb.type = 'button'; row._nightBtn = nb;
      nb.addEventListener('click', function () { setNight(row, !isNight(row)); refresh(); });
      acts.appendChild(nb); updateNightBtn(row);
    }
    r.appendChild(acts);
    r.classList.toggle('removed', row.removed);
    return r;
  }

  function opts() { return { signature: $('sig').value, addSignature: $('addSig').checked }; }

  function refresh() {
    if (!doc) return;
    $('output').textContent = T.generate(doc, opts());
    $('copyMsg').textContent = '';
    var w = T.warnings(doc);
    var bad = {};
    w.forEach(function (x) { if (x.type === 'overlap') { bad[x.row] = 1; bad[x.row2] = 1; } });
    doc.rows.forEach(function (r) { if (r._bay) r._bay.classList.toggle('bad', !!bad[r.id]); });
    var box = $('warnings'); box.innerHTML = '';
    var groups = [
      ['overlap', 'หลุมเดียวกัน เวลาอาจทับกัน (ประมาณจากเวลาเข้า–ออก)'],
      ['empty', 'ยังไม่ได้ใส่หลุม'],
      ['unknown', 'บรรทัดที่อ่านไม่ออก']
    ];
    var any = false;
    groups.forEach(function (g) {
      var list = w.filter(function (x) { return x.type === g[0]; });
      if (!list.length) return; any = true;
      var d = el('div', 'w'); d.appendChild(el('b', '', g[1] + ' (' + list.length + ')'));
      var ul = el('ul');
      list.slice(0, 30).forEach(function (x) { ul.appendChild(el('li', '', x.msg)); });
      if (list.length > 30) ul.appendChild(el('li', '', '… และอีก ' + (list.length - 30)));
      d.appendChild(ul); box.appendChild(d);
    });
    if (!any) box.appendChild(el('div', 'okmsg', '✓ ใส่หลุมครบ ไม่เจอหลุมซ้ำเวลาทับกัน'));
    save();
    return w;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); }
      document.body.removeChild(ta);
    });
  }

  $('btnParse').addEventListener('click', function () {
    // keep bays/edits already typed for rows that are still in the pasted text
    var keep = {};
    if (doc) doc.rows.forEach(function (r) { keep[r.kind + '|' + r.orig.inFlt + '|' + r.orig.reg + '|' + r.orig.inTime] = { f: r.fields, bay: r.bay, removed: r.removed }; });
    doParse(null);
    var n = 0;
    doc.rows.forEach(function (r) {
      var e = keep[r.kind + '|' + r.orig.inFlt + '|' + r.orig.reg + '|' + r.orig.inTime];
      if (e) { r.fields = JSON.parse(JSON.stringify(e.f)); r.bay = e.bay; r.removed = e.removed; n++; }
    });
    if (n) { renderRows(); refresh(); }
  });
  $('btnDemo').addEventListener('click', function () {
    if ($('input').value.trim() && !confirm('จะแทนที่ข้อความที่วางไว้ด้วยตัวอย่างสมมติ ตกลงไหม?')) return;
    $('input').value = DEMO; doParse(null);
  });
  $('btnClear').addEventListener('click', function () {
    if (!confirm('ล้าง telex และหลุมที่ใส่ไว้ทั้งหมด?')) return;
    $('input').value = ''; doc = null;
    try { localStorage.removeItem(KEY); } catch (e) {}
    $('step2').classList.add('hidden'); $('step3').classList.add('hidden');
    $('parseInfo').textContent = 'ล้างแล้ว'; $('copyMsg').textContent = '';
  });
  $('input').addEventListener('input', function () { save(); });
  $('sig').addEventListener('input', function () { refresh(); });
  $('addSig').addEventListener('change', function () { refresh(); });
  $('btnNightAll').addEventListener('click', function () { doc.rows.forEach(function (r) { if (canNight(r) && !isNight(r)) setNight(r, true); }); refresh(); });
  $('btnNightNone').addEventListener('click', function () { doc.rows.forEach(function (r) { if (canNight(r) && isNight(r)) setNight(r, false); }); refresh(); });
  $('btnCopy').addEventListener('click', function () {
    var w = refresh() || [];
    var text = $('output').textContent;
    var msg = $('copyMsg');
    copyText(text).then(function () {
      var n = w.filter(function (x) { return x.type !== 'unknown'; }).length;
      msg.textContent = n ? '✓ คัดลอกแล้ว — แต่มีเรื่องที่ควรเช็ก ' + n + ' ข้อ (ดูกล่องสีส้มด้านบน)' : '✓ คัดลอกแล้ว นำไปวางในโปรแกรม telex ได้เลย';
    }, function () { msg.textContent = 'คัดลอกอัตโนมัติไม่ได้ ให้ลากเลือกข้อความในกล่องดำแล้วกด Ctrl+C แทน'; });
  });
  $('btnDownload').addEventListener('click', function () {
    var text = $('output').textContent.replace(/\n/g, '\r\n') + '\r\n';
    var m = text.match(/PERIOD\s+(\d{4})-(\d{4}).*?(\d{2}[A-Z]{3}\d{2})/);
    var kind = (text.match(/^BAY\s+(\S+)/) || [])[1] || 'BAY';
    var name = 'bay-' + kind + (m ? '-' + m[3] + '-' + m[1] : '') + '.txt';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });

  // restore
  var st = load();
  if (st) {
    if (st.sig != null) $('sig').value = st.sig;
    $('addSig').checked = !!st.addSig;
    if (st.input) { $('input').value = st.input; doParse(st.edits); $('parseInfo').textContent += ' (เปิดงานที่ทำค้างไว้)'; }
  }
})();
