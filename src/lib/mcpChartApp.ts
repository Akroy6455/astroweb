// MCP App (Phase D): an interactive Tara Nirnay chart drawn inside the chat by
// hosts that support MCP Apps (extension io.modelcontextprotocol/ui, spec
// 2026-01-26). get_tara_nirnay, get_timing_of_events and
// get_timing_of_custom_question point to it via _meta.ui.resourceUri; the
// host renders this page in a sandboxed iframe and sends it the tool's result
// (ui/notifications/tool-result, with structuredContent). Hosts without MCP
// Apps ignore it and use the text result as before.
//
// Self-contained on purpose: the default MCP Apps CSP allows inline script and
// style only (no external files, no network), which is all this page needs.
// The script avoids template literals so it can live in this TS string.

export const CHART_APP_URI = 'ui://tara-nirnay/chart.html';
export const CHART_APP_MIME = 'text/html;profile=mcp-app';

export const CHART_APP_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tara Nirnay chart</title>
<style>
  :root {
    --tn-bg: #FCFBF8; --tn-panel: #F3EDE2; --tn-fg: #2E3131; --tn-muted: #5E7C7B;
    --tn-border: rgba(46, 49, 49, 0.15); --tn-accent: #A8823F; --tn-good: #15803d; --tn-bad: #b91c1c;
    --tn-band: rgba(46, 49, 49, 0.045); --tn-best: rgba(201, 168, 106, 0.22);
    color-scheme: light;
  }
  :root[data-theme="dark"] {
    --tn-bg: #171615; --tn-panel: #221f1b; --tn-fg: #ECE7DD; --tn-muted: #A9B8B6;
    --tn-border: rgba(255, 255, 255, 0.14); --tn-accent: #D4B67F; --tn-good: #4ade80; --tn-bad: #f87171;
    --tn-band: rgba(255, 255, 255, 0.05); --tn-best: rgba(212, 182, 127, 0.2);
    color-scheme: dark;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --tn-bg: #171615; --tn-panel: #221f1b; --tn-fg: #ECE7DD; --tn-muted: #A9B8B6;
      --tn-border: rgba(255, 255, 255, 0.14); --tn-accent: #D4B67F; --tn-good: #4ade80; --tn-bad: #f87171;
      --tn-band: rgba(255, 255, 255, 0.05); --tn-best: rgba(212, 182, 127, 0.2);
      color-scheme: dark;
    }
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background: var(--color-background-primary, var(--tn-bg));
    color: var(--color-text-primary, var(--tn-fg));
    font-family: var(--font-sans, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
    font-size: var(--font-text-sm-size, 14px);
    line-height: 1.4;
  }
  .wrap { padding: 14px 16px 12px; }
  .top { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 12px; }
  h1 { margin: 0; font-size: var(--font-heading-sm-size, 16px); font-weight: var(--font-weight-semibold, 600); }
  .sub { color: var(--color-text-secondary, var(--tn-muted)); font-size: 12px; margin-top: 2px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 4px; }
  .chip {
    border: 1px solid var(--color-border-primary, var(--tn-border)); border-radius: var(--border-radius-full, 999px);
    padding: 2px 10px; font-size: 12px; background: var(--color-background-secondary, var(--tn-panel));
  }
  .chip b { font-weight: var(--font-weight-semibold, 600); }
  button.open {
    font: inherit; font-size: 12px; font-weight: var(--font-weight-medium, 500); cursor: pointer; white-space: nowrap;
    border: 1px solid var(--color-border-primary, var(--tn-border)); border-radius: var(--border-radius-md, 8px);
    padding: 6px 10px; background: var(--color-background-secondary, var(--tn-panel)); color: inherit;
  }
  button.open:hover { border-color: var(--tn-accent); }
  .chart { position: relative; margin-top: 6px; }
  svg { display: block; width: 100%; height: 260px; overflow: visible; touch-action: pan-y; }
  svg:focus { outline: 2px solid var(--color-ring-primary, var(--tn-accent)); outline-offset: 2px; border-radius: 4px; }
  .axis { fill: var(--color-text-tertiary, var(--tn-muted)); font-size: 10px; }
  .grid { stroke: var(--color-border-secondary, var(--tn-border)); stroke-width: 1; }
  .zero { stroke: var(--color-text-tertiary, var(--tn-muted)); stroke-width: 1; stroke-dasharray: 3 3; }
  .band { fill: var(--tn-band); }
  .bandlabel { fill: var(--color-text-tertiary, var(--tn-muted)); font-size: 10px; font-weight: 600; }
  .best { fill: var(--tn-best); }
  .line { fill: none; stroke: var(--color-text-primary, var(--tn-fg)); stroke-width: 1.5; stroke-linejoin: round; }
  .pos { fill: var(--tn-good); fill-opacity: 0.28; }
  .neg { fill: var(--tn-bad); fill-opacity: 0.28; }
  .cursor { stroke: var(--tn-accent); stroke-width: 1; }
  .dot { fill: var(--tn-accent); stroke: var(--color-background-primary, var(--tn-bg)); stroke-width: 2; }
  .tip {
    position: absolute; pointer-events: none; min-width: 150px; max-width: 240px; padding: 8px 10px; font-size: 12px;
    background: var(--color-background-primary, var(--tn-bg)); border: 1px solid var(--color-border-primary, var(--tn-border));
    border-radius: var(--border-radius-md, 8px); box-shadow: var(--shadow-md, 0 4px 14px rgba(0,0,0,0.12)); display: none;
  }
  .tip .score { font-size: 16px; font-weight: 700; }
  .tip .muted, .legend, .msg { color: var(--color-text-secondary, var(--tn-muted)); }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 11px; margin-top: 6px; }
  .sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; vertical-align: -1px; margin-right: 4px; }
  .msg { padding: 28px 0; text-align: center; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
</head>
<body>
<div class="wrap" id="app">
  <div class="msg" id="msg">Waiting for the Tara Nirnay result…</div>
</div>
<script>
(function () {
  'use strict';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var QUESTION_TITLES = {
    'getting a job or career progress': 'When will I get a job?',
    'gaining wealth': 'When will I gain wealth?',
    'a committed relationship or marriage': 'When will I find a partner or marry?',
    'a generally good period': 'When will my good time come?'
  };
  var state = { data: null, active: -1 };

  // ---------- MCP Apps bridge (JSON-RPC 2.0 over postMessage) ----------
  var nextId = 1;
  var pending = {};
  function send(msg) { window.parent.postMessage(msg, '*'); }
  function request(method, params) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      pending[id] = { resolve: resolve, reject: reject };
      send({ jsonrpc: '2.0', id: id, method: method, params: params || {} });
      setTimeout(function () {
        if (pending[id]) { delete pending[id]; reject({ code: -1, message: 'timeout' }); }
      }, 8000);
    });
  }
  function notify(method, params) { send({ jsonrpc: '2.0', method: method, params: params || {} }); }

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    var m = e.data;
    if (!m || m.jsonrpc !== '2.0') return;
    if (m.id !== undefined && !m.method) {
      var p = pending[m.id];
      if (p) { delete pending[m.id]; if (m.error) p.reject(m.error); else p.resolve(m.result); }
      return;
    }
    if (m.method === 'ui/notifications/tool-result') onResult(m.params || {});
    else if (m.method === 'ui/notifications/host-context-changed') applyContext(m.params || {});
    else if (m.method === 'ui/notifications/tool-cancelled') showMessage('The calculation was cancelled.');
    else if ((m.method === 'ui/resource-teardown' || m.method === 'ping') && m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, result: {} });
  });

  function applyContext(ctx) {
    if (!ctx) return;
    var root = document.documentElement;
    if (ctx.theme === 'light' || ctx.theme === 'dark') root.setAttribute('data-theme', ctx.theme);
    var styles = ctx.styles || {};
    var vars = styles.variables || {};
    Object.keys(vars).forEach(function (k) { if (vars[k]) root.style.setProperty(k, vars[k]); });
    if (styles.css && styles.css.fonts) {
      var el = document.getElementById('host-fonts') || document.createElement('style');
      el.id = 'host-fonts';
      el.textContent = styles.css.fonts;
      document.head.appendChild(el);
    }
  }

  var initParams = {
    protocolVersion: '2026-01-26',
    appInfo: { name: 'tara-nirnay-chart', version: '1.0.0' },
    clientInfo: { name: 'tara-nirnay-chart', version: '1.0.0' },
    appCapabilities: { availableDisplayModes: ['inline'] },
    capabilities: {}
  };
  request('ui/initialize', initParams)
    .catch(function (err) {
      // Some hosts name the handshake "initialize"
      if (err && err.code === -32601) return request('initialize', initParams);
      throw err;
    })
    .then(function (result) { applyContext(result && result.hostContext); })
    .catch(function () { /* no handshake: still render whatever arrives */ })
    .then(function () { notify('ui/notifications/initialized'); });

  var sizeTimer = null;
  function reportSize() {
    clearTimeout(sizeTimer);
    sizeTimer = setTimeout(function () {
      var d = document.documentElement;
      notify('ui/notifications/size-changed', { width: Math.ceil(d.scrollWidth), height: Math.ceil(d.scrollHeight) });
    }, 50);
  }
  if (window.ResizeObserver) new ResizeObserver(reportSize).observe(document.documentElement);
  window.addEventListener('resize', function () { if (state.data) draw(); });

  function openLink(url) {
    request('ui/open-link', { url: url }).catch(function () { window.open(url, '_blank', 'noopener'); });
  }

  // ---------- data ----------
  function onResult(result) {
    var sc = result.structuredContent;
    if (!sc && result.content && result.content[0] && result.content[0].text) {
      try { sc = JSON.parse(result.content[0].text); } catch (err) { sc = null; }
    }
    if (result.isError || !sc) {
      showMessage((result.content && result.content[0] && result.content[0].text) || 'No chart data in this result.');
      return;
    }
    var months = sc.monthlyTransitWeightedScore || sc.monthlyScore || [];
    if (!months.length) { showMessage('No months in this result.'); return; }
    state.data = {
      title: sc.question
        ? (QUESTION_TITLES[sc.question] || ('Timing of Events: ' + sc.question))
        : 'Net Dasha Flow (Tara Nirnay)',
      kind: sc.question ? 'Uttar · Timing of Events' : 'Tara Dasha Nirnay',
      months: months.map(function (m) {
        return {
          month: m.month, dasha: m.dasha || '', score: Number(m.score) || 0,
          mult: m.multipliers ? m.multipliers.total : m.multiplierTotal,
          factors: (m.factors || []).slice(0, 3)
        };
      }),
      best: (sc.bestWindows || []).slice(0, 3),
      bestYear: sc.bestYear, hardestYear: sc.hardestYear,
      link: sc.chartLink
    };
    state.active = -1;
    render();
  }

  function showMessage(text) {
    document.getElementById('app').innerHTML = '';
    var div = document.createElement('div');
    div.className = 'msg';
    div.textContent = text;
    document.getElementById('app').appendChild(div);
  }

  function monthLabel(ym) { var p = ym.split('-'); return MONTHS[Number(p[1]) - 1] + ' ' + p[0]; }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    return e;
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // ---------- page ----------
  function render() {
    var d = state.data;
    var app = document.getElementById('app');
    app.innerHTML = '';

    var top = el('div', { class: 'top' });
    var head = el('div');
    head.appendChild(el('h1', {}, d.title));
    head.appendChild(el('div', { class: 'sub' }, d.kind + ' · ' + monthLabel(d.months[0].month) + ' to ' + monthLabel(d.months[d.months.length - 1].month)));
    top.appendChild(head);
    if (d.link) {
      var btn = el('button', { class: 'open', type: 'button' }, 'Open full chart on taranirnay.com ↗');
      btn.addEventListener('click', function () { openLink(d.link); });
      top.appendChild(btn);
    }
    app.appendChild(top);

    var chips = el('div', { class: 'chips' });
    function chip(label, value) {
      var c = el('span', { class: 'chip' });
      c.appendChild(document.createTextNode(label + ' '));
      c.appendChild(el('b', {}, value));
      chips.appendChild(c);
    }
    if (d.bestYear) chip('Best year', d.bestYear.year + ' (' + d.bestYear.averageScore + ')');
    if (d.hardestYear) chip('Hardest year', d.hardestYear.year + ' (' + d.hardestYear.averageScore + ')');
    if (d.best[0]) chip('Best window', monthLabel(d.best[0].from) + (d.best[0].to !== d.best[0].from ? ' – ' + monthLabel(d.best[0].to) : '') + ' (' + d.best[0].averageScore + ')');
    if (chips.childNodes.length) app.appendChild(chips);

    var chart = el('div', { class: 'chart' });
    chart.appendChild(s('svg', { id: 'svg', role: 'img', tabindex: '0', 'aria-label': d.title + '. Use the left and right arrow keys to read each month.' }));
    chart.appendChild(el('div', { class: 'tip', id: 'tip', 'aria-hidden': 'true' }));
    chart.appendChild(el('div', { class: 'sr', id: 'live', 'aria-live': 'polite' }));
    app.appendChild(chart);

    var legend = el('div', { class: 'legend' });
    legend.innerHTML = '<span><span class="sw" style="background:var(--tn-good);opacity:.5"></span>Favourable</span>' +
      '<span><span class="sw" style="background:var(--tn-bad);opacity:.5"></span>Challenging</span>' +
      '<span><span class="sw" style="background:var(--tn-best)"></span>Best windows</span>' +
      '<span>Shaded bands: Mahadasha periods · scores are not capped at ±100</span>';
    app.appendChild(legend);

    // Text version for screen readers
    var sr = el('div', { class: 'sr' });
    sr.textContent = d.best.map(function (w) { return 'Best window ' + monthLabel(w.from) + ' to ' + monthLabel(w.to) + ', average score ' + w.averageScore + ', ' + w.dasha + '.'; }).join(' ');
    app.appendChild(sr);

    draw();
    var svg = document.getElementById('svg');
    svg.addEventListener('pointermove', function (e) { pick(e.clientX); });
    svg.addEventListener('pointerdown', function (e) { pick(e.clientX); });
    svg.addEventListener('pointerleave', function () { if (document.activeElement !== svg) { state.active = -1; drawCursor(); } });
    svg.addEventListener('keydown', function (e) {
      var n = d.months.length;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (state.active < 0) state.active = e.key === 'ArrowRight' ? 0 : n - 1;
        else state.active = Math.max(0, Math.min(n - 1, state.active + (e.key === 'ArrowRight' ? 1 : -1)));
        drawCursor(true);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault(); state.active = e.key === 'Home' ? 0 : n - 1; drawCursor(true);
      }
    });
    svg.addEventListener('blur', function () { state.active = -1; drawCursor(); });
  }

  var geom = null;
  function niceStep(range) {
    var steps = [10, 20, 25, 50, 100, 200];
    for (var i = 0; i < steps.length; i++) if (range / steps[i] <= 6) return steps[i];
    return 500;
  }

  function draw() {
    var d = state.data;
    var svg = document.getElementById('svg');
    if (!svg) return;
    var W = Math.max(280, svg.clientWidth || 600), H = 260;
    var padL = 38, padR = 8, padT = 18, padB = 22;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var n = d.months.length;
    var scores = d.months.map(function (m) { return m.score; });
    var lo = Math.min(0, Math.min.apply(null, scores)), hi = Math.max(0, Math.max.apply(null, scores));
    var step = niceStep(hi - lo || 1);
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    if (hi === lo) hi = lo + step;
    var x = function (i) { return padL + (n === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1)); };
    var y = function (v) { return padT + ((hi - v) * (H - padT - padB)) / (hi - lo); };
    var colW = n > 1 ? (W - padL - padR) / (n - 1) : 20;
    geom = { x: x, y: y, padL: padL, padR: padR, W: W, H: H, padT: padT, padB: padB, colW: colW };

    // Mahadasha bands
    var start = 0;
    var bandIndex = 0;
    for (var i = 1; i <= n; i++) {
      var md = function (k) { return (d.months[k].dasha || '').split('/')[0]; };
      if (i === n || md(i) !== md(start)) {
        var x0 = Math.max(padL, x(start) - colW / 2), x1 = Math.min(W - padR, x(i - 1) + colW / 2);
        if (bandIndex % 2 === 0) svg.appendChild(s('rect', { class: 'band', x: x0, y: padT, width: Math.max(0, x1 - x0), height: H - padT - padB }));
        if (x1 - x0 > 34) svg.appendChild(s('text', { class: 'bandlabel', x: x0 + 4, y: padT - 5 }, md(start) + ' MD'));
        bandIndex++;
        start = i;
      }
    }

    // Best windows
    d.best.forEach(function (w) {
      var a = -1, b = -1;
      d.months.forEach(function (m, k) { if (m.month >= w.from && m.month <= w.to) { if (a < 0) a = k; b = k; } });
      if (a < 0) return;
      var bx0 = Math.max(padL, x(a) - colW / 2), bx1 = Math.min(W - padR, x(b) + colW / 2);
      svg.appendChild(s('rect', { class: 'best', x: bx0, y: padT, width: Math.max(2, bx1 - bx0), height: H - padT - padB }));
    });

    // Grid and y labels
    for (var v = lo; v <= hi + 1e-9; v += step) {
      svg.appendChild(s('line', { class: v === 0 ? 'zero' : 'grid', x1: padL, x2: W - padR, y1: y(v), y2: y(v) }));
      svg.appendChild(s('text', { class: 'axis', x: padL - 6, y: y(v) + 3, 'text-anchor': 'end' }, String(v)));
    }

    // x labels: January of each year (or the first month)
    var lastLabelX = -100;
    d.months.forEach(function (m, k) {
      var mm = m.month.split('-');
      if ((mm[1] === '01' || k === 0) && x(k) - lastLabelX > 34) {
        svg.appendChild(s('text', { class: 'axis', x: x(k), y: H - 6, 'text-anchor': k === 0 ? 'start' : 'middle' }, mm[0]));
        lastLabelX = x(k);
      }
    });

    // Area above / below zero, and the line
    var pts = d.months.map(function (m, k) { return x(k) + ',' + y(m.score); });
    var area = 'M' + x(0) + ',' + y(0) + ' L' + pts.join(' L') + ' L' + x(n - 1) + ',' + y(0) + ' Z';
    var defs = s('defs');
    var cpTop = s('clipPath', { id: 'above' }); cpTop.appendChild(s('rect', { x: 0, y: 0, width: W, height: y(0) }));
    var cpBot = s('clipPath', { id: 'below' }); cpBot.appendChild(s('rect', { x: 0, y: y(0), width: W, height: H }));
    defs.appendChild(cpTop); defs.appendChild(cpBot); svg.appendChild(defs);
    svg.appendChild(s('path', { class: 'pos', d: area, 'clip-path': 'url(#above)' }));
    svg.appendChild(s('path', { class: 'neg', d: area, 'clip-path': 'url(#below)' }));
    svg.appendChild(s('path', { class: 'line', d: 'M' + pts.join(' L') }));

    svg.appendChild(s('line', { class: 'cursor', id: 'cursor', x1: 0, x2: 0, y1: padT, y2: H - padB, visibility: 'hidden' }));
    svg.appendChild(s('circle', { class: 'dot', id: 'dot', r: 4, cx: 0, cy: 0, visibility: 'hidden' }));
    drawCursor();
  }

  function pick(clientX) {
    var svg = document.getElementById('svg');
    var r = svg.getBoundingClientRect();
    var px = ((clientX - r.left) * geom.W) / r.width;
    var n = state.data.months.length;
    var k = Math.round(((px - geom.padL) * (n - 1)) / (geom.W - geom.padL - geom.padR));
    state.active = Math.max(0, Math.min(n - 1, k));
    drawCursor();
  }

  function drawCursor(announce) {
    var cursor = document.getElementById('cursor'), dot = document.getElementById('dot'), tip = document.getElementById('tip');
    if (!cursor || !geom) return;
    if (state.active < 0) {
      cursor.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.style.display = 'none';
      return;
    }
    var m = state.data.months[state.active];
    var cx = geom.x(state.active), cy = geom.y(m.score);
    cursor.setAttribute('x1', cx); cursor.setAttribute('x2', cx); cursor.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('visibility', 'visible');

    tip.innerHTML = '';
    tip.appendChild(el('div', { class: 'muted' }, monthLabel(m.month) + ' · ' + m.dasha));
    var sc = el('div', { class: 'score' }, (m.score > 0 ? '+' : '') + m.score);
    sc.style.color = m.score >= 0 ? 'var(--tn-good)' : 'var(--tn-bad)';
    tip.appendChild(sc);
    if (m.mult !== undefined && m.mult !== null) tip.appendChild(el('div', { class: 'muted' }, 'Total multiplier ×' + m.mult));
    m.factors.forEach(function (f) { tip.appendChild(el('div', {}, '• ' + f.factor + ' (×' + f.multiplier + ')')); });
    tip.style.display = 'block';
    var svg = document.getElementById('svg');
    var r = svg.getBoundingClientRect();
    var scale = r.width / geom.W;
    var left = cx * scale + 12;
    if (left + tip.offsetWidth > r.width) left = cx * scale - tip.offsetWidth - 12;
    tip.style.left = Math.max(0, left) + 'px';
    tip.style.top = Math.max(0, cy * scale - 30) + 'px';
    if (announce) {
      document.getElementById('live').textContent = monthLabel(m.month) + ', score ' + m.score + ', ' + m.dasha +
        (m.factors.length ? ', ' + m.factors.map(function (f) { return f.factor; }).join(', ') : '');
    }
  }
})();
</script>
</body>
</html>`;
