// Warm = before, cool = after, in both themes. Avoids red/green, which some readers cannot tell apart.
// Light: dark frame around a white article. Dark: deep sea, article included.
const ARTICLE_COLORS = `
:root{color-scheme:light;--paper:#fff;--ink:#1d212b;--dim:#586073;--line:#d6dae3;--void:#f5f6f9;--fold:#eef1f5;--fold-ink:#454d60;--focus:#127a96;
--before:#fdf4e5;--before-mark:#f7cd8a;--before-ink:#804a00;--after:#e7f5fa;--after-mark:#a5dcec;--after-ink:#0b5a72}
:root[data-theme=dark]{color-scheme:dark;--paper:#11232f;--ink:#e6f1f5;--dim:#9cb4c0;--line:#25404f;--void:#0e1e29;--fold:#172c39;--fold-ink:#a9c1cc;--focus:#76e0d0;
--before:#33251f;--before-mark:#86452f;--before-ink:#ffb89b;--after:#0f3438;--after-mark:#156a68;--after-ink:#84e6d8}`;

export const PAGE_CSS = `${ARTICLE_COLORS}
:root{--head:#15171e;--head-dim:#a4aabc;--tag:#7cd3ea;--tag-ink:#0d2a33;--chip:#282c38;--chip-on:#363b4a;--chip-ink:#dde1ec;--warn-ink:#f3cd8e;
--side:#1c1f28;--side-ink:#eceef4;--side-dim:#a4aabc;--side-line:#343947;--badge:#2a2f3c;--badge-ink:#c5cbda;--on:#203844;--side-before:#f3bd6a;--side-after:#8cddf2}
:root[data-theme=dark]{--head:#08131b;--head-dim:#9cb4c0;--tag:#76e0d0;--tag-ink:#06312b;--chip:#1a3240;--chip-on:#254656;--chip-ink:#d5e6ed;--warn-ink:#ffc2a6;
--side:#11232f;--side-ink:#e6f1f5;--side-dim:#9cb4c0;--side-line:#25404f;--badge:#172c39;--badge-ink:#a9c1cc;--on:#124550;--side-before:#ffb89b;--side-after:#84e6d8}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font:14px/1.6 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;color:var(--ink);background:var(--paper)}
button{font:inherit;color:inherit;cursor:pointer}:focus-visible{outline:2px solid var(--tag);outline-offset:-2px}
.langs{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:8px 28px 0;background:var(--head);color:#fff}.langs>div{display:flex;flex-wrap:wrap;gap:2px;margin-right:auto}
.langs [role=tab]{border:0;border-bottom:3px solid transparent;background:none;padding:8px 14px;color:var(--head-dim)}.langs [role=tab]:hover{color:#fff}.langs [aria-selected=true]{border-color:var(--tag);color:#fff;font-weight:700}
.langs em{margin-left:8px;padding:0 7px;border-radius:99px;background:var(--warn-ink);color:var(--head);font-style:normal;font-size:12px;font-weight:700}
.top{display:grid;gap:12px;padding:20px 28px;background:var(--head);color:#fff}.top h1{font-size:21px;line-height:1.4;margin:0;text-wrap:balance}
.facts{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;color:var(--head-dim);font-size:13px}
.tag{background:var(--tag);color:var(--tag-ink);border-radius:6px;padding:2px 10px;font-weight:700}
.chip{font-size:12px;min-height:30px;background:var(--chip);color:var(--chip-ink);border:0;border-radius:6px;padding:0 12px}.chip:hover{background:var(--chip-on)}
#theme{margin-left:auto}#change-id{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.warns{display:flex;flex-wrap:wrap;gap:2px 16px;padding:10px 14px;background:var(--chip);border-radius:8px;color:var(--warn-ink);font-size:13px}
.warns ul{flex:1 1 320px;margin:0;padding-left:18px;overflow-wrap:anywhere}
.wrap{display:grid;grid-template-columns:290px minmax(0,1fr);border-top:1px solid var(--side-line)}
.side{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:0 12px 20px;color-scheme:dark;background:var(--side);color:var(--side-ink)}
.nav{position:sticky;top:0;z-index:1;display:flex;gap:6px;align-items:center;margin:0 -12px 6px;padding:8px 12px 8px 22px;background:var(--side);font-variant-numeric:tabular-nums}
.nav b{margin-right:auto;font-size:13px}.nav span{color:var(--side-dim);font-size:13px}.nav button{width:36px;height:34px;border:1px solid var(--side-line);background:none;border-radius:8px}.nav button:hover{background:var(--badge)}
.side ol{list-style:none;margin:0;padding:0}.side ol ol{margin-bottom:6px}
.side li button{display:flex;gap:10px;align-items:center;width:100%;min-height:36px;padding:5px 10px;text-align:left;border:0;background:none;border-radius:8px;font-size:13px;line-height:1.5}.side li button:hover{background:var(--badge)}
.side li button span{min-width:0;overflow-wrap:anywhere}
.sec{justify-content:space-between;color:var(--side-dim)}.sec.has{color:var(--side-ink);font-weight:700}
.sec em{flex-shrink:0;min-width:22px;text-align:center;font-style:normal;font-size:12px;background:var(--badge);color:var(--badge-ink);border-radius:99px}
.change b{flex-shrink:0;width:52px;font-size:12px}.change.add b{color:var(--side-after)}.change.del b{color:var(--side-before)}
.change span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.side .change[aria-current=true]{background:var(--on)}
.cols{position:sticky;top:0;z-index:4;display:flex;background:var(--paper);border-bottom:1px solid var(--line);font-size:13px;font-weight:700}
.cols>span{flex:1;padding:10px 24px 10px 38px}.cols>span+span{border-left:1px solid var(--line)}.cols .from{color:var(--before-ink)}.cols .to{color:var(--after-ink)}.cols .buttons{position:absolute;right:12px;top:6px;display:flex;gap:6px;font-weight:400}
iframe{display:block;width:100%;border:0;height:80vh;background:var(--paper)}
@media(max-width:900px){.wrap{grid-template-columns:1fr}.side{position:static;height:auto;max-height:240px}.top{padding:16px 14px}}
@media(max-width:700px){.cols>span{padding-left:14px}.cols>span+span{display:none}.cols .from{font-size:0}.cols .from::after{content:"− 変更前　+ 変更後";font-size:13px;color:var(--ink)}}
`;

export const ARTICLE_CSS = `${ARTICLE_COLORS}
*{box-sizing:border-box}html{overflow:hidden}
body{display:flow-root;margin:0;background:var(--paper);color:var(--ink);font:15px/1.85 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;overflow-wrap:anywhere}
.row{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid var(--line)}.new .row{grid-template-columns:1fr}
.half{position:relative;min-width:0;padding:9px 24px 9px 38px}.half+.half{border-left:1px solid var(--line)}
.old{background:var(--before)}.now{background:var(--after)}.void{background:var(--void)}
.old::before,.now::before{position:absolute;left:12px;width:16px;text-align:center;font-weight:700}.old::before{content:"−";color:var(--before-ink)}.now::before{content:"+";color:var(--after-ink)}
.check{background:var(--before)}.check::before{content:"!";position:absolute;left:12px;width:16px;text-align:center;font-weight:700;color:var(--before-ink)}
.k-h1,.k-h2{padding-top:24px}.k-h3,.k-h4,.k-h5,.k-h6{padding-top:16px}
.title{font-size:21px;font-weight:700;line-height:1.45}h1,h2,h3,h4,h5,h6,p,pre,blockquote{margin:0;line-height:1.5}p{line-height:inherit}
h1{font-size:20px}h2{font-size:19px}h3{font-size:17px}h4,h5,h6{font-size:15px}pre{white-space:pre-wrap;font-size:13px}blockquote{border-left:3px solid var(--line);padding-left:14px;color:var(--dim)}
.li{display:flex;gap:10px}.li>i{font-style:normal;min-width:1.3em;text-align:right;color:var(--dim)}
.tr{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);border:1px solid var(--line);background:var(--paper)}.tr>span{padding:7px 12px}.tr>span+span{border-left:1px solid var(--line)}.tr [data-cell=th]{font-weight:700;background:var(--fold)}
img{max-width:100%;height:auto;display:block;border:1px solid var(--line);border-radius:4px}a{color:var(--after-ink)}
.media{padding:12px 14px;background:var(--fold);border:1px dashed var(--dim);border-radius:4px;font-size:13px}
ins,del{color:var(--ink);text-decoration:none;border-radius:3px;padding:1px 2px}ins{background:var(--after-mark)}del{background:var(--before-mark)}
.note{font-size:13px;line-height:1.6;margin-top:4px;color:var(--dim)}code{font:12px ui-monospace,Menlo,monospace}
summary{list-style:none;cursor:pointer;background:var(--fold);color:var(--fold-ink);font-size:13px;padding:8px 24px 8px 38px;border-bottom:1px solid var(--line)}summary::-webkit-details-marker{display:none}summary:hover{text-decoration:underline}
details[open] .closed,details:not([open]) .opened{display:none}
.hit{position:relative}.hit::after{content:"";position:absolute;inset:0;border:2px solid var(--focus);pointer-events:none}
@media(max-width:640px){.row{grid-template-columns:1fr}.half{padding-right:14px}.half+.half{border-left:0}.void,.same .half:first-child:not(:last-child){display:none}}
/* Articles set text colors for a white page, which would vanish on a dark one. */
:root[data-theme=dark] .half :is([style],[color],[bgcolor]){color:inherit!important;background-color:transparent!important}
`;

export const PAGE_SCRIPT = `
const $=(s,r=document)=>[...r.querySelectorAll(s)];
const KEY='zendesk-help-center-preview-theme',system=matchMedia('(prefers-color-scheme: dark)'),themeButton=document.getElementById('theme');
const saved=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const theme=()=>document.documentElement.dataset.theme;
const setTheme=value=>{
  [document,...$('iframe').map(f=>f.contentDocument)].forEach(d=>{if(d&&d.documentElement)d.documentElement.dataset.theme=value});
  themeButton.textContent=value==='dark'?'明るい表示にする':'暗い表示にする';
};
setTheme(saved()||(system.matches?'dark':'light'));
themeButton.onclick=()=>{
  setTheme(theme()==='dark'?'light':'dark');
  try{localStorage.setItem(KEY,theme())}catch{}
};
system.addEventListener('change',()=>{if(!saved())setTheme(system.matches?'dark':'light')});

const setup=el=>{
  const frame=$('iframe',el)[0],changes=$('.change',el),position=$('.position',el)[0];
  let current=0;
  const fit=()=>{const d=frame.contentDocument;if(d&&d.body&&el.offsetParent)frame.style.height=Math.ceil(d.body.getBoundingClientRect().height)+'px'};
  const watch=()=>{setTheme(theme());fit();$('img',frame.contentDocument).forEach(i=>i.addEventListener('load',fit));new ResizeObserver(fit).observe(frame.contentDocument.body)};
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
  $('.sec',el).forEach(b=>b.onclick=()=>jump(b.dataset.row));
  $('.previous',el)[0].onclick=previous;
  $('.next',el)[0].onclick=next;
  $('.unfold',el).forEach(b=>b.onclick=()=>{
    const all=$('details',frame.contentDocument),open=all.some(d=>!d.open);
    all.forEach(d=>d.open=open);
    b.textContent=open?'変更のない段落をたたむ':'すべての段落を表示';
    fit();
  });
  return {el,fit,previous,next};
};
const panes=$('.pane').map(setup),views=$('.view'),tabs=$('[data-view]');
const show=(elements,chosen)=>{elements.forEach(e=>e.hidden=e!==chosen);panes.forEach(p=>p.fit())};
views.forEach(view=>{
  const own=$('.pane',view);
  show(own,own[0]);
  $('.switch',view).forEach(b=>b.onclick=()=>show(own,own.find(p=>!p.contains(b))));
});
const choose=i=>{tabs.forEach((t,k)=>t.setAttribute('aria-selected',k===i));show(views,views[i]);scrollTo({top:0})};
tabs.forEach((t,i)=>t.onclick=()=>choose(i));
choose(0);
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  const pane=panes.find(p=>p.el.offsetParent);
  if(e.key==='n')pane.next();
  if(e.key==='p')pane.previous();
});
const copy=document.getElementById('change-id'),id=copy.textContent;
copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(id);copy.textContent='コピーしました'}catch{copy.textContent='コピーできませんでした'}
  setTimeout(()=>copy.textContent=id,1200);
};
`;
