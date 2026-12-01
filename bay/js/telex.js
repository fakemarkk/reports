/* Bay telex parser / generator. Pure functions, no DOM. Works in browser and Node. */
(function (root) {
  'use strict';

  var FLT = /^[A-Z0-9]{2}\d{1,5}[A-Z]?$/;
  var FLT_OUT = /^[A-Z0-9]{2}\d{1,5}[A-Z]?(\/\d{1,2})?$/;
  var TIME = /^\d{4}\*?$/;
  var PAX = /^[\d-]+\/[\d-]+$/;
  var REG = /^[A-Z0-9-]{2,7}$/;
  var FIELDS = ['inFlt', 'reg', 'inTime', 'outFlt', 'outTime', 'pax'];
  var TOW_FIELDS = ['inFlt', 'reg', 'inTime'];

  function tokens(line) {
    var out = [], re = /\S+/g, m;
    while ((m = re.exec(line))) out.push({ v: m[0], s: m.index, e: m.index + m[0].length });
    return out;
  }

  function emptyFields() { return { inFlt: '', reg: '', inTime: '', outFlt: '', outTime: '', pax: '' }; }

  function parseRow(line, inTowSection) {
    var t = tokens(line.toUpperCase());
    if (t.length < 3) return null;
    if (!FLT.test(t[0].v) || !REG.test(t[1].v) || !TIME.test(t[2].v)) return null;
    var f = emptyFields(), spans = {};
    function set(k, a, b) { f[k] = line.slice(t[a].s, t[b].e).toUpperCase(); spans[k] = [t[a].s, t[b].e]; }
    set('inFlt', 0, 0); set('reg', 1, 1); set('inTime', 2, 2);
    var i = 3;
    // towing row: ... PARKING BAY xxx  /  ... BAY xxx
    var isTow = false, bayKw = -1;
    if (t[i] && t[i].v === 'PARKING' && t[i + 1] && t[i + 1].v === 'BAY') { isTow = true; bayKw = i; i += 2; }
    else if (t[i] && t[i].v === 'BAY') { isTow = true; bayKw = i; i += 1; }
    if (isTow) {
      var row = { kind: 'tow', text: line, fields: f, spans: spans, reqBay: '', pax: '', extra: '', remark: [], remarkStart: null };
      if (t[i]) { row.reqBay = t[i].v; i++; }
      if (t[i] && (PAX.test(t[i].v) || /^P\d+$/.test(t[i].v))) {
        row.pax = t[i].v; i++;
        // anything after the PAX / P-number is TG's request remark -> replaced by the bay in the reply
        if (t[i]) { row.remarkStart = t[i].s; row.remark = [line.slice(t[i].s).trim()]; }
      }
      row.extra = t[i] ? line.slice(t[i].s).trim() : '';
      row.towText = line.slice(t[bayKw].s).trim();
      return row;
    }
    if (t[i] && t[i].v === 'NIGHT' && t[i + 1] && t[i + 1].v === 'STOP') { set('outFlt', i, i + 1); i += 2; }
    else if (t[i] && FLT_OUT.test(t[i].v) && !PAX.test(t[i].v)) {
      set('outFlt', i, i); i++;
      if (t[i] && TIME.test(t[i].v)) { set('outTime', i, i); i++; }
    }
    if (t[i] && PAX.test(t[i].v)) { set('pax', i, i); i++; }
    var lastField = i - 1;
    return {
      kind: 'flight', text: line, fields: f, spans: spans,
      prefixEnd: t[lastField].e,
      remarkStart: t[i] ? t[i].s : null,
      remark: t[i] ? [line.slice(t[i].s).trim()] : [],
      inTowSection: !!inTowSection
    };
  }

  function parse(text) {
    var raw = String(text || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    while (raw.length && raw[raw.length - 1].trim() === '') raw.pop();
    var items = [], inTow = false, lastRow = null, period = null;
    raw.forEach(function (line) {
      var u = line.toUpperCase(), tr = u.trim(), it;
      if (tr === '') { it = { kind: 'blank', text: line }; lastRow = null; }
      else if (/^[-=_]{5,}$/.test(tr)) { it = { kind: 'dash', text: line }; }
      else if (/^BAY\b.*\bRQ\b/.test(tr) || /^BAY\s+(INT|INTER|DOM|DOMESTIC|INTERNATIONAL)\b/.test(tr)) { it = { kind: 'header', text: line }; }
      else if (/^(INTERNATIONAL|DOMESTIC)$/.test(tr)) { it = { kind: 'header', text: line }; }
      else if (/^PERIOD\b/.test(tr)) {
        it = { kind: 'header', text: line };
        var m = tr.match(/(\d{4})\s*-\s*(\d{4})/);
        if (m) period = { start: hm(m[1]), end: hm(m[2]) };
      }
      else if (/[:?]?\s*\bIN\b/.test(tr) && /\bREG\b/.test(tr) && /\b(REMARK|TIME)\b/.test(tr)) { it = { kind: 'colhead', text: line }; }
      else if (/TOWING/.test(tr) && !/^[A-Z0-9]{2}\d/.test(tr)) { it = { kind: 'towhead', text: line }; inTow = true; lastRow = null; }
      else if (/^PAGE\s*\d+$/.test(tr) || /^CONT\.?\s*PAGE\s*\d*$/.test(tr) || /^\.{2,}\s*CONT\.?\s*\.{2,}$/.test(tr) || /^\.*\s*CONT(INUE[D]?)?\s*\.*$/.test(tr)) {
        it = { kind: 'page', text: line };
      }
      else if (/^(STP\s+)?B?RGDS\b/.test(tr) || /^(STP\s+)?(BEST\s+)?REGARDS\b/.test(tr)) { it = { kind: 'sig', text: line }; }
      else if (/^ALL\s+PAX\b/.test(tr)) { it = { kind: 'footer', text: line }; }
      else {
        var row = parseRow(line, inTow);
        if (row) { it = row; lastRow = row; }
        else if (lastRow && /^\s{6,}\S/.test(line)) {
          it = { kind: 'cont', text: line, row: lastRow };
          if (lastRow.kind === 'flight') lastRow.remark.push(tr);
          else { lastRow.extra = (lastRow.extra ? lastRow.extra + ' / ' : '') + tr; if (lastRow.remarkStart != null) lastRow.remark.push(tr); }
        }
        else { it = { kind: 'unknown', text: line }; }
      }
      items.push(it);
    });
    var rows = [];
    items.forEach(function (it) {
      if (it.kind === 'flight' || it.kind === 'tow') {
        it.id = rows.length;
        it.orig = JSON.parse(JSON.stringify(it.fields));
        it.bay = '';
        it.removed = false;
        rows.push(it);
      }
    });
    // column template (most common start col for each field) used when a field was blank originally
    var tpl = {}, remarkCols = [];
    FIELDS.forEach(function (k) {
      var cols = rows.filter(function (r) { return r.kind === 'flight' && r.spans[k]; }).map(function (r) { return r.spans[k][0]; });
      tpl[k] = mode(cols);
    });
    rows.forEach(function (r) {
      if (r.kind === 'flight') remarkCols.push(r.remarkStart != null ? r.remarkStart : null);
    });
    var withRemark = remarkCols.filter(function (x) { return x != null; });
    tpl.remark = mode(withRemark);
    tpl.remarkMajority = withRemark.length * 2 > remarkCols.length;
    var pe = mode(rows.filter(function (r) { return r.kind === 'flight'; }).map(function (r) { return r.prefixEnd; }));
    tpl.bayCol = tpl.remarkMajority && tpl.remark != null ? tpl.remark : (pe != null ? pe + 2 : null);
    var te = mode(rows.filter(function (r) { return r.kind === 'tow'; }).map(function (r) { return r.text.replace(/\s+$/, '').length; }));
    tpl.towBayCol = te != null ? te + 2 : null;
    return { items: items, rows: rows, period: period, template: tpl };
  }

  function mode(arr) {
    if (!arr.length) return null;
    var c = {}, best = null, bc = 0;
    arr.forEach(function (x) { c[x] = (c[x] || 0) + 1; if (c[x] > bc) { bc = c[x]; best = x; } });
    return best;
  }

  function hm(s) { s = String(s || '').replace(/\D/g, ''); if (s.length !== 4) return null; return parseInt(s.slice(0, 2), 10) * 60 + parseInt(s.slice(2), 10); }

  function changedKeys(row) {
    var keys = row.kind === 'tow' ? TOW_FIELDS : FIELDS;
    return keys.filter(function (k) { return norm(row.fields[k]) !== norm(row.orig[k]); });
  }
  function norm(s) { return String(s || '').trim().toUpperCase().replace(/\s+/g, ' '); }

  function padTo(s, col) { while (s.length < col) s += ' '; return s; }

  function flightPrefix(row, tpl) {
    if (!changedKeys(row).length) return row.text.slice(0, row.prefixEnd);
    var s = '';
    FIELDS.forEach(function (k) {
      var v = norm(row.fields[k]);
      if (!v) return;
      if (k === 'outTime' && norm(row.fields.outFlt) === 'NIGHT STOP' && !row.spans.outTime) { /* fine */ }
      var want = row.spans[k] ? row.spans[k][0] : (tpl[k] != null ? tpl[k] : s.length + 2);
      var col = s.length ? Math.max(want, s.length + 1) : want;
      s = padTo(s, col) + v;
    });
    return s;
  }

  function towLine(row) {
    if (!changedKeys(row).length) return row.text.replace(/\s+$/, '');
    // splice changed fields into the original line, right to left
    var text = row.text;
    TOW_FIELDS.slice().reverse().forEach(function (k) {
      var sp = row.spans[k]; if (!sp) return;
      var v = norm(row.fields[k]) || '', oldLen = sp[1] - sp[0];
      var after = text.slice(sp[1]);
      if (v.length < oldLen) v = padTo(v, oldLen);
      else if (v.length > oldLen) {
        var extra = v.length - oldLen, m = after.match(/^ */)[0].length;
        var eat = Math.min(extra, Math.max(0, m - 1));
        after = after.slice(eat);
      }
      text = text.slice(0, sp[0]) + v + after;
    });
    return text.replace(/\s+$/, '');
  }

  function rowOutputLine(row, tpl) {
    var bay = norm(row.bay);
    if (row.kind === 'tow') {
      var base = towLine(row);
      if (row.remarkStart != null) {
        // replace the request remark with the bay, keeping its column
        var cut = base.length - (row.text.replace(/\s+$/, '').length - row.remarkStart);
        var pre = base.slice(0, cut).replace(/\s+$/, '');
        if (!bay) return pre;
        var rc = cut > pre.length ? cut : pre.length + 2;
        return padTo(pre, rc) + bay;
      }
      if (!bay) return base;
      var tc = tpl.towBayCol != null && tpl.towBayCol > base.length ? tpl.towBayCol : base.length + 1;
      return padTo(base, tc) + bay;
    }
    var pre = flightPrefix(row, tpl).replace(/\s+$/, '');
    if (!bay) return pre;
    var col = tpl.remarkMajority && row.remarkStart != null && !changedKeys(row).length ? row.remarkStart : tpl.bayCol;
    if (col == null || col <= pre.length) col = pre.length + 2;
    return padTo(pre, col) + bay;
  }

  /* opts: { signature: 'BRGDS/AOCC', addSignature: true (default: always end with the signature) } */
  function generate(doc, opts) {
    opts = opts || {};
    var sig = opts.signature == null ? 'BRGDS/AOCC' : String(opts.signature).trim().toUpperCase();
    var out = [], hadSig = false;
    doc.items.forEach(function (it) {
      switch (it.kind) {
        case 'colhead': out.push(it.text.replace(/:/g, '?').replace(/\s+$/, '')); break;
        case 'flight': case 'tow': if (!it.removed) out.push(rowOutputLine(it, doc.template)); break;
        case 'cont': break; // request remark continuation is dropped
        case 'sig': hadSig = true; if (sig) out.push(sig); break;
        default: out.push(it.text.replace(/\s+$/, ''));
      }
    });
    if (!hadSig && opts.addSignature !== false && sig) out.push(sig);
    return out.join('\n');
  }

  /* ---- warnings ---- */
  function bayKey(b) {
    b = norm(b); if (!b) return '';
    return b.split(/\s*->\s*|\s+|\(/)[0];
  }
  function windowOf(row, period, doc) {
    var a = hm(row.fields.inTime);
    if (a == null) return null;
    if (period && period.end != null && period.start != null && period.end < period.start && a < period.start - 360) a += 1440;
    if (row.kind === 'tow') {
      // tow time = aircraft starts occupying the new bay; holds it for 60 minutes only
      // (the towing row's flight number is itself the departure, leaving soon after the tow)
      return [a, a + 60];
    }
    var outF = norm(row.fields.outFlt), b = hm(row.fields.outTime);
    if (!outF || outF === 'NIGHT STOP' || b == null) return [a, a + 720, true];
    var m = outF.match(/\/(\d{1,2})$/);
    while (b < a) b += 1440;
    if (m && b - a < 60) b += 1440; // explicit next-day marker
    return [a, b];
  }
  function warnings(doc) {
    var w = [], active = doc.rows.filter(function (r) { return !r.removed; });
    active.forEach(function (r) {
      if (!norm(r.bay)) w.push({ type: 'empty', row: r.id, msg: label(r) + ' ยังไม่ได้ใส่หลุมจอด' });
    });
    var byBay = {};
    active.forEach(function (r) { var k = bayKey(r.bay); if (k) (byBay[k] = byBay[k] || []).push(r); });
    Object.keys(byBay).forEach(function (k) {
      var list = byBay[k];
      for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
        if (norm(list[i].fields.reg) && norm(list[i].fields.reg) === norm(list[j].fields.reg)) continue; // same aircraft
        var A = windowOf(list[i], doc.period, doc), B = windowOf(list[j], doc.period, doc);
        if (!A || !B) continue;
        if (A[0] < B[1] && B[0] < A[1]) {
          w.push({ type: 'overlap', row: list[i].id, row2: list[j].id, bay: k,
            msg: 'หลุม ' + k + ': ' + label(list[i]) + ' กับ ' + label(list[j]) + ' เวลาอาจทับกัน' + ((A[2] || B[2]) ? ' (มีลำที่ไม่มีเวลาออก)' : '') });
        }
      }
    });
    doc.items.forEach(function (it, i) { if (it.kind === 'unknown') w.push({ type: 'unknown', msg: 'บรรทัดที่อ่านไม่ออก (คงไว้ตามเดิม): ' + it.text.trim() }); });
    return w;
  }
  function label(r) { return norm(r.fields.inFlt) + ' ' + norm(r.fields.reg) + ' ' + norm(r.fields.inTime) + (r.kind === 'tow' ? ' (ลากเครื่อง)' : ''); }

  /* serialise user edits so they can be re-applied after re-parsing the same input */
  function exportEdits(doc) {
    return doc.rows.map(function (r) { return { f: r.fields, bay: r.bay, removed: r.removed }; });
  }
  function importEdits(doc, edits) {
    if (!edits || edits.length !== doc.rows.length) return false;
    doc.rows.forEach(function (r, i) { var e = edits[i]; if (!e) return; Object.keys(r.fields).forEach(function (k) { if (e.f && e.f[k] != null) r.fields[k] = e.f[k]; }); r.bay = e.bay || ''; r.removed = !!e.removed; });
    return true;
  }

  var api = { parse: parse, generate: generate, warnings: warnings, changedKeys: changedKeys, exportEdits: exportEdits, importEdits: importEdits, windowOf: windowOf, FIELDS: FIELDS, TOW_FIELDS: TOW_FIELDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BayTelex = api;
})(this);
