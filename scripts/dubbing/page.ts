/** Samodzielna strona HTML do odsłuchu: nagrania w środku, oceny kopiowane jako tekst. */
import fs from 'node:fs';
import path from 'node:path';

export interface PageItem {
  id: string;
  title: string;
  meta?: string;
  text: string;
  audio: string;
  warn?: string;
}

export interface PageGroup {
  title: string;
  note?: string;
  items: PageItem[];
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const dataUri = (file: string) =>
  `data:audio/${file.endsWith('.ogg') ? 'ogg' : 'mpeg'};base64,${fs.readFileSync(file).toString('base64')}`;

/** `pick` — jedna propozycja na grupę (casting); `flag` — zaznaczanie kwestii do poprawki. */
export function writePage(file: string, title: string, intro: string, mode: 'pick' | 'flag', groups: PageGroup[]): void {
  const item = (g: number, it: PageItem) => `<li data-id="${esc(it.id)}">
<div class="row"><b>${esc(it.title)}</b>${it.meta ? `<span>${esc(it.meta)}</span>` : ''}${it.warn ? `<em>${esc(it.warn)}</em>` : ''}</div>
<p>${esc(it.text)}</p><audio controls preload="none" src="${dataUri(it.audio)}"></audio>
${
  mode === 'pick'
    ? `<label><input type="radio" name="g${g}"> Biorę ten głos</label>`
    : '<label><input type="checkbox"> Do poprawki</label><input type="text" class="why" placeholder="Co poprawić? (np. zła wymowa, za smutno)" aria-label="Co poprawić">'
}</li>`;
  const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>
:root{color-scheme:dark}body{margin:0;background:#0b1016;color:#e2e8f0;font:16px/1.5 system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:20px 16px 120px}h1{font-size:24px;margin:0 0 6px}h2{font-size:19px;margin:32px 0 4px;color:#38bdf8}
.note{color:#94a3b8;margin:0 0 10px}ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}
li{background:#121a24;border:1px solid #26344a;padding:12px 14px}li:has(input:checked){border-color:#38bdf8}
.row{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:14px}.row span{color:#94a3b8}.row em{color:#fbbf24;font-style:normal}
p{margin:6px 0 10px}audio{width:100%;height:40px}label{display:inline-flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}
label input{width:20px;height:20px}.why{display:none;width:100%;box-sizing:border-box;min-height:44px;background:#0b1016;color:inherit;border:1px solid #334155;padding:0 10px;font:inherit}
li:has(input[type=checkbox]:checked) .why{display:block}
footer{position:fixed;inset:auto 0 0;background:#0b1016;border-top:1px solid #26344a;padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:flex;gap:12px;align-items:center;justify-content:center}
button{min-height:44px;padding:0 18px;background:#38bdf8;color:#051018;border:0;font:600 16px system-ui;cursor:pointer}
textarea{position:fixed;left:16px;right:16px;bottom:76px;height:120px;background:#121a24;color:inherit;border:1px solid #38bdf8;font:14px monospace}
</style></head><body><main><h1>${esc(title)}</h1><p class="note">${esc(intro)}</p>
${groups.map((g, i) => `<h2>${esc(g.title)}</h2>${g.note ? `<p class="note">${esc(g.note)}</p>` : ''}<ul>${g.items.map((it) => item(i, it)).join('')}</ul>`).join('')}
</main><footer><span id="n"></span><button id="copy" type="button">Kopiuj wynik</button></footer><script>
const rows=()=>[...document.querySelectorAll('li')].filter(l=>l.querySelector('label input').checked);
const out=()=>rows().map(l=>{const w=l.querySelector('.why');return l.dataset.id+(w&&w.value.trim()?': '+w.value.trim():'')}).join('\\n');
const upd=()=>{document.getElementById('n').textContent='Zaznaczone: '+rows().length};
document.addEventListener('input',upd);upd();
document.addEventListener('play',e=>{document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()})},true);
document.getElementById('copy').onclick=async()=>{const s=out()||'Nic nie zaznaczono';const b=document.getElementById('copy');
try{await navigator.clipboard.writeText(s);b.textContent='Skopiowano'}catch{document.querySelector('textarea')?.remove();const t=document.createElement('textarea');t.value=s;document.body.append(t);t.select();b.textContent='Skopiuj z pola'}
setTimeout(()=>{b.textContent='Kopiuj wynik'},2500)};
</script></body></html>`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
