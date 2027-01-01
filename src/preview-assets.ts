export const PAGE_CSS = `
:root{color-scheme:light dark;--bg:#fff;--sub:#f6f8fa;--line:#d1d9e0;--soft:#e7ebef;--fg:#1f2328;--dim:#59636e;--link:#0969da;
--add:#1a7f37;--del:#cf222e;--mod:#bf8700;--on:#ddf4ff;--warn:#fff8c5;--warnl:#d4a72c;--warnfg:#7d4e00}
@media(prefers-color-scheme:dark){:root{--bg:#0d1117;--sub:#151b23;--line:#3d444d;--soft:#262c36;--fg:#f0f6fc;--dim:#9198a1;--link:#4493f8;
--add:#3fb950;--del:#f85149;--mod:#d29922;--on:#121d2f;--warn:#272115;--warnl:#9e6a03;--warnfg:#e3b341}}
*{box-sizing:border-box}
body{margin:0;font:14px/1.6 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;color:var(--fg);background:var(--bg)}
button{font:inherit;color:inherit;cursor:pointer}:focus-visible{outline:2px solid var(--link);outline-offset:-2px}
.top{padding:20px 24px 14px}.top h1{font-size:20px;line-height:1.4;margin:0 0 6px;text-wrap:balance}
.facts{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;color:var(--dim);font-size:13px}
.tag{border:1px solid var(--mod);color:var(--mod);border-radius:99px;padding:0 9px;font-size:12px;font-weight:600}
.chip{font-size:12px;background:var(--sub);border:1px solid var(--line);border-radius:6px;padding:2px 8px}.chip:hover{background:var(--soft)}
#change-id{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.plus{color:var(--add);font-weight:600}.minus{color:var(--del);font-weight:600}
.squares{display:inline-flex;gap:2px;margin-left:6px}.squares i{width:8px;height:8px;border-radius:1px}.squares .g{background:var(--add)}.squares .r{background:var(--del)}
.warns{margin:0 24px 14px;padding:10px 14px;background:var(--warn);border:1px solid var(--warnl);border-radius:6px;color:var(--warnfg)}
.warns b{display:block}.warns ul{margin:2px 0 0;padding-left:18px;overflow-wrap:anywhere}
.wrap{display:grid;grid-template-columns:290px minmax(0,1fr);border-top:1px solid var(--line)}
.side{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:0 10px 20px;border-right:1px solid var(--line)}
.nav{position:sticky;top:0;z-index:1;display:flex;gap:4px;align-items:center;margin:0 -10px 8px;padding:7px 10px 7px 18px;background:var(--bg);border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}
.nav b{margin-right:auto;font-size:13px}.nav button{border:1px solid var(--line);background:var(--bg);border-radius:6px;padding:1px 9px;font-size:13px}.nav button:hover{background:var(--soft)}
.side ol{list-style:none;margin:0;padding:0}.side ol ol{margin:0 0 8px 6px}
.side li button{display:block;width:100%;text-align:left;border:0;background:none;border-radius:6px;overflow-wrap:anywhere}.side li button:hover{background:var(--soft)}
.side .sec{display:flex;gap:8px;justify-content:space-between;padding:4px 8px;font-size:13px;line-height:1.5;color:var(--dim)}.side .sec.has{color:var(--fg);font-weight:600}
.sec em{font-style:normal;font-size:11px;background:var(--soft);border-radius:99px;padding:0 7px;align-self:center}
.side .change{position:relative;padding:5px 10px 5px 14px}.change::before{content:"";position:absolute;left:3px;top:7px;bottom:7px;width:4px;border-radius:2px;background:var(--mod)}
.change.add::before{background:var(--add)}.change.del::before{background:var(--del)}.side .change[aria-current=true]{background:var(--on)}
.change b{font-size:12px}.change span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;line-height:1.5}
.cols{position:sticky;top:0;z-index:4;display:flex;background:var(--bg);border-bottom:1px solid var(--line);font-size:13px;font-weight:600}
.cols>span{flex:1;padding:8px 24px 8px 36px}.cols>span+span{border-left:1px solid var(--line)}.cols .chip{position:absolute;right:12px;top:6px;font-weight:400}
iframe{display:block;width:100%;border:0;height:80vh;background:#fff}
@media(max-width:900px){.wrap{grid-template-columns:1fr}.side{position:static;height:auto;max-height:240px;border-right:0;border-bottom:1px solid var(--line)}.top{padding:16px 14px 12px}.warns{margin:0 8px 12px}}
@media(max-width:700px){.cols>span{padding-left:14px}.cols>span+span{display:none}.cols>span:not(:only-of-type){font-size:0}.cols>span:not(:only-of-type)::after{content:"− 変更前　+ 変更後";font-size:13px}}
`;

export const ARTICLE_CSS = `
:root{color-scheme:light}*{box-sizing:border-box}html{overflow:hidden}
body{display:flow-root;margin:0;background:#fff;color:#1f2328;font:15px/1.85 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;overflow-wrap:anywhere}
.row{display:grid;grid-template-columns:1fr 1fr}.new .row{grid-template-columns:1fr}
.half{position:relative;min-width:0;padding:8px 24px 8px 36px}.half+.half{border-left:1px solid #d1d9e0}
.old{background:#ffebe9}.now{background:#dafbe1}.void{background:repeating-linear-gradient(135deg,#f6f8fa 0 6px,#eef1f4 6px 12px)}
.old::before,.now::before{position:absolute;left:0;top:0;bottom:0;width:22px;padding-top:inherit;text-align:center;font:600 14px/28px ui-monospace,Menlo,monospace}
.old::before{content:"−";background:#ffcecb;color:#a40e26}.now::before{content:"+";background:#aceebb;color:#116329}
.k-h1,.k-h2{padding-top:26px}.k-h3,.k-h4,.k-h5,.k-h6{padding-top:16px}.k-li{padding-block:4px}.k-tr{padding-block:0}.k-tr.old,.k-tr.now{padding-block:4px}
.title{font-size:21px;font-weight:700;line-height:1.45}h1,h2,h3,h4,h5,h6,p,pre,blockquote{margin:0;line-height:1.5}p{line-height:inherit}
h1{font-size:20px}h2{font-size:19px}h3{font-size:17px}h4,h5,h6{font-size:15px}pre{white-space:pre-wrap;font-size:13px}blockquote{border-left:3px solid #d1d9e0;padding-left:14px;color:#59636e}
.li{display:flex;gap:10px}.li>i{font-style:normal;min-width:1.3em;text-align:right;color:#59636e}
.tr{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);border:1px solid #d1d9e0;background:#fff}.k-tr:not(.old):not(.now) .tr{margin-bottom:-1px}.tr>span{padding:7px 12px}.tr>span+span{border-left:1px solid #d1d9e0}.tr [data-cell=th]{font-weight:600;background:#f6f8fa}
img{max-width:100%;height:auto;display:block;border:1px solid #d1d9e0;border-radius:4px}a{color:#0969da}
.media{padding:12px 14px;background:#f6f8fa;border:1px dashed #afb8c1;border-radius:4px;font-size:13px}
ins,del{text-decoration:none;border-radius:3px;padding:1px 0}ins{background:#7ee29a}del{background:#ffaba8}
.note{font-size:12.5px;line-height:1.6;margin-top:4px;color:#59636e}.note ins,.note del{color:#1f2328}code{font:12px ui-monospace,Menlo,monospace}
summary{list-style:none;cursor:pointer;background:#ddf4ff;color:#3b6a92;font-size:13px;padding:4px 24px 4px 36px;border-block:1px solid #c8e1f3}summary::-webkit-details-marker{display:none}summary:hover{text-decoration:underline}
details[open] .closed,details:not([open]) .opened{display:none}
.hit{position:relative}.hit::after{content:"";position:absolute;inset:0;border:2px solid #0969da;pointer-events:none}
@media(max-width:640px){.row{grid-template-columns:1fr}.half{padding-left:30px;padding-right:14px}.half+.half{border-left:0}.void,.same .half:first-child:not(:last-child){display:none}}
`;

export const PAGE_SCRIPT = `
const $=(s,r=document)=>[...r.querySelectorAll(s)];
const frame=$('iframe')[0],changes=$('.change'),position=document.getElementById('position');
let current=0;
const fit=()=>{const d=frame.contentDocument;if(d&&d.body)frame.style.height=Math.ceil(d.body.getBoundingClientRect().height)+'px'};
const watch=()=>{fit();$('img',frame.contentDocument).forEach(i=>i.addEventListener('load',fit));new ResizeObserver(fit).observe(frame.contentDocument.body)};
frame.addEventListener('load',watch);
if(frame.contentDocument&&frame.contentDocument.readyState==='complete'&&frame.contentDocument.querySelector('.row'))watch();
const jump=id=>{
  const d=frame.contentDocument,row=d.getElementById(id);
  if(!row)return;
  const folded=row.closest('details');
  if(folded)folded.open=true;
  fit();
  $('.hit',d).forEach(x=>x.classList.remove('hit'));
  row.classList.add('hit');
  const r=row.getBoundingClientRect();
  scrollTo({top:scrollY+frame.getBoundingClientRect().top+r.top-Math.max(60,(innerHeight-r.height)/2)});
};
const go=n=>{
  if(!changes.length)return;
  current=(n-1+changes.length)%changes.length+1;
  position.textContent=current+' / '+changes.length;
  changes.forEach((b,i)=>b.setAttribute('aria-current',i===current-1));
  changes[current-1].scrollIntoView({block:'nearest'});
  jump(changes[current-1].dataset.row);
};
const previous=()=>go(current<2?changes.length:current-1),next=()=>go(current+1);
changes.forEach((b,i)=>b.onclick=()=>go(i+1));
$('.sec').forEach(b=>b.onclick=()=>jump(b.dataset.row));
document.getElementById('previous').onclick=previous;
document.getElementById('next').onclick=next;
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='n')next();
  if(e.key==='p')previous();
});
$('#unfold').forEach(b=>b.onclick=()=>{
  const all=$('details',frame.contentDocument),open=all.some(d=>!d.open);
  all.forEach(d=>d.open=open);
  b.textContent=open?'変更のない段落をたたむ':'すべての段落を表示';
  fit();
});
const copy=document.getElementById('change-id'),id=copy.textContent;
copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(id);copy.textContent='コピーしました'}catch{copy.textContent='コピーできませんでした'}
  setTimeout(()=>copy.textContent=id,1200);
};
`;
