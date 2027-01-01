// A red pencil for before and a blue one for after, as in a proof. Not red and green, which some readers cannot tell apart.
// Color only ever means before, after, or a comment (the highlighter). Everything else is ink on paper, set apart by lines.
const COLORS = `
:root{color-scheme:light;--paper:#fff;--ink:#161616;--dim:#666662;--line:#dcdcd8;--fold:#f3f3f0;--comment:#ffe866;
--before:#fdeeea;--before-ink:#c4290a;--after:#e9f0fa;--after-ink:#0b4a94}
:root[data-theme=dark]{color-scheme:dark;--paper:#191918;--ink:#ecebe6;--dim:#a09f99;--line:#393936;--fold:#252523;--comment:#4a3d00;
--before:#35201a;--before-ink:#ff8a6b;--after:#1a2a3d;--after-ink:#8fbff5}`;

export const PAGE_CSS = `${COLORS}
:root{--zoom:1;--bar:56px;--stay:var(--bar);--act:var(--after-ink);--act-on:#083a75;--act-ink:#fff}
:root[data-theme=dark]{--act-on:#b0d2f9;--act-ink:#10233a}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font:14px/1.6 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased}
button{font:inherit;color:inherit;cursor:pointer}:focus-visible{outline:2px solid var(--act);outline-offset:-2px}
h1,.nav b,.cols,.sec.has{font-feature-settings:"palt"}
/* All that is above the outline and the article stays while the page scrolls: if a part of it scrolled away,
   the buttons for the next change would move from under the pointer. --stay is the height of it. */
:root:has(.tabs){--bar:66px;--stay:106px}
.bar{position:sticky;top:0;z-index:10;display:flex;gap:20px;align-items:center;height:var(--bar);padding:0 20px;background:var(--paper)}
h1{margin:0;font-size:18px;line-height:1.4;letter-spacing:.01em}h1,.facts{min-width:0;overflow:hidden;white-space:nowrap}h1{text-overflow:ellipsis}.about{flex:1;min-width:0}
/* One tab for each language, with all that it can be compared with. Only what is shown is filled.
   The tab of the shown language is as white as the page below, which makes the rest of the bar stand back. */
.bar:has(.tabs){background:var(--fold);box-shadow:inset 0 -1px var(--line)}.bar:has(.tabs) .chip:not(.main):hover,.lang:not(.current) .modes button:hover{background:var(--line)}
.tabs{display:flex;flex:1;min-width:0;margin-left:-11px;align-self:stretch;overflow-x:auto;scrollbar-width:none}
.lang{display:flex;flex-direction:column;flex-shrink:0;justify-content:center;padding:0 10px 3px;border:solid transparent;border-width:3px 1px 0}
.lang>button{padding:0 8px;border:0;background:none;color:var(--dim);text-align:left}.lang>button:hover{color:var(--ink)}.lang.current{border-color:var(--ink) var(--line) transparent;background:var(--paper)}.current>button{color:var(--ink);font-weight:700}
.tabs em{margin-left:8px;color:var(--before-ink);font-style:normal;font-size:13px;font-weight:700}
.modes{display:flex;flex-shrink:0;border:1px solid var(--dim);border-radius:3px;overflow:hidden}.modes button{display:inline-flex;gap:6px;align-items:center;justify-content:center;min-height:28px;padding:0 12px 0 10px;border:0;background:none;color:var(--dim);font-size:13px;white-space:nowrap}.modes button:hover{background:var(--fold);color:var(--ink)}.modes svg{width:15px;height:15px}.modes [aria-pressed=true]{background:var(--ink)!important;color:var(--paper)!important;font-weight:700}
.lang .modes{gap:2px;border:0;border-radius:0}.lang .modes button{min-height:24px;padding:0 8px;border-radius:3px;font-size:12px}
.chip{min-height:30px;padding:0 12px;border:0;border-radius:3px;background:none;color:var(--ink);font-size:13px}.chip:hover{background:var(--fold)}
.main{background:var(--act);color:var(--act-ink);font-weight:700}.main:hover{background:var(--act-on)}
.actions{display:flex;gap:4px;align-items:center}.actions button{display:inline-flex;gap:7px;align-items:center;min-height:32px;white-space:nowrap}.actions .main{justify-content:center;margin-left:12px;padding:0 14px}
.actions em{color:var(--before-ink);font-style:normal;font-size:14px;font-weight:700;line-height:20px}.actions em:empty{display:none}
svg{flex-shrink:0;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8}
.zoom{display:flex;align-items:center}.zoom button{justify-content:center;min-width:30px;padding:0 4px;font-variant-numeric:tabular-nums}.zoom .reset{min-width:46px}.zoom button:disabled{background:none;color:var(--dim);opacity:.5;cursor:default}
.icon{justify-content:center;width:38px;padding:0}.icon svg{width:18px;height:18px}
:root[data-theme=dark] .moon,:root:not([data-theme=dark]) .sun{display:none}
.unfold{display:inline-flex;gap:6px;align-items:center}.unfold:not(.open) .fold,.unfold.open .spread{display:none}
.top{position:sticky;top:var(--bar);z-index:5;display:flex;gap:20px;align-items:center;height:calc(var(--stay) - var(--bar));padding:0 20px;background:var(--paper)}.top .facts{flex-shrink:0}
.facts{display:flex;gap:20px;align-items:center;line-height:20px;color:var(--dim);font-size:13px}.tag{color:var(--ink);font-weight:700}
.original{display:inline-flex;gap:5px;align-items:center;color:var(--ink);text-decoration-thickness:1px;text-underline-offset:3px}.original svg{width:13px;height:13px}
.warns{display:flex;flex-wrap:wrap;gap:2px 16px;margin:8px 0 4px;padding:5px 12px;border:1.5px solid var(--before-ink);font-size:13px}.warns b{color:var(--before-ink)}
.warns ul{flex:1 1 320px;margin:0;padding:0;list-style:none;overflow-wrap:anywhere}
/* The outline needs more room for larger words, but most of the page is for the article. */
.wrap{display:grid;grid-template-columns:max(216px,min(216px*var(--zoom),24vw)) minmax(0,1fr);gap:12px;padding:0 20px}
.side{position:sticky;top:var(--stay);align-self:start;height:calc(100vh - var(--stay));overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding-bottom:24px}
/* As high as .cols, so that the lines of both go on across the page. */
.nav,.cols{height:34px;border-bottom:1px solid var(--ink);background:var(--paper);font-size:13px}
.nav{position:sticky;top:0;z-index:1;display:flex;gap:6px;align-items:center;margin-bottom:4px;border-top:3px solid var(--ink);font-variant-numeric:tabular-nums}
.nav b{margin-right:auto}.nav span{color:var(--dim);font-size:12px}.nav button{width:26px;height:26px;border:0;border-radius:3px;background:none}.nav button:hover{background:var(--fold)}
.side>ol{zoom:var(--zoom)}.side ol{list-style:none;margin:0;padding:0}.side ol ol{margin-bottom:4px}
.side li button{display:flex;gap:8px;width:100%;min-height:24px;padding:2px 6px;text-align:left;border:0;background:none;font-size:13px;line-height:20px}.side li button:hover{background:var(--fold)}
.side li button span{min-width:0;overflow-wrap:anywhere}
.side li .sec{justify-content:space-between;align-items:center;padding-inline:0;color:var(--dim)}.side li .has{color:var(--ink);font-weight:700}
.sec em{flex-shrink:0;color:var(--dim);font-style:normal;font-weight:400}
.side li .change{align-items:baseline}.change b{flex-shrink:0;min-width:30px;color:var(--dim);font-size:12px}.change.add b,.change ins{color:var(--after-ink)}.change.del b,.change del{color:var(--before-ink)}.change ins{text-decoration:none}
.change span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.side .change[aria-current=true]{background:var(--fold)}.change[aria-current=true] span{font-weight:600}
.cols{position:sticky;top:var(--stay);z-index:4;display:flex;font-weight:700}
.cols>span{flex:1;display:flex;align-items:center;padding:0 12px 0 calc(24px*var(--zoom));border-top:3px solid var(--ink)}.cols>span+span{box-shadow:inset 1px 0 var(--line)}.cols .from{border-color:var(--before-ink);color:var(--before-ink)}.cols .to{border-color:var(--after-ink);color:var(--after-ink)}.cols .buttons{position:absolute;right:0;top:5px;display:flex;gap:6px;font-weight:400}.cols .chip{min-height:26px}.legend{align-self:center;padding:0 8px;color:var(--dim);font-size:12px;line-height:26px}.legend::before{content:"●";margin-right:5px;color:var(--after-ink);font-size:9px;vertical-align:1px}
iframe{display:block;width:100%;border:0;height:80vh;background:var(--paper)}
#write,#send,.paste{background:var(--paper);border:1px solid var(--ink);border-radius:3px;box-shadow:0 6px 24px #0000001f;font-size:13px}
/* Clicks on the padding must not count as clicks beside the dialog, so the padding is inside. */
#keys,#ask{width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 24px);padding:0;border:1px solid var(--ink);border-radius:3px;background:var(--paper);color:var(--ink);box-shadow:0 6px 24px #0000001f;font-size:13px}#keys::backdrop,#ask::backdrop{background:#00000059}
#ask{width:min(320px,calc(100vw - 24px))}#ask .sheet{padding:18px 20px 16px}#ask b{font-size:15px}#ask p{margin:6px 0 0}#ask .tools{justify-content:flex-end;margin-top:18px}#ask .cancel{border:1px solid var(--line)}#ask .ok{min-width:84px;background:var(--before-ink);color:var(--paper);font-weight:600}
.sheet{padding:10px 20px 16px}.sheet section:not(:has([data-for]:not([hidden]))){display:none}.sheet .heading{display:flex;align-items:center;justify-content:space-between;margin-right:-10px;font-size:15px}.sheet h2{margin:12px 0 2px;color:var(--dim);font-size:12px}.sheet dl{margin:0;border-top:1px solid var(--line)}.sheet dl div{display:flex;gap:16px;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)}.sheet dd{display:flex;gap:4px;flex-shrink:0;margin:0}.sheet p{margin:12px 0 0;color:var(--dim);font-size:12px}
#tip{position:fixed;z-index:12;display:flex;gap:4px;align-items:center;padding:5px 6px 5px 10px;border:1px solid var(--ink);border-radius:3px;background:var(--paper);box-shadow:0 6px 24px #0000001f;font-size:12px;white-space:nowrap;pointer-events:none}#tip span{margin-right:6px}
kbd{display:inline-block;min-width:26px;padding:1px 7px;border:1px solid var(--dim);border-radius:3px;background:var(--fold);font:13px/20px system-ui,sans-serif;text-align:center}
.close{width:34px;height:34px;border:0;border-radius:3px;background:none;font-size:18px}.close:hover{background:var(--fold)}
.paste{position:absolute;right:12px;top:calc(100% + 8px);width:min(440px,calc(100vw - 24px));padding:12px 44px 14px 16px}.paste .close{position:absolute;right:6px;top:6px}/* Catches clicks on the frame, which the page does not hear. It lies behind the buttons of the bar. */
.bar:has(.paste:not([hidden]))::before{content:"";position:fixed;inset:0;z-index:-1}
.paste ol{margin:4px 0 0;padding-left:20px}.paste a{color:var(--act)}.paste .chip{min-height:24px;border:1px solid var(--line)}
#comments{position:fixed;z-index:10;inset:var(--bar) 0 0 auto;width:min(360px,100vw);display:flex;flex-direction:column;background:var(--paper);border-left:1px solid var(--ink);font-size:13px}
#comments .heading{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 10px 18px;border-bottom:1px solid var(--ink);font-size:14px}
#comments .body{flex:1;overflow:auto;padding:4px 18px 170px}#comments ol{list-style:none;margin:0;padding:0}#comments li{padding:12px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}#comments li p{margin:4px 0 6px;white-space:pre-wrap}.sent,.empty{color:var(--dim)}.whole{margin-top:12px;border:1px solid var(--ink)}
.place{display:block;width:100%;padding:0;border:0;background:none;text-align:left;color:var(--dim);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}button.place:hover{text-decoration:underline}
.head{display:flex;gap:8px;align-items:center}.head .place{flex:1;min-width:0}.list .chip{display:inline-flex;gap:5px;align-items:center;padding:0 8px}.list svg{width:15px;height:15px}.edit{margin-left:-8px}.remove{flex-shrink:0;margin:-6px -8px -6px 0}
#write{position:absolute;z-index:9;width:min(340px,calc(100vw - 16px));padding:12px}#write.drop{outline:2px dashed var(--act)}.target{margin-bottom:6px;color:var(--dim);font-size:12px}
textarea{display:block;width:100%;resize:vertical;padding:10px;border:1px solid var(--dim);border-radius:0;background:var(--paper);color:var(--ink);font:inherit}textarea:focus-visible{outline-offset:-1px}
.shots{display:flex;flex-wrap:wrap;gap:6px}.shots:not(:empty){margin:8px 0}.shots button{padding:0;border:1px solid var(--line);background:none;position:relative}.shots button::after{content:"×";position:absolute;right:2px;top:2px;width:18px;line-height:18px;border-radius:3px;background:var(--ink);color:var(--paper);font-size:12px}
.shots img{display:block;height:56px;max-width:110px;object-fit:cover}li .shots img{border:1px solid var(--line)}
.tools{display:flex;gap:6px;margin-top:8px}.tools label{display:inline-flex;gap:5px;align-items:center;margin-right:auto;border:1px solid var(--line);cursor:pointer}.tools label:focus-within{outline:2px solid var(--act)}.tools input{position:absolute;width:1px;height:1px;opacity:0}
#send{position:fixed;z-index:11;right:16px;bottom:16px;width:min(328px,calc(100vw - 32px));padding:12px;display:grid;gap:8px}#send p{margin:0}#send p:empty{display:none}.send,.newer{display:block;width:100%;padding:9px;border:0;border-radius:3px;background:var(--act);color:var(--act-ink);font-weight:700;text-align:center;text-decoration:none}.send:hover,.newer:hover{background:var(--act-on)}
.tools .main:disabled,#send .send:disabled{background:var(--fold);color:var(--dim);cursor:default}
@media(min-width:1100px){.commenting .view{margin-right:360px}}
/* The languages need the room more than the words on the buttons. */
@media(max-width:1100px){.bar:has(.modes) .actions>button:not(.said)>span{display:none}.lang{padding-inline:6px}.tabs{margin-left:-7px}}
@media(max-width:900px){.wrap{grid-template-columns:minmax(0,1fr);gap:20px;padding:0 16px}.side{position:static;height:auto;max-height:240px}.side li button{min-height:32px;align-items:center}.bar{gap:12px;padding:0 16px}
:root{--bar:76px}:root:has(.tabs){--stay:var(--bar)}
.bar:has(.about){display:grid;grid-template:48px 20px/minmax(0,1fr) auto;gap:0 12px;align-content:start}.about{display:contents}.about .facts{grid-area:2/1/auto/-1}.facts{gap:14px;overflow-x:auto;scrollbar-width:none}
.top{position:static;display:block;height:auto;padding:4px 16px 8px}
/* No room beside the other buttons, so these get a line of their own. */
.bar>.modes{grid-area:3/1/auto/-1}.bar>.modes button{flex:1}:root:has(.bar>.modes){--bar:114px}.bar:has(>.modes){grid-template-rows:48px 20px 38px}}
@media(max-width:700px){.zoom .reset{display:none}.actions>button:not(.said)>span{display:none}.actions .main{margin-left:4px;padding:0 12px}
:root:has(.tabs){--bar:106px}.bar:has(.tabs){flex-direction:column-reverse;gap:0}.bar:has(.tabs) .actions{align-self:flex-end;flex-shrink:0;height:46px}.bar .tabs{flex:1;align-self:stretch}}
/* By the width of the article and not of the window, as in the frame: the comments also make it narrower. */
main{container-type:inline-size}@container(max-width:640px){.cols>span{padding-left:0}.cols>span+span{display:none}.cols .from{border-image:linear-gradient(90deg,var(--before-ink) 50%,var(--after-ink) 50%) 1;font-size:0}.cols .from::after{content:"− 変更前　+ 変更後";font-size:13px;color:var(--ink)}}
`;

export const ARTICLE_CSS = `${COLORS}
*{box-sizing:border-box}html{overflow:hidden}
body{zoom:var(--zoom);display:flow-root;margin:0;background:var(--paper);color:var(--ink);font:14px/20px system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;overflow-wrap:anywhere;-webkit-font-smoothing:antialiased}
.row{display:grid;grid-template-columns:1fr 1fr}.new .row{grid-template-columns:1fr}
.half{position:relative;min-width:0;padding:3px 12px 3px 24px}.half+.half{border-left:1px solid var(--line)}
/* Only a whole paragraph gets a background. Where a few words changed, the marks on the words are enough. */
.del>.old,.check{background:var(--before)}.add>.now{background:var(--after)}
.old::before,.now::before,.check::before,.edited::before{position:absolute;left:4px;width:16px;text-align:center;font-weight:700;color:var(--before-ink)}.old::before{content:"−"}.now::before{content:"+";color:var(--after-ink)}.check::before{content:"!"}.edited::before{content:"●";color:var(--after-ink);font-size:9px}
/* All of a new article is new, so marking every paragraph would only be noise. */
.new .now{background:none}.new .now::before{content:none}
.void::after{color:var(--dim);font-size:14px}.add>.void::after{content:"（なし）"}.del>.void::after{content:"（削除）"}.pair>.void:first-child::after{content:"（原文になし）"}.pair>.void:last-child::after{content:"（訳なし）"}
.k-title{padding-top:16px}.k-h1,.k-h2{padding-top:14px}.k-h3,.k-h4,.k-h5,.k-h6{padding-top:10px}.k-img{padding-block:6px}
.title,h1,h2,h3,h4,h5,h6{margin:0;font-size:14px;font-weight:700;line-height:1.4;letter-spacing:.01em;font-feature-settings:"palt"}.title{font-size:19px}h1{font-size:18px}h2{font-size:17px}h3{font-size:15px}
p,pre,blockquote{margin:0}p,.li{text-wrap:pretty}pre{white-space:pre-wrap;font-size:13px;line-height:1.5}blockquote{border-left:3px solid var(--line);padding-left:14px;color:var(--dim);line-height:1.5}
.li{display:flex;gap:8px}.li>i{font-style:normal;min-width:1.3em;text-align:right;color:var(--dim)}
.tr{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);border:1px solid var(--line)}.tr>span{padding:3px 10px}.tr>span+span{border-left:1px solid var(--line)}.tr [data-cell=th]{font-weight:700;background:var(--fold)}
/* The rows of a table touch and share a border, also when the other side is higher. */
.k-tr{display:grid;grid-template:1fr/minmax(0,1fr);padding-block:0}.k-tr.first{padding-top:6px}.k-tr.last{padding-bottom:6px}.k-tr:not(.first)>.tr{margin-top:-1px}
.k-tr::before{top:4px}.k-tr.first::before{top:10px}.k-tr>.note{padding-bottom:4px}
img{max-width:100%;height:auto;display:block;border:1px solid var(--line)}a{color:inherit;text-decoration-color:var(--dim);text-underline-offset:3px}
.media{padding:6px 10px;background:var(--fold);border:1px dashed var(--dim);font-size:13px}
ins,del{padding:1px 0}ins{color:var(--after-ink);text-decoration:none;box-shadow:inset 0 -2px var(--after-ink);-webkit-box-decoration-break:clone;box-decoration-break:clone}del{color:var(--before-ink);text-decoration:line-through 2px}
.note{font-size:12px;line-height:1.5;margin-top:2px;color:var(--dim)}code{font:12px ui-monospace,Menlo,monospace}
summary{display:flex;align-items:center;gap:14px;list-style:none;cursor:pointer;-webkit-user-select:none;user-select:none;padding:3px 0 3px 24px;color:var(--dim);font-size:12px}summary::-webkit-details-marker{display:none}summary:hover{color:var(--ink)}summary::after{content:"";flex:1;border-top:1px dashed var(--dim);opacity:.6}
details:first-child>summary{padding-top:8px}summary span{display:flex;align-items:center;gap:6px;margin-left:-20px}summary svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8}
/* Only the column where the mouse last went down can be selected. data-column keeps it so after the release,
   or the other column would be colored too until the script has read the selection. Delaying it with a
   transition does not work in WebKit. */
:root:has(.half:first-child:active) .half+.half,:root:has(.half+.half:active) .half:first-child:not(:last-child),
:root[data-column=left]:not(:has(.half:active)) .half+.half,:root[data-column=right]:not(:has(.half:active)) .half:first-child:not(:last-child){-webkit-user-select:none;user-select:none}
details[open] .closed,details:not([open]) .opened{display:none}
::highlight(comment){background-color:var(--comment)}.noted{outline:5px solid var(--comment)}
/* The chosen change. Only a line: a background already means that a whole paragraph was added or deleted.
   In front, or the next row of a table would cover the lower edge. */
.hit{position:relative}.hit::after{content:"";position:absolute;z-index:1;inset:0;border:1px solid var(--ink);pointer-events:none}
@media(max-width:640px){.row{grid-template-columns:1fr}.half{padding-inline:24px 5px}.half+.half{border-left:0}.old::before,.now::before,.check::before,.edited::before{left:2px}.void,.same .half:first-child:not(:last-child){display:none}}
/* Articles set text colors for a white page, which would vanish on a dark one. */
:root[data-theme=dark] .half :is([style],[color],[bgcolor]){color:inherit!important;background-color:transparent!important}
`;

// In a template literal, so a backslash is written twice. A single one is dropped, which breaks regular expressions.
export const PAGE_SCRIPT = `
const $=(s,r=document)=>[...r.querySelectorAll(s)];
const KEY='zendesk-help-center-preview-theme',system=matchMedia('(prefers-color-scheme: dark)'),themeButton=document.getElementById('theme');
const saved=(key=KEY)=>{try{return localStorage.getItem(key)}catch{return null}};
const theme=()=>document.documentElement.dataset.theme;
const setTheme=value=>{
  [document,...$('iframe').map(f=>f.contentDocument)].forEach(d=>{if(d&&d.documentElement)d.documentElement.dataset.theme=value});
  themeButton.ariaLabel=value==='dark'?'ライトモードにする':'ダークモードにする';
};
setTheme(saved()||(system.matches?'dark':'light'));
themeButton.onclick=()=>{
  setTheme(theme()==='dark'?'light':'dark');
  try{localStorage.setItem(KEY,theme())}catch{}
};
system.addEventListener('change',()=>{if(!saved())setTheme(system.matches?'dark':'light')});

// No more than this: in two columns, the cells of a table would hold one letter in each line.
const ZOOM_KEY='zendesk-help-center-preview-zoom',ZOOMS=[80,90,100,110,125,150];
const [smaller,reset,larger]=$('.zoom button');
let zoom=ZOOMS.find(z=>z===Number(saved(ZOOM_KEY)))||100;
const showZoom=()=>{
  [document,...$('iframe').map(f=>f.contentDocument)].forEach(d=>{if(d&&d.documentElement)d.documentElement.style.setProperty('--zoom',zoom/100)});
  reset.textContent=zoom+'%';
  smaller.disabled=zoom===ZOOMS[0];
  larger.disabled=zoom===ZOOMS[ZOOMS.length-1];
};
showZoom();
const setZoom=value=>{
  const back=panes.find(p=>p.el.offsetParent).hold();
  zoom=value;
  showZoom();
  panes.forEach(p=>p.fit());
  back();
  comments.follow();
  try{localStorage.setItem(ZOOM_KEY,zoom)}catch{}
};
smaller.onclick=()=>setZoom(ZOOMS[ZOOMS.indexOf(zoom)-1]);
larger.onclick=()=>setZoom(ZOOMS[ZOOMS.indexOf(zoom)+1]);
reset.onclick=()=>setZoom(100);

const make=(tag,className,text)=>{const e=document.createElement(tag);e.className=className;e.textContent=text;return e};
const panes=[];
const comments=(()=>{
  const byId=id=>document.getElementById(id),one=(s,r)=>$(s,r)[0];
  const panel=byId('comments'),box=byId('write'),bar=byId('send'),toggle=byId('comment-list'),header=one('.bar');
  const text=one('textarea',box),shots=one('.shots',box),picker=one('input',box);
  const ask=byId('ask');
  const send=one('.send',bar),status=one('[role=status]',bar),newer=one('.newer',bar);
  // Without the server there is nobody to send to.
  const offline=location.protocol==='file:';
  const list=[],sent=[];
  // "opened" is the earlier comment that the box shows, or null for a new one.
  let target=null,images=[],opened=null,busy=false,timer=0;
  const written=()=>!!(text.value.trim()||images.length);
  const changed=()=>opened?!sent.includes(opened)&&(text.value.trim()!==opened.text||images.join()!==opened.images.join()):written();
  const highlight=()=>panes.forEach(pane=>{
    const w=pane.frame.contentWindow,targets=[...list,...sent,{target:box.hidden?null:target}].flatMap(c=>c.target&&c.target.pane===pane?[c.target]:[]);
    if(!w)return;
    $('img',w.document).forEach(i=>i.classList.toggle('noted',targets.some(t=>t.image===i)));
    if(!w.Highlight)return;
    const ranges=targets.flatMap(t=>t.ranges);
    w.CSS.highlights.set('comment',new w.Highlight(...ranges));
  });
  const refresh=()=>{
    const waiting=list.length+(written()&&!opened?1:0),all=list.length+sent.length;
    one('.add',box).disabled=!written();
    send.disabled=busy;
    send.hidden=!waiting&&!busy;
    send.textContent=busy?'送っています…':'Claude に送る（'+waiting+' 件）';
    // Not while writing: it would cover the box.
    bar.hidden=!box.hidden||send.hidden&&!status.textContent;
    one('em',toggle).textContent=all||'';
    highlight();
    panes.forEach(p=>p.fit());
  };
  const thumbnails=(into,pictures,remove)=>into.replaceChildren(...pictures.map((url,i)=>{
    const img=make('img','','');img.src=url;img.alt='添付した画像 '+(i+1);
    if(!remove)return img;
    const b=make('button','','');b.title=b.ariaLabel='画像 '+(i+1)+' を外す';b.append(img);b.onclick=()=>remove(i);
    return b;
  }));
  const drawImages=()=>{thumbnails(shots,images,sent.includes(opened)?null:i=>{images.splice(i,1);drawImages()});refresh()};
  const item=(c,done)=>{
    const li=document.createElement('li'),t=c.target,pictures=make('div','shots',''),head=make('div','head','');
    const place=make('button','place',t?t.section+'：'+(t.selected||t.paragraph):'記事全体');
    place.onclick=()=>{if(t){reveal(t.pane);t.pane.jump(t.row)}};
    thumbnails(pictures,c.images);
    head.append(place);
    li.append(head,make('p','',c.text),...(c.images.length?[pictures]:[]));
    if(!done){
      const [edit,drop]=byId('own').content.cloneNode(true).children;
      edit.onclick=()=>{
        const from=edit.getBoundingClientRect();
        keep();
        if(t){reveal(t.pane);t.pane.jump(t.row)}
        open(t,t?near(t):from,c);
      };
      drop.onclick=()=>{
        one('.ok',ask).onclick=()=>{
          ask.close();
          // It may have been sent while the question was open.
          if(!list.includes(c))return;
          if(opened===c)close();
          list.splice(list.indexOf(c),1);
          draw();
        };
        ask.showModal();
      };
      head.append(drop);
      li.append(edit);
    }
    return li;
  };
  const draw=()=>{
    one('.sent',panel).replaceChildren(...sent.map(c=>item(c,true)));
    one('.list',panel).replaceChildren(...list.map(c=>item(c)));
    one('.empty',panel).hidden=!!(list.length+sent.length);
    refresh();
  };
  const close=()=>{box.hidden=true;target=opened=null;images=[];text.value='';shots.replaceChildren();refresh()};
  // Adds what is being written, so that nothing is lost when another place is chosen.
  const keep=()=>{
    if(opened){
      if(changed()&&written())Object.assign(opened,{text:text.value.trim(),images});
    }else if(written()){
      const view=target?target.pane.el.closest('.view'):views.find(v=>!v.hidden);
      list.push({target,text:text.value.trim(),images,locale:view.dataset.locale});
    }
    close();
    draw();
  };
  const idle=()=>{if(!box.hidden&&!changed())close()};
  // "at" is in window coordinates: below it if there is room, otherwise above.
  const put=at=>{
    const right=document.documentElement.clientWidth-(panel.hidden?0:panel.offsetWidth),{offsetWidth:w,offsetHeight:h}=box;
    const below=at.bottom+10,above=at.top-h-10,top=header.offsetHeight+8;
    const y=below+h<=innerHeight-8?below:above>=top?above:Math.max(top,innerHeight-h-8);
    box.style.left=scrollX+Math.max(8,Math.min(at.left,right-w-8))+'px';
    box.style.top=scrollY+y+'px';
  };
  const open=(place,at,draft)=>{
    const done=sent.includes(draft);
    target=place;opened=draft||null;images=draft?[...draft.images]:[];text.value=draft?draft.text:'';
    text.readOnly=done;
    one('.add',box).hidden=one('.tools label',box).hidden=done;
    one('.add',box).textContent=draft?'更新':'追加';
    one('.cancel',box).textContent=done?'閉じる':'キャンセル';
    one('.target',box).textContent=done?'送ったコメント':draft?'書いたコメント':!place?'記事全体へのコメント':place.selected?'選んだ文へのコメント':'画像へのコメント';
    box.hidden=false;
    drawImages();
    put(at);
    text.focus({preventScroll:true});
  };
  const near=({pane,ranges,image},x)=>{
    const f=pane.frame.getBoundingClientRect(),rects=(image?[image]:ranges).flatMap(r=>[...r.getClientRects()]),last=rects[rects.length-1];
    return {left:f.left+(x===undefined?last.right:x)-24,top:f.top+Math.min(...rects.map(r=>r.top)),bottom:f.top+Math.max(...rects.map(r=>r.bottom))};
  };
  const describe=(pane,row,half,selected,ranges,image)=>{
    const number=id=>Number(id.slice(4)),copy=half.cloneNode(true),picture=$('img',copy)[0];
    $('.note',copy).forEach(n=>n.remove());
    const section=$('.sec',pane.el).filter(b=>number(b.dataset.row)<=number(row.id)).pop();
    const old=row.classList.contains('del')?'［削除する段落］':half.nextElementSibling?'［左の列：'+$('.cols>span',pane.el)[0].textContent+'］':'';
    const paragraph=old+[copy.textContent.trim(),picture?'［画像 '+picture.dataset.src+' '+picture.alt+'］':''].filter(Boolean).join(' ');
    return {pane,row:row.id,section:$('span',section)[0].textContent,paragraph,selected,ranges,image};
  };
  const addFiles=files=>text.readOnly||[...files].filter(f=>f.type.startsWith('image/')).forEach(f=>{
    if(!picker.accept.split(',').includes(f.type)){status.textContent='使える画像は PNG・JPEG・GIF・WebP です。';refresh();return}
    const reader=new FileReader(),into=images;
    reader.onload=()=>{into.push(reader.result);if(into===images)drawImages();else draw()};
    reader.readAsDataURL(f);
  });
  const show=state=>{
    if(state.newer){
      status.textContent='直したプレビューができました。';
      newer.href='/'+state.newer;newer.hidden=false;
      return refresh();
    }
    status.textContent=state.unread?'送りました。チャットで「コメントを見て」と伝えると、Claude が直します。':'Claude に届きました。直したプレビューができると、ここに出ます。';
    clearTimeout(timer);
    timer=setTimeout(async()=>{
      try{show(await(await fetch(location.pathname+'/state')).json())}
      catch{status.textContent='Claude Code とつながっていません。チャットを確かめてください。'}
    },2000);
  };
  send.onclick=async()=>{
    keep();
    busy=true;refresh();
    const batch=[...list];
    try{
      const body=JSON.stringify({comments:batch.map(({locale,text,images,target:t})=>({locale,text,images,section:t?t.section:'',paragraph:t?t.paragraph:'',selected:t?t.selected:''}))});
      const response=await fetch(location.pathname+'/comments',{method:'POST',headers:{'Content-Type':'application/json'},body});
      if(!response.ok)throw Error(await response.text());
      sent.push(...list.splice(0,batch.length));
      show(await response.json());
    }catch(error){
      status.textContent='送れませんでした。'+(error instanceof TypeError?'Claude Code が動いているか確かめてください。':error.message);
    }
    busy=false;draw();
  };
  toggle.hidden=offline;
  document.body.classList.toggle('offline',offline);
  toggle.onclick=()=>{panel.hidden=!panel.hidden;document.body.classList.toggle('commenting',!panel.hidden);draw()};
  one('.close',panel).onclick=toggle.onclick;
  one('.cancel',ask).onclick=()=>ask.close();
  ask.onclick=e=>{if(e.target===ask)ask.close()};
  one('.whole',panel).onclick=e=>{keep();open(null,e.target.getBoundingClientRect())};
  one('.add',box).onclick=keep;
  one('.cancel',box).onclick=close;
  text.oninput=refresh;
  text.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&written())keep();
    if(e.key==='Escape')idle();
  };
  text.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();addFiles(e.clipboardData.files)}};
  // The box takes the focus, but someone may have selected the text only to copy it.
  text.oncopy=e=>{
    if(text.selectionStart!==text.selectionEnd||!target||!target.selected)return;
    e.preventDefault();
    e.clipboardData.setData('text/plain',target.selected);
  };
  picker.onchange=()=>{addFiles(picker.files);picker.value=''};
  box.ondragover=e=>{e.preventDefault();box.classList.add('drop')};
  box.ondragleave=()=>box.classList.remove('drop');
  box.ondrop=e=>{e.preventDefault();box.classList.remove('drop');addFiles(e.dataTransfer.files)};
  addEventListener('mousedown',e=>{if(!box.contains(e.target))idle()});
  addEventListener('beforeunload',e=>{if(list.length||written())e.preventDefault()});
  return {
    keep,offline,
    /** Moves the open box to where its text is now. */
    follow(){if(!box.hidden&&target)put(near(target))},
    /** Opens the box next to the selection, at the mouse if it was made with one. A click on a marked text opens its comment, and one on a picture is about the picture. */
    selection(pane,x,picture){
      const d=pane.frame.contentDocument,s=d.getSelection();
      // A click on a picture selects nothing, not even a place.
      const image=picture&&!String(s).trim()?picture:undefined;
      if(offline||!image&&!s.rangeCount)return idle();
      const from=image||s.anchorNode,start=(from.closest?from:from.parentElement).closest('.half');
      if(!start)return idle();
      if(s.isCollapsed||image){
        const c=[...sent,...list].findLast(({target:t})=>t&&t.pane===pane&&(image?t.image===image:t.ranges.some(r=>r.isPointInRange(from,s.anchorOffset))));
        if(!c&&!image)return idle();
        keep();
        pane.mark(null);
        const place=c?c.target:describe(pane,start.parentNode,start,'',[],image);
        open(place,near(place,x),c);
        // So that Safari notices the next click on the same place.
        return s.removeAllRanges();
      }
      // Firefox makes one range for each part that can be selected.
      const range=s.getRangeAt(0).cloneRange(),end=s.getRangeAt(s.rangeCount-1);
      range.setEnd(end.endContainer,end.endOffset);
      // Rows have two columns. Only the one where the selection began is meant.
      const column=[...start.parentNode.children].indexOf(start);
      const parts=$('.row',d).filter(row=>range.intersectsNode(row)&&!row.closest('details:not([open])')).map(row=>{
        const half=row.children[Math.min(column,row.children.length-1)],part=d.createRange();
        part.selectNodeContents(half);
        if(range.compareBoundaryPoints(Range.START_TO_START,part)>0)part.setStart(range.startContainer,range.startOffset);
        if(range.compareBoundaryPoints(Range.END_TO_END,part)<0)part.setEnd(range.endContainer,range.endOffset);
        return {row,half,part,text:part.toString().trim()};
      }).filter(p=>p.text);
      if(!parts.length)return idle();
      keep();
      pane.mark(null);
      const place=describe(pane,parts[0].row,parts[0].half,parts.map(p=>p.text).join('\\n'),parts.map(p=>p.part));
      open(place,near(place,x));
      // The mark shows what was chosen, and the selection would also cover the other column.
      if(pane.frame.contentWindow.Highlight)s.removeAllRanges();
    },
  };
})();

const setup=el=>{
  const frame=$('iframe',el)[0],changes=$('.change',el),position=$('.position',el)[0];
  let current=0;
  const fit=()=>{
    const d=frame.contentDocument;
    if(!d||!d.body||!el.offsetParent)return;
    frame.style.height=Math.ceil(d.body.getBoundingClientRect().height)+'px';
    const folds=$('details',d);
    const open=!!folds.length&&folds.every(f=>f.open);
    $('.unfold',el).forEach(b=>{
      b.classList.toggle('open',open);
      $('span',b)[0].textContent=open?'変更のない段落をたたむ':'すべての段落を表示';
    });
  };
  const watchSelection=d=>{
    let picture;
    const press=()=>{
      if(d.querySelector(':active')&&!d.querySelector('.hit:active'))mark(null);
      const half=d.querySelector('.half:active');
      if(!half)return;
      d.documentElement.dataset.column=half.nextElementSibling?'left':half.previousElementSibling?'right':'';
      picture=$('img:active',half)[0];
      return half;
    };
    const react=x=>{comments.selection(pane,x,picture);picture=undefined};
    let heard=false;
    d.addEventListener('probe',()=>heard=true);
    d.dispatchEvent(new Event('probe'));
    if(heard){
      // After a click on the article, the frame gets the keys.
      d.addEventListener('keydown',shortcut);
      // Later, because a click on selected text only clears the selection after this event.
      let timer=0;
      d.addEventListener('mousedown',()=>{clearTimeout(timer);timer=0;press()});
      d.addEventListener('mouseup',e=>{timer=setTimeout(()=>{timer=0;react(e.clientX)})});
      // Shift is also released after a Shift+click, which the mouse event handles.
      d.addEventListener('keyup',e=>{if(e.key==='Shift'&&!timer&&!d.getSelection().isCollapsed)comments.selection(pane)});
      return;
    }
    // Some versions of Safari (26.0, not 27.2) run no listeners in a frame without scripts, so wait until the selection stays the same.
    const state=()=>{const s=d.getSelection();return [s.anchorNode,s.anchorOffset,s.focusNode,s.focusOffset]};
    let before=state(),calm=7;
    setInterval(()=>{
      if(!el.offsetParent)return;
      const now=state(),held=press();
      // The frame would keep the keys from the page. In Safari, only focus() takes them back. A selection needs the focus to be copied, and a link to be opened.
      if(document.activeElement===frame&&d.activeElement===d.body&&!d.querySelector(':active')&&d.getSelection().isCollapsed){frame.blur();focus()}
      calm=!held&&now.every((v,i)=>v===before[i])?calm+1:0;
      before=now;
      if(calm!==6)return;
      react();
      before=state();
    },40);
  };
  let watched=null;
  const watch=()=>{
    const d=frame.contentDocument;
    if(watched===d)return;
    watched=d;
    setTheme(theme());showZoom();fit();
    watchSelection(d);
    $('img',d).forEach(i=>{
      i.addEventListener('load',fit);
      if(!comments.offline)Object.assign(i,{title:'押すとコメントを書けます'}).style.cursor='pointer';
    });
    new ResizeObserver(fit).observe(d.body);
  };
  // Not on load, which waits for every picture of the article.
  const start=()=>{
    const d=frame.contentDocument;
    if(d&&d.readyState!=='loading'&&d.querySelector('.row'))watch();
    else setTimeout(start,30);
  };
  start();
  const mark=row=>{
    $('.hit',frame.contentDocument).forEach(x=>x.classList.remove('hit'));
    if(row)row.classList.add('hit');
  };
  const covered=()=>{const cols=$('.cols',el)[0];return cols.offsetHeight+parseFloat(getComputedStyle(cols).top)};
  const place=row=>{const r=row.getBoundingClientRect();return {top:frame.getBoundingClientRect().top+r.top,height:r.height}};
  const below=row=>{const r=place(row);return r.top+r.height>covered()};
  const chosen=()=>$('.hit',frame.contentDocument).find(row=>below(row)&&place(row).top<innerHeight);
  const first=rows=>$(rows,frame.contentDocument).find(row=>!row.closest('details:not([open])')&&below(row));
  // Returns what scrolls back to the same words after their size changed: the chosen change, or else what is at the top.
  const hold=()=>{
    const hit=chosen(),row=hit||first('.row');
    if(!row||!scrollY&&!hit)return ()=>{};
    const from=place(row),y=Math.max(from.top,covered()),part=(y-from.top)/from.height;
    return ()=>{const to=place(row);scrollBy(0,to.top+part*to.height-y)};
  };
  // The paragraph that is being read, and what shows it at the same height in the pane that compares it with something else.
  const reading=()=>{
    const hit=chosen(),line=hit&&hit.dataset.line,row=line?hit:first('.row[data-line]');
    return row&&(line||scrollY)?{line:row.dataset.line,top:place(row).top,chosen:!!line}:null;
  };
  const resume=({line,top,chosen})=>{
    const row=$('.row[data-line="'+line+'"]',frame.contentDocument)[0];
    if(!row)return;
    let folded=row.closest('details:not([open])');
    if(chosen){
      if(folded){folded.open=true;folded=null;fit()}
      mark(row);
    }
    scrollBy(0,place(folded||row).top-top);
  };
  const jump=id=>{
    const d=frame.contentDocument,row=d.getElementById(id);
    if(!row)return;
    const folded=row.closest('details');
    if(folded)folded.open=true;
    fit();
    mark(row);
    const r=row.getBoundingClientRect(),hidden=covered();
    scrollTo({top:scrollY+frame.getBoundingClientRect().top+r.top-hidden-Math.max(16,(innerHeight-hidden-r.height)/2)});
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
    fit();
  });
  const pane={el,frame,fit,hold,reading,resume,jump,mark};
  return pane;
};
const views=$('.view');
panes.push(...$('.pane').map(setup));
const tabs=$('[data-view]');
const show=(elements,chosen)=>{comments.keep();elements.forEach(e=>e.hidden=e!==chosen);panes.forEach(p=>p.fit())};
// What the languages are compared with, as far as they can be: not all of them have both.
const modes=$('[data-mode]',$('.bar')[0]);
let mode='changes';
const viewOf=b=>{const lang=b.closest('.lang');return lang?views[$('.lang').indexOf(lang)]:views[0]};
const compare=to=>{
  mode=to;
  views.forEach(view=>{
    const own=$('.pane',view);
    show(own,own.find(p=>p.dataset.mode===mode)||own[0]);
  });
  point();
};
const point=()=>modes.forEach(b=>b.setAttribute('aria-pressed',$('.pane',viewOf(b)).some(p=>p.offsetParent&&p.dataset.mode===b.dataset.mode)));
compare(mode);
modes.forEach(b=>b.onclick=()=>{
  if(b.ariaPressed==='true')return;
  const visible=()=>panes.find(p=>p.el.offsetParent),view=viewOf(b);
  if(view.hidden){
    // The only choice of a language says nothing about the others.
    if($('.pane',view).length>1)compare(b.dataset.mode);
    return choose(views.indexOf(view));
  }
  const at=visible().reading();
  compare(b.dataset.mode);
  if(at)visible().resume(at);
});
const reveal=pane=>{
  const view=pane.el.closest('.view');
  if(view.hidden)choose(views.indexOf(view));
  if(pane.el.hidden)compare(pane.el.dataset.mode);
};
const cards=$('.paste');
const choose=i=>{cards.forEach(c=>c.hidden=true);
  tabs.forEach((t,k)=>{
    t.setAttribute('aria-current',k===i);
    t.parentElement.classList.toggle('current',k===i);
    // Round the ends, so the only other language has both keys. The first one is shown, and points to where it is.
    const sides=[[i+1,'ArrowRight'],[i-1,'ArrowLeft']];
    t.dataset.key=k===i?'':(k<i?sides.reverse():sides).filter(([n])=>(n+tabs.length)%tabs.length===k).map(([,key])=>key).join(' ');
  });
  show(views,views[i]);point();
  if(tabs[i])tabs[i].parentElement.scrollIntoView({block:'nearest',inline:'nearest'});
  scrollTo({top:0});
};
tabs.forEach((t,i)=>t.onclick=()=>choose(i));
choose(0);
// A button either chooses a change itself or has nothing to do with the chosen one.
addEventListener('click',e=>{if(!e.target.closest('button,a,#write,dialog'))panes.forEach(p=>p.mark(null))});
const keys=document.getElementById('keys');
// Two buttons can share a key, which then presses the one that is not pressed yet, in the language that is shown.
const buttonOf=key=>$('[data-key]').find(b=>b.dataset.key.split(' ').includes(key)&&b.ariaPressed!=='true'&&!b.closest('[hidden],.lang:not(.current) .modes'));
document.getElementById('show-keys').onclick=()=>{
  if(keys.open)return keys.close();
  // A translation next to its source has nothing to unfold.
  $('[data-for]',keys).forEach(row=>row.hidden=!buttonOf(row.dataset.for));
  keys.showModal();
};
$('.close',keys)[0].onclick=()=>keys.close();
keys.onclick=e=>{if(e.target===keys)keys.close()};
const tip=document.getElementById('tip');
let resting=0;
const hideTip=()=>{clearTimeout(resting);tip.hidden=true};
$('[data-key]').forEach(button=>{
  button.onmouseleave=hideTip;
  button.onmouseenter=()=>{
    hideTip();
    const [key]=button.dataset.key.split(' '),row=$('[data-for]',keys).find(r=>r.dataset.for===key);
    if(!row||button.closest('.lang:not(.current) .modes'))return;
    resting=setTimeout(()=>{
      tip.replaceChildren(make('span','',$('dt',row)[0].textContent),...$('kbd',row).map(k=>k.cloneNode(true)));
      tip.hidden=false;
      const at=button.getBoundingClientRect(),room=document.documentElement.clientWidth-tip.offsetWidth-8;
      tip.style.left=Math.max(8,Math.min(at.left+(at.width-tip.offsetWidth)/2,room))+'px';
      // Below all of a tab, or the name of a language would cover what it can be compared with.
      tip.style.top=(button.closest('.lang')||button).getBoundingClientRect().bottom+6+'px';
    },500);
  };
});
addEventListener('mousedown',hideTip);
addEventListener('scroll',hideTip);
// By the place of the key: with Option, a Mac types other characters. + is on Equal, or on Semicolon on a Japanese keyboard.
const KEY_OF={Equal:'+',Semicolon:'+',Minus:'-',Digit0:'0',Slash:'/'};
// Presses the button with the same data-key. Option, as the browser has its own use for the same keys with Command or Ctrl.
// A declaration, as the frames may already be listening with it.
function shortcut(e){
  hideTip();
  if(e.key==='Escape')cards.forEach(c=>c.hidden=true);
  if(!e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.target.closest('textarea,input'))return;
  // The question has to be answered first.
  if(document.getElementById('ask').open)return;
  const key=KEY_OF[e.code]||e.code;
  // With Shift, the arrows select text. What these do would be hidden behind the list of the keys.
  if(key.startsWith('Arrow')&&e.shiftKey||keys.open&&/^Arrow|Key[CM]/.test(key))return;
  const button=buttonOf(key);
  if(!button)return;
  e.preventDefault();
  // Held down, these would only flicker, or open the article many times.
  if(!e.repeat||!['/','KeyA','KeyC','KeyD','KeyL','KeyM','KeyO','ArrowLeft','ArrowRight'].includes(key))button.click();
}
addEventListener('keydown',shortcut);
const flash=(button,copied)=>{
  const words=$('span',button)[0]||button,label=button.dataset.label??=words.textContent;
  // Both are shorter than the labels, and must not move the buttons next to it.
  button.style.minWidth=button.getBoundingClientRect().width+'px';
  words.textContent=copied?'コピーしました':'コピーできません';
  // In a narrow window the button has only an icon. What to do next appears below it, but not after a failure.
  button.classList.toggle('said',!copied);
  setTimeout(()=>{words.textContent=label;button.style.minWidth='';button.classList.remove('said')},1600);
};
const put=(button,formats)=>{
  let copied=false;
  const write=e=>{
    e.preventDefault();
    for(const [type,data] of Object.entries(formats))e.clipboardData.setData(type,data);
    copied=true;
  };
  document.addEventListener('copy',write);
  document.execCommand('copy');
  document.removeEventListener('copy',write);
  flash(button,copied);
  return copied;
};
$('.copy').forEach(button=>button.onclick=()=>{
  const card=cards[views.findIndex(v=>!v.hidden)],{html,base}=card.dataset,doc=new DOMParser().parseFromString(html,'text/html');
  for(const name of ['src','href'])$('['+name+']',doc).forEach(e=>{
    const url=e.getAttribute(name);
    if(!url.startsWith('#')&&URL.canParse(url,base))e.setAttribute(name,new URL(url,base).href);
  });
  const formatted=doc.body.innerHTML;
  // Never the source here: an editor that takes the text version would show the tags to readers.
  $('h1,h2,h3,h4,h5,h6,p,li,tr,pre,br',doc).forEach(e=>e.after('\\n'));
  const text=doc.body.textContent.replace(/[\\r\\n]+/g,'\\n').trim();
  if(put(button,{'text/html':formatted,'text/plain':text}))card.hidden=false;
});
$('.title-copy').forEach(button=>button.onclick=async()=>{
  try{await navigator.clipboard.writeText(button.closest('.paste').dataset.title);flash(button,true)}catch{flash(button,false)}
});
$('.paste .close').forEach(button=>button.onclick=()=>button.closest('.paste').hidden=true);
addEventListener('mousedown',e=>{if(!e.target.closest('.paste'))cards.forEach(c=>c.hidden=true)});
`;
