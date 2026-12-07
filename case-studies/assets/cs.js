// Renders one case-study document from ./data.json. The page picks the document with <body data-doc="...">.
tailwind.config = {
  theme: { extend: { fontFamily: {
    sans: ['"Plus Jakarta Sans"', '-apple-system', 'sans-serif'],
    mono: ['"Geist Mono"', 'monospace'],
  } } }
};
document.head.insertAdjacentHTML('beforeend', `<style>
body{background-color:#fafaf9;background-size:32px 32px;background-image:linear-gradient(to right,rgba(0,0,0,.03) 1px,transparent 1px),linear-gradient(to bottom,rgba(0,0,0,.03) 1px,transparent 1px);line-height:1.7;font-size:16px}
mark.tc{background:#fef3c7;color:#92400e;padding:0 .25em;border-radius:3px;font-family:'Geist Mono',monospace;font-size:.85em}
.cs-table{width:100%;border-collapse:collapse;font-size:.875rem;background:#fff}
.cs-table th,.cs-table td{border:1px solid #e4e4e7;padding:.45rem .6rem;text-align:left;vertical-align:top}
.cs-table th{background:#f4f4f5;font-family:'Geist Mono',monospace;font-size:.72rem;text-transform:uppercase;letter-spacing:.03em;color:#52525b;white-space:nowrap}
.cs-table td.id{font-family:'Geist Mono',monospace;white-space:nowrap}
.cs-table td.n{font-family:'Geist Mono',monospace;text-align:right;white-space:nowrap}
</style>`);

const DOCS = [['index', 'Overview'], ['block-diagram', 'Block diagram'], ['hld', 'HLD'], ['hdd', 'HDD'], ['fmea', 'FMEA'], ['8d', '8D']];
const TC = /\[TO CONFIRM:[^\]]*\]/g;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => esc(s).replace(TC, m => `<mark class="tc">${m}</mark>`);
const BLANK = '<span class="text-zinc-400">empty</span>';
const val = v => (v === null || v === undefined ? BLANK : esc(v));
const fit = v => (v === null ? BLANK : v.toFixed(3));
const N = s => ({ n: true, html: s });

function table(cols, rows) {
  // IDs like SR-01 / IF-01 must not break at the hyphen.
  const td = c => (c && c.n ? `<td class="n">${c.html}</td>` : /^[A-Z]{1,4}-?\d+$/.test(c) ? `<td class="id">${c}</td>` : `<td>${c}</td>`);
  return `<div class="overflow-x-auto my-4 rounded-lg border border-zinc-200"><table class="cs-table">
<thead><tr>${cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
<tbody>${rows.map(r => `<tr>${r.map(td).join('')}</tr>`).join('')}</tbody></table></div>`;
}

const SPECIAL = {
  docs: d => `<ul class="mt-3 grid sm:grid-cols-2 gap-3">${DOCS.slice(1).map(([f, t]) =>
    `<li><a href="${f}.html" class="block bg-white border border-zinc-200 rounded-lg p-4 hover:border-zinc-900 transition">
<span class="font-mono text-xs text-zinc-400">${t}</span><span class="block font-semibold">${esc(d.docs[f].title)}</span>
<span class="block text-sm text-zinc-600 mt-1">${fmt(d.docs[f].summary)}</span></a></li>`).join('')}</ul>`,

  failures: d => table(['Frequency (MHz)', 'f / clock', 'Clock harmonic?', 'Path found on the bench'],
    d.failures.map(f => {
      const n = CSCalc.harmonic(f.mhz, d.clockMHz);
      return [N(esc(f.mhz)), N((f.mhz / d.clockMHz).toFixed(2)), n ? `Yes: ${n} × ${d.clockMHz} MHz` : 'No (broadband)', fmt(f.path)];
    })),

  timeline: d => table(['Day', 'Event'], d.timeline.map(t => [N(fmt(t.day)), fmt(t.event)])),

  fmea: d => {
    const rows = d.fmea.map(r => ({ ...r, rpn: CSCalc.rpn(r) }));
    const max = Math.max(...rows.map(r => r.rpn));
    return table(['ID', 'Item', 'Failure mode', 'Effect', 'Cause', 'S', 'O', 'D', 'RPN', 'Current controls', 'Recommended action', 'Owner'],
        rows.map(r => [`<span class="font-mono">${esc(r.id)}</span>`, fmt(r.item), fmt(r.mode), fmt(r.effect), fmt(r.cause),
          N(r.S), N(r.O), N(r.D), N(max === r.rpn ? `<strong>${r.rpn}</strong>` : r.rpn), fmt(r.controls), fmt(r.action), fmt(r.owner)]));
  },


  svg: () => document.getElementById('static')?.innerHTML ?? '',
  pcb: () => `${document.getElementById('pcb')?.innerHTML ?? ''}<p class="mt-2 font-mono text-xs text-zinc-500">Illustrative board view, not the actual layout.</p>`,
  levels: d => table(['Level', 'Fan', 'Peltier'], d.levels.map(l => [N(l.level), fmt(l.fan), fmt(l.peltier)])),
};

function section(s, lvl = 2) {
  const h = s.h ? `<h${lvl} class="${lvl === 2 ? 'text-xl mt-12' : 'text-base mt-8'} font-bold text-zinc-950">${esc(s.h)}</h${lvl}>` : '';
  return `<section>${h}
${(s.p || []).map(p => `<p class="mt-3 text-zinc-700">${fmt(p)}</p>`).join('')}
${s.list ? `<ul class="list-disc pl-6 mt-3 space-y-1.5 text-zinc-700">${s.list.map(i => `<li>${fmt(i)}</li>`).join('')}</ul>` : ''}
${s.table ? table(s.table.cols, s.table.rows.map(r => r.map(fmt))) : ''}
${s.kind ? SPECIAL[s.kind](window.DATA) : ''}
${(s.sections || []).map(x => section(x, Math.min(lvl + 1, 4))).join('')}</section>`;
}

addEventListener('DOMContentLoaded', async () => {
  const key = document.body.dataset.doc;
  if (!key) return; // static pages (the case-studies list) only use the styles
  try { window.DATA = await (await fetch('data.json')).json(); }
  catch (e) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:1.5rem">Could not load data.json. Serve the site over HTTP (browsers block fetch on file://).</p>');
    return;
  }
  const d = window.DATA, doc = d.docs[key];
  document.title = `${doc.title} · ${d.meta.short}`;
  document.body.className = 'text-zinc-900 font-sans antialiased';
  document.body.innerHTML = `
<header class="border-b border-zinc-200/80 bg-white/90 backdrop-blur sticky top-0 z-40">
  <div class="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
    <a href="../../index.html" class="font-bold text-sm tracking-tight text-zinc-950 flex items-center gap-2"><span class="w-2.5 h-2.5 bg-zinc-900 rounded-sm"></span>Avichal Chaturvedi</a>
    <a href="../index.html" class="text-xs font-mono text-zinc-600 hover:text-zinc-950">All case studies</a>
  </div>
</header>
<main class="max-w-5xl mx-auto px-6 py-10">
  <p class="font-mono text-xs text-zinc-600 border border-dashed border-zinc-300 bg-white rounded px-3 py-2">${esc(d.meta.headerNote)}</p>
  <nav aria-label="Case study documents" class="flex flex-wrap gap-2 mt-5">${DOCS.map(([f, t]) =>
    `<a href="${f}.html" class="px-2.5 py-1 rounded font-mono text-xs border ${f === key ? 'bg-zinc-900 text-white border-zinc-900' : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-900'}"${f === key ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
  <p class="font-mono text-xs text-zinc-400 uppercase tracking-widest mt-8">${esc(d.meta.short)}</p>
  <h1 class="text-2xl sm:text-3xl font-bold text-zinc-950 mt-1">${esc(doc.title)}</h1>
  ${doc.banner ? `<p role="note" class="mt-4 font-semibold text-amber-900 bg-amber-50 border-l-4 border-amber-500 px-4 py-3 rounded">${esc(doc.banner)}</p>` : ''}
  <div id="doc">${(doc.intro || []).map(p => `<p class="mt-4 text-zinc-700">${fmt(p)}</p>`).join('')}${doc.sections.map(s => section(s)).join('')}</div>
</main>`;
  const docEl = document.getElementById('doc');
  const items = [...new Set(docEl.textContent.match(TC) || [])];
  docEl.insertAdjacentHTML('beforeend', section({ h: 'Open items', p: items.length ? [] : ['None.'], list: items.length ? items : null }));
  document.querySelector('main').insertAdjacentHTML('beforeend',
    `<footer class="mt-16 pt-6 border-t border-zinc-200 text-xs font-mono text-zinc-500 flex flex-wrap gap-4 justify-between">
<span>${esc(d.meta.headerNote)}</span><a href="../index.html" class="hover:text-zinc-900">All case studies</a></footer>`);
});
