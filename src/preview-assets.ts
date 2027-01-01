// Warm = before, cool = after, in both themes. Avoids red/green, which some readers cannot tell apart.
// Light: dark frame around a white article. Dark: deep sea, article included.
const ARTICLE_COLORS = `
:root{color-scheme:light;--paper:#fff;--ink:#1d212b;--dim:#586073;--line:#d6dae3;--void:#f5f6f9;--fold:#eef1f5;--fold-ink:#454d60;--focus:#127a96;--comment:#ffe680;
--before:#fdf4e5;--before-mark:#f7cd8a;--before-ink:#804a00;--after:#e7f5fa;--after-mark:#a5dcec;--after-ink:#0b5a72}
:root[data-theme=dark]{color-scheme:dark;--paper:#11232f;--ink:#e6f1f5;--dim:#9cb4c0;--line:#25404f;--void:#0e1e29;--fold:#172c39;--fold-ink:#a9c1cc;--focus:#76e0d0;--comment:#6b5c12;
--before:#33251f;--before-mark:#86452f;--before-ink:#ffb89b;--after:#0f3438;--after-mark:#156a68;--after-ink:#84e6d8}`;

export const PAGE_CSS = `${ARTICLE_COLORS}
:root{--bar:52px;--head:#15171e;--head-dim:#a4aabc;--tag:#7cd3ea;--tag-ink:#0d2a33;--chip:#282c38;--chip-on:#363b4a;--chip-ink:#dde1ec;--warn-ink:#f3cd8e;
--side:#1c1f28;--side-ink:#eceef4;--side-dim:#a4aabc;--side-line:#343947;--badge:#2a2f3c;--badge-ink:#c5cbda;--label:#3f4557;--label-before:#5c4427;--label-after:#1d4858;--side-before:#f3bd6a;--side-after:#8cddf2}
:root[data-theme=dark]{--head:#08131b;--head-dim:#9cb4c0;--tag:#76e0d0;--tag-ink:#06312b;--chip:#1a3240;--chip-on:#254656;--chip-ink:#d5e6ed;--warn-ink:#ffc2a6;
--side:#11232f;--side-ink:#e6f1f5;--side-dim:#9cb4c0;--side-line:#25404f;--badge:#172c39;--badge-ink:#a9c1cc;--label:#2b4d5e;--label-before:#4f3229;--label-after:#12504f;--side-before:#ffb89b;--side-after:#84e6d8}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;font:14px/1.6 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;color:var(--ink);background:var(--paper)}
button{font:inherit;color:inherit;cursor:pointer}:focus-visible{outline:2px solid var(--tag);outline-offset:-2px}
/* Stays while the page scrolls. What is below it scrolls away, so nothing has to change size. */
.bar{position:sticky;top:0;z-index:10;display:flex;gap:20px;align-items:center;height:var(--bar);padding:0 28px;background:var(--head);color:#fff}
h1{margin:0;font-size:18px;line-height:1.4}.bar h1{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tabs{display:flex;flex:1;min-width:0;align-self:stretch;overflow-x:auto}.tabs button{flex-shrink:0;border:0;border-bottom:3px solid transparent;background:none;padding:3px 14px 0;color:var(--head-dim)}.tabs button:hover{color:#fff}.tabs [aria-selected=true]{border-color:var(--tag);color:#fff;font-weight:700}
.tabs em{margin-left:8px;padding:0 7px;border-radius:99px;background:var(--warn-ink);color:var(--head);font-style:normal;font-size:12px;font-weight:700}
.actions{display:flex;gap:8px;align-items:center}.actions button{display:inline-flex;gap:7px;align-items:center;min-height:34px;white-space:nowrap;font-size:13px}
.original{display:inline-flex;gap:5px;align-items:center;color:var(--tag);text-underline-offset:3px}.original svg{width:13px;height:13px}
.bar svg,.original svg,.unfold svg{flex-shrink:0;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.bar svg,.unfold svg{width:16px;height:16px}.unfold{display:inline-flex;gap:6px;align-items:center}.unfold:not(.open) .fold,.unfold.open .spread{display:none}
.actions em{min-width:20px;padding:0 6px;border-radius:99px;background:var(--tag);color:var(--tag-ink);font-style:normal;font-size:12px;font-weight:700;line-height:20px;text-align:center}.actions em:empty{display:none}
#theme{justify-content:center;width:38px;padding:0}#theme svg{width:18px;height:18px}
:root[data-theme=dark] .moon,:root:not([data-theme=dark]) .sun{display:none}
.top{display:grid;gap:10px;padding:2px 28px 14px;background:var(--head);color:#fff}.top:has(h1){padding-top:10px}
.facts{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;color:var(--head-dim);font-size:13px}
.tag{background:var(--tag);color:var(--tag-ink);border-radius:6px;padding:2px 10px;font-weight:700}
.chip{font-size:12px;min-height:30px;background:var(--chip);color:var(--chip-ink);border:0;border-radius:6px;padding:0 12px}.chip:hover{background:var(--chip-on)}
.warns{display:flex;flex-wrap:wrap;gap:2px 16px;padding:10px 14px;background:var(--chip);border-radius:8px;color:var(--warn-ink);font-size:13px}
.warns ul{flex:1 1 320px;margin:0;padding-left:18px;overflow-wrap:anywhere}
.wrap{display:grid;grid-template-columns:290px minmax(0,1fr);border-top:1px solid var(--side-line)}
.side{position:sticky;top:var(--bar);align-self:start;height:calc(100vh - var(--bar));overflow:auto;overscroll-behavior:contain;padding:0 12px 20px;color-scheme:dark;background:var(--side);color:var(--side-ink)}
.nav{position:sticky;top:0;z-index:1;display:flex;gap:6px;align-items:center;margin:0 -12px 6px;padding:8px 12px 8px 22px;background:var(--side);font-variant-numeric:tabular-nums}
.nav b{margin-right:auto;font-size:13px}.nav span{color:var(--side-dim);font-size:13px}.nav button{width:36px;height:34px;border:1px solid var(--side-line);background:none;border-radius:8px}.nav button:hover{background:var(--badge)}
.side ol{list-style:none;margin:0;padding:0}.side ol ol{margin-bottom:6px}
.side li button{display:flex;gap:10px;align-items:center;width:100%;min-height:36px;padding:5px 10px;text-align:left;border:0;background:none;border-radius:8px;font-size:13px;line-height:1.5}.side li button:hover{background:var(--badge)}
.side li button span{min-width:0;overflow-wrap:anywhere}
.sec{justify-content:space-between;color:var(--side-dim)}.sec.has{color:var(--side-ink);font-weight:700}
.sec em{flex-shrink:0;min-width:22px;text-align:center;font-style:normal;font-size:12px;background:var(--badge);color:var(--badge-ink);border-radius:99px}
.change b{flex-shrink:0;width:62px;padding:2px 0;border-radius:5px;background:var(--label);font-size:11px;line-height:1.5;text-align:center}.change.add b{background:var(--label-after);color:var(--side-after)}.change.del b{background:var(--label-before);color:var(--side-before)}
.change :is(ins,del){text-decoration:none}.change del{color:var(--side-dim)}
.change span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.side .change[aria-current=true]{background:var(--badge);border-radius:0 8px 8px 0;box-shadow:inset 3px 0 var(--tag)}
.cols{position:sticky;top:var(--bar);z-index:4;display:flex;background:var(--paper);border-bottom:1px solid var(--line);font-size:13px;font-weight:700}
.cols>span{flex:1;padding:10px 24px 10px 38px}.cols>span+span{border-left:1px solid var(--line)}.cols .from{color:var(--before-ink)}.cols .to{color:var(--after-ink)}.cols .buttons{position:absolute;right:12px;top:6px;display:flex;gap:6px;font-weight:400}
iframe{display:block;width:100%;border:0;height:80vh;background:var(--paper)}
.main{background:var(--tag);color:var(--tag-ink);font-weight:700}.main:hover{background:var(--tag);filter:brightness(1.1)}
.paste{position:absolute;right:12px;top:calc(100% + 8px);width:min(440px,calc(100vw - 24px));padding:12px 44px 14px 16px}.paste .close{position:absolute;right:6px;top:6px}/* Catches clicks on the frame, which the page does not hear. It lies behind the buttons of the bar. */
.bar:has(.paste:not([hidden]))::before{content:"";position:fixed;inset:0;z-index:-1}
.paste ol{margin:4px 0 0;padding-left:20px}.paste a{color:var(--tag)}.paste .chip{min-height:24px;background:var(--chip-on)}
#comments{position:fixed;z-index:10;inset:var(--bar) 0 0 auto;width:min(360px,100vw);display:flex;flex-direction:column;background:var(--side);color:var(--side-ink);border-left:1px solid var(--side-line);color-scheme:dark;font-size:13px}
#comments .heading{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 10px 18px;border-bottom:1px solid var(--side-line);font-size:14px}.close{width:34px;height:34px;border:0;border-radius:8px;background:none;font-size:18px}.close:hover{background:var(--badge)}
#comments .body{flex:1;overflow:auto;padding:4px 18px 170px}#comments ol{list-style:none;margin:0;padding:0}#comments li{padding:12px 0;border-bottom:1px solid var(--side-line);overflow-wrap:anywhere}#comments li p{margin:4px 0 6px;white-space:pre-wrap}.sent,.empty{color:var(--side-dim)}.whole{margin-top:12px}
.place{display:block;width:100%;padding:0;border:0;background:none;text-align:left;color:var(--side-dim);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}button.place:hover{text-decoration:underline}
#comments li .chip{min-height:26px;margin-right:6px}
#write,#send,.paste{background:var(--side);color:var(--side-ink);border:1px solid var(--side-line);border-radius:12px;box-shadow:0 10px 32px #0006;color-scheme:dark;font-size:13px}
#write{position:absolute;z-index:9;width:min(340px,calc(100vw - 16px));padding:12px}#write.drop{outline:2px dashed var(--tag)}.target{margin-bottom:6px;color:var(--side-dim);font-size:12px}
textarea{display:block;width:100%;resize:vertical;padding:10px;border:1px solid var(--side-line);border-radius:8px;background:var(--head);color:var(--side-ink);font:inherit}
.shots{display:flex;flex-wrap:wrap;gap:6px}.shots:not(:empty){margin:8px 0}.shots button{padding:0;border:1px solid var(--side-line);border-radius:6px;background:none;position:relative}.shots button::after{content:"×";position:absolute;right:2px;top:2px;width:18px;line-height:18px;border-radius:9px;background:var(--head);color:#fff;font-size:12px}
.shots img{display:block;height:56px;max-width:110px;object-fit:cover;border-radius:5px}li .shots img{border:1px solid var(--side-line)}
.tools{display:flex;gap:6px;margin-top:8px}.tools label{display:inline-flex;align-items:center;margin-right:auto;cursor:pointer}.tools label:focus-within{outline:2px solid var(--tag)}.tools input{position:absolute;width:1px;height:1px;opacity:0}.tools .main:disabled{background:var(--badge);color:var(--side-dim);cursor:default;filter:none}
#send{position:fixed;z-index:11;right:16px;bottom:16px;width:min(328px,calc(100vw - 32px));padding:12px;display:grid;gap:8px}#send p{margin:0}#send p:empty{display:none}#send .send,.newer{display:block;width:100%;padding:9px;border:0;border-radius:8px;background:var(--tag);color:var(--tag-ink);font-weight:700;text-align:center;text-decoration:none}#send .send:disabled{background:var(--badge);color:var(--side-dim);cursor:default}
@media(min-width:1100px){.commenting .view{margin-right:360px}}
@media(max-width:900px){.wrap{grid-template-columns:1fr}.side{position:static;height:auto;max-height:240px}.bar{gap:12px;padding:0 14px}.top{padding-inline:14px}}
@media(max-width:700px){.actions>button:not(.said)>span{display:none}.cols>span{padding-left:14px}.cols>span+span{display:none}.cols .from{font-size:0}.cols .from::after{content:"− 変更前　+ 変更後";font-size:13px;color:var(--ink)}}
`;

export const ARTICLE_CSS = `${ARTICLE_COLORS}
*{box-sizing:border-box}html{overflow:hidden}
body{display:flow-root;margin:0;background:var(--paper);color:var(--ink);font:15px/1.85 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;overflow-wrap:anywhere}
.row{display:grid;grid-template-columns:1fr 1fr}.new .row{grid-template-columns:1fr}
.half{position:relative;min-width:0;padding:9px 24px 9px 38px}.half+.half{border-left:1px solid var(--line)}
.old{background:var(--before)}.now{background:var(--after)}.void{background:var(--void)}
.old::before,.now::before{position:absolute;left:12px;width:16px;text-align:center;font-weight:700}.old::before{content:"−";color:var(--before-ink)}.now::before{content:"+";color:var(--after-ink)}
.check{background:var(--before)}.check::before{content:"!";position:absolute;left:12px;width:16px;text-align:center;font-weight:700;color:var(--before-ink)}
.k-h1,.k-h2{padding-top:24px}.k-h3,.k-h4,.k-h5,.k-h6{padding-top:16px}
.title{font-size:21px;font-weight:700;line-height:1.45}h1,h2,h3,h4,h5,h6,p,pre,blockquote{margin:0;line-height:1.5}p{line-height:inherit}
h1{font-size:20px}h2{font-size:19px}h3{font-size:17px}h4,h5,h6{font-size:15px}pre{white-space:pre-wrap;font-size:13px}blockquote{border-left:3px solid var(--line);padding-left:14px;color:var(--dim)}
.li{display:flex;gap:10px}.li>i{font-style:normal;min-width:1.3em;text-align:right;color:var(--dim)}
.tr{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);border:1px solid var(--line);background:var(--paper)}.tr>span{padding:7px 12px}.tr>span+span{border-left:1px solid var(--line)}.tr [data-cell=th]{font-weight:700;background:var(--fold)}
/* The rows of a table touch and share a border, also when the other side is higher. */
.k-tr{display:grid;grid-template:1fr/minmax(0,1fr);padding-block:0}.k-tr.first{padding-top:9px}.k-tr.last{padding-bottom:9px}.k-tr:not(.first)>.tr{margin-top:-1px}
.k-tr::before{top:8px}.k-tr.first::before{top:17px}.k-tr>.note{padding-bottom:8px}
img{max-width:100%;height:auto;display:block;border:1px solid var(--line);border-radius:4px}a{color:var(--after-ink)}
.media{padding:12px 14px;background:var(--fold);border:1px dashed var(--dim);border-radius:4px;font-size:13px}
ins,del{color:var(--ink);text-decoration:none;border-radius:3px;padding:1px 2px}ins{background:var(--after-mark)}del{background:var(--before-mark)}
.note{font-size:13px;line-height:1.6;margin-top:4px;color:var(--dim)}code{font:12px ui-monospace,Menlo,monospace}
summary{list-style:none;cursor:pointer;-webkit-user-select:none;user-select:none;background:var(--fold);color:var(--fold-ink);font-size:13px;padding:8px 24px 8px 38px;border-block:1px solid var(--line)}details:first-child>summary{border-top:0}summary::-webkit-details-marker{display:none}
summary span{display:flex;align-items:center;gap:8px;margin-left:-28px}summary svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
/* Only the column where the mouse last went down can be selected. data-column keeps it so after the release,
   or the other column would be colored too until the script has read the selection. Delaying it with a
   transition does not work in WebKit. */
:root:has(.half:first-child:active) .half+.half,:root:has(.half+.half:active) .half:first-child:not(:last-child),
:root[data-column=left]:not(:has(.half:active)) .half+.half,:root[data-column=right]:not(:has(.half:active)) .half:first-child:not(:last-child){-webkit-user-select:none;user-select:none}
details[open] .closed,details:not([open]) .opened{display:none}
::highlight(comment){background-color:var(--comment)}.noted{outline:4px solid var(--comment)}
.hit{position:relative}.hit::after{content:"";position:absolute;inset:0;border:2px solid var(--focus);pointer-events:none}
@media(max-width:640px){.row{grid-template-columns:1fr}.half{padding-right:14px}.half+.half{border-left:0}.void,.same .half:first-child:not(:last-child){display:none}}
/* Articles set text colors for a white page, which would vanish on a dark one. */
:root[data-theme=dark] .half :is([style],[color],[bgcolor]){color:inherit!important;background-color:transparent!important}
`;

// In a template literal, so a backslash is written twice. A single one is dropped, which breaks regular expressions.
export const PAGE_SCRIPT = `
const $=(s,r=document)=>[...r.querySelectorAll(s)];
const KEY='zendesk-help-center-preview-theme',system=matchMedia('(prefers-color-scheme: dark)'),themeButton=document.getElementById('theme');
const saved=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const theme=()=>document.documentElement.dataset.theme;
const setTheme=value=>{
  [document,...$('iframe').map(f=>f.contentDocument)].forEach(d=>{if(d&&d.documentElement)d.documentElement.dataset.theme=value});
  themeButton.title=themeButton.ariaLabel=value==='dark'?'明るい表示にする':'暗い表示にする';
};
setTheme(saved()||(system.matches?'dark':'light'));
themeButton.onclick=()=>{
  setTheme(theme()==='dark'?'light':'dark');
  try{localStorage.setItem(KEY,theme())}catch{}
};
system.addEventListener('change',()=>{if(!saved())setTheme(system.matches?'dark':'light')});

const make=(tag,className,text)=>{const e=document.createElement(tag);e.className=className;e.textContent=text;return e};
const panes=[];
const comments=(()=>{
  const byId=id=>document.getElementById(id),one=(s,r)=>$(s,r)[0];
  const panel=byId('comments'),box=byId('write'),bar=byId('send'),toggle=byId('comment-list'),header=one('.bar');
  const text=one('textarea',box),shots=one('.shots',box),picker=one('input',box);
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
    const li=document.createElement('li'),t=c.target,pictures=make('div','shots','');
    const place=make('button','place',t?t.section+'：'+(t.selected||t.paragraph):'記事全体');
    place.onclick=()=>{if(t){reveal(t.pane);t.pane.jump(t.row)}};
    thumbnails(pictures,c.images);
    li.append(place,make('p','',c.text),...(c.images.length?[pictures]:[]));
    if(!done){
      const edit=make('button','chip','書き直す'),drop=make('button','chip','消す');
      edit.onclick=()=>{
        const from=edit.getBoundingClientRect();
        keep();
        if(t){reveal(t.pane);t.pane.jump(t.row)}
        open(t,t?near(t):from,c);
      };
      drop.onclick=()=>{if(opened===c)close();list.splice(list.indexOf(c),1);draw()};
      li.append(edit,drop);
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
  const open=(place,at,draft)=>{
    const done=sent.includes(draft);
    target=place;opened=draft||null;images=draft?[...draft.images]:[];text.value=draft?draft.text:'';
    text.readOnly=done;
    one('.add',box).hidden=one('.tools label',box).hidden=done;
    one('.add',box).textContent=draft?'更新':'追加';
    one('.cancel',box).textContent=draft?'閉じる':'やめる';
    one('.target',box).textContent=done?'送ったコメント':draft?'書いたコメント':!place?'記事全体へのコメント':place.selected?'選んだ文へのコメント':'画像へのコメント';
    box.hidden=false;
    drawImages();
    const right=document.documentElement.clientWidth-(panel.hidden?0:panel.offsetWidth),{offsetWidth:w,offsetHeight:h}=box;
    const below=at.bottom+10,above=at.top-h-10,top=header.offsetHeight+8;
    const y=below+h<=innerHeight-8?below:above>=top?above:Math.max(top,innerHeight-h-8);
    box.style.left=scrollX+Math.max(8,Math.min(at.left,right-w-8))+'px';
    box.style.top=scrollY+y+'px';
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
    setTheme(theme());fit();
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
  const jump=id=>{
    const d=frame.contentDocument,row=d.getElementById(id);
    if(!row)return;
    const folded=row.closest('details');
    if(folded)folded.open=true;
    fit();
    mark(row);
    const r=row.getBoundingClientRect(),hidden=$('.cols',el)[0].getBoundingClientRect().height+$('.bar')[0].offsetHeight;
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
  const pane={el,frame,fit,previous,next,jump,mark};
  return pane;
};
const views=$('.view');
panes.push(...$('.pane').map(setup));
const tabs=$('[data-view]');
const show=(elements,chosen)=>{comments.keep();elements.forEach(e=>e.hidden=e!==chosen);panes.forEach(p=>p.fit())};
views.forEach(view=>{
  const own=$('.pane',view);
  show(own,own[0]);
  $('.switch',view).forEach(b=>b.onclick=()=>show(own,own.find(p=>!p.contains(b))));
});
const reveal=pane=>{
  const view=pane.el.closest('.view');
  if(view.hidden)choose(views.indexOf(view));
  if(pane.el.hidden)show($('.pane',view),pane.el);
};
const cards=$('.paste');
const choose=i=>{cards.forEach(c=>c.hidden=true);tabs.forEach((t,k)=>t.setAttribute('aria-selected',k===i));show(views,views[i]);scrollTo({top:0})};
tabs.forEach((t,i)=>t.onclick=()=>choose(i));
choose(0);
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.target.closest('textarea,input'))return;
  const pane=panes.find(p=>p.el.offsetParent);
  if(e.key==='n')pane.next();
  if(e.key==='p')pane.previous();
});
const flash=(button,text)=>{
  const words=$('span',button)[0]||button,label=button.dataset.label??=words.textContent;
  words.textContent=text;
  button.classList.add('said');
  setTimeout(()=>{words.textContent=label;button.classList.remove('said')},1600);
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
  flash(button,copied?'コピーしました':'コピーできませんでした');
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
  try{await navigator.clipboard.writeText(button.closest('.paste').dataset.title);flash(button,'コピーしました')}catch{flash(button,'コピーできませんでした')}
});
$('.paste .close').forEach(button=>button.onclick=()=>button.closest('.paste').hidden=true);
addEventListener('keydown',e=>{if(e.key==='Escape')cards.forEach(c=>c.hidden=true)});
addEventListener('mousedown',e=>{if(!e.target.closest('.paste'))cards.forEach(c=>c.hidden=true)});
`;
