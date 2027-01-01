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
#change-id{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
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
.cols{position:sticky;top:0;z-index:4;display:flex;padding-right:44px;background:var(--paper);border-bottom:1px solid var(--line);font-size:13px;font-weight:700}
.cols>span{flex:1;padding:10px 24px 10px 38px}.cols>span+span{border-left:1px solid var(--line)}.cols .from{color:var(--before-ink)}.cols .to{color:var(--after-ink)}.cols .buttons{position:absolute;right:12px;top:6px;display:flex;gap:6px;font-weight:400}
iframe{display:block;width:100%;border:0;height:80vh;background:var(--paper)}
.main{background:var(--tag);color:var(--tag-ink);font-weight:700}.main:hover{background:var(--tag);filter:brightness(1.1)}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}
.paste{padding:10px 14px;background:var(--chip);border-radius:8px;font-size:13px}.paste ol{margin:4px 0 0;padding-left:20px}.paste a{color:var(--tag)}.paste .chip{min-height:24px;background:var(--chip-on)}
.sheet{position:relative;padding-right:44px}.marks{position:absolute;top:0;right:0;width:44px;height:100%;border-left:1px solid var(--line);background:var(--paper)}
.marks button{position:absolute;left:7px;width:30px;height:28px;padding:0;border:1px solid transparent;border-radius:8px;background:none;color:var(--dim);font-size:13px;line-height:1}
.marks button:hover,.marks button:focus-visible{border-color:var(--focus);color:var(--focus)}.marks .some{background:var(--focus);color:var(--paper);font-weight:700}.marks .some:hover{color:var(--paper)}
#comments{position:fixed;z-index:10;inset:0 0 0 auto;width:min(360px,100vw);display:flex;flex-direction:column;background:var(--side);color:var(--side-ink);border-left:1px solid var(--side-line);color-scheme:dark;font-size:13px}
#comments .heading{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 10px 18px;border-bottom:1px solid var(--side-line);font-size:14px}.close{width:34px;height:34px;border:0;border-radius:8px;background:none;font-size:18px}.close:hover{background:var(--badge)}
#comments .body{flex:1;overflow:auto;padding:14px 18px}#comments ol{list-style:none;margin:0;padding:0}#comments li{padding:10px 0;border-bottom:1px solid var(--side-line);overflow-wrap:anywhere}#comments li p{margin:4px 0;white-space:pre-wrap}.sent{color:var(--side-dim)}
.place{display:block;width:100%;padding:0;border:0;background:none;text-align:left;color:var(--side-dim);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}button.place:hover{text-decoration:underline}
#comments li .chip{min-height:26px;margin-right:6px}.target{padding:8px 0;color:var(--side-dim);font-size:12px;overflow-wrap:anywhere}.target q{display:block;color:var(--side-ink);max-height:5em;overflow:auto}
.write{padding-top:8px}.write.drop textarea{outline:2px dashed var(--tag)}textarea{display:block;width:100%;resize:vertical;padding:10px;border:1px solid var(--side-line);border-radius:8px;background:var(--head);color:var(--side-ink);font:inherit}
.shots{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.shots button{padding:0;border:1px solid var(--side-line);border-radius:6px;background:none;position:relative}.shots button::after{content:"×";position:absolute;right:2px;top:2px;width:18px;line-height:18px;border-radius:9px;background:var(--head);color:#fff;font-size:12px}
.shots img{display:block;height:56px;max-width:110px;object-fit:cover;border-radius:5px}li .shots img{border:1px solid var(--side-line)}
.tools{display:flex;flex-wrap:wrap;gap:6px}.tools label{display:inline-flex;align-items:center;cursor:pointer}.tools label:focus-within{outline:2px solid var(--tag)}.tools input{position:absolute;width:1px;height:1px;opacity:0}
.foot{padding:12px 18px 16px;border-top:1px solid var(--side-line)}.foot p{margin:0 0 8px}.foot p:empty{display:none}.foot .send,.newer{display:block;width:100%;padding:9px;border:0;border-radius:8px;background:var(--tag);color:var(--tag-ink);font-weight:700;text-align:center;text-decoration:none}.foot .newer{margin-bottom:8px}.send:disabled{background:var(--badge);color:var(--side-dim);cursor:default}
.offline .marks{display:none}.offline .sheet,.offline .cols{padding-right:0}
@media(min-width:1100px){.commenting .view,.commenting .langs{margin-right:360px}}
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

const make=(tag,className,text)=>{const e=document.createElement(tag);e.className=className;e.textContent=text;return e};
const panes=[];
const comments=(()=>{
  const box=document.getElementById('comments'),one=s=>$(s,box)[0];
  const text=one('textarea'),shots=one('.write .shots'),status=one('[role=status]'),send=one('.send'),newer=one('.newer'),picker=one('input');
  const list=[],sent=[];
  let target=null,images=[],busy=false,timer=0;
  const refresh=()=>{
    const written=text.value.trim()||images.length,total=list.length+(written?1:0);
    send.disabled=busy||!total;
    send.textContent=busy?'送っています…':'Claude に送る'+(total>1?'（'+total+' 件）':'');
    one('.add').disabled=!written;
    document.getElementById('comment-all').textContent='コメント'+(list.length+sent.length?' '+(list.length+sent.length):'');
    panes.forEach(p=>p.fit());
  };
  const thumbnails=(into,pictures,remove)=>into.replaceChildren(...pictures.map((url,i)=>{
    const img=make('img','','');img.src=url;img.alt='添付した画像 '+(i+1);
    if(!remove)return img;
    const b=make('button','','');b.title=b.ariaLabel='画像 '+(i+1)+' を外す';b.append(img);b.onclick=()=>remove(i);
    return b;
  }));
  const drawImages=()=>{thumbnails(shots,images,i=>{images.splice(i,1);drawImages()});refresh()};
  const placeOf=t=>t?(t.section+(t.selected||t.paragraph?'：'+(t.selected||t.paragraph):'')):'記事全体';
  const drawTarget=()=>{
    const q=target&&(target.selected||target.paragraph);
    one('.target').replaceChildren(target?'「'+target.section+'」の段落へ':'記事全体へ（段落の横の 💬 を押すと、その場所へ）',...(q?[make('q','',q)]:[]));
  };
  const item=(c,done)=>{
    const li=document.createElement('li'),place=make('button','place',placeOf(c.target)),pictures=make('div','shots','');
    place.onclick=()=>{if(c.target&&c.target.pane.el.offsetParent)c.target.pane.jump(c.target.row)};
    thumbnails(pictures,c.images);
    li.append(place,make('p','',c.text),...(c.images.length?[pictures]:[]));
    if(!done){
      const edit=make('button','chip','書き直す'),drop=make('button','chip','消す');
      edit.onclick=()=>{keep();list.splice(list.indexOf(c),1);({target,images}=c);text.value=c.text;drawAll();text.focus()};
      drop.onclick=()=>{list.splice(list.indexOf(c),1);drawAll()};
      li.append(edit,drop);
    }
    return li;
  };
  const drawAll=()=>{one('.sent').replaceChildren(...sent.map(c=>item(c,true)));one('.list').replaceChildren(...list.map(c=>item(c)));drawTarget();drawImages()};
  // Moves what is being written to the list, so that nothing is lost when another paragraph is chosen.
  const keep=()=>{
    const value=text.value.trim();
    if(value||images.length)list.push({target,text:value,images,locale:target?target.pane.el.closest('.view').dataset.locale:views.find(v=>!v.hidden).dataset.locale});
    target=null;images=[];text.value='';
  };
  const open=()=>{box.hidden=false;document.body.classList.add('commenting');drawAll();text.focus()};
  const addFiles=files=>[...files].filter(f=>f.type.startsWith('image/')).forEach(f=>{
    if(!picker.accept.split(',').includes(f.type)){status.textContent='使える画像は PNG・JPEG・GIF・WebP です';return}
    const reader=new FileReader();
    reader.onload=()=>{images.push(reader.result);drawImages()};
    reader.readAsDataURL(f);
  });
  const show=state=>{
    if(state.newer){
      status.textContent='直したプレビューができました。';
      newer.href='/'+state.newer;newer.hidden=false;
      return;
    }
    status.textContent=state.unread?'送りました。Claude がまだ読んでいないので、チャットで「コメントを見て」と伝えてください。':'Claude に届きました。直したプレビューができると、ここに出ます。';
    clearTimeout(timer);
    timer=setTimeout(async()=>{
      try{show(await(await fetch(location.pathname+'/state')).json())}
      catch{status.textContent='Claude Code とつながっていません。チャットを確かめてください。'}
    },2000);
  };
  send.onclick=async()=>{
    keep();drawAll();
    busy=true;refresh();
    const batch=[...list];
    try{
      const body=JSON.stringify({comments:batch.map(c=>({locale:c.locale,section:c.target?c.target.section:'',paragraph:c.target?c.target.paragraph:'',selected:c.target?c.target.selected:'',text:c.text,images:c.images}))});
      const response=await fetch(location.pathname+'/comments',{method:'POST',headers:{'Content-Type':'application/json'},body});
      if(!response.ok)throw Error(await response.text());
      sent.push(...list.splice(0,batch.length));
      show(await response.json());
    }catch(error){
      status.textContent='送れませんでした。'+(error instanceof TypeError?'Claude Code が動いているか確かめてください。':error.message);
    }
    busy=false;drawAll();
  };
  one('.add').onclick=()=>{keep();drawAll();text.focus()};
  one('.close').onclick=()=>{box.hidden=true;document.body.classList.remove('commenting')};
  document.getElementById('comment-all').onclick=()=>box.hidden?open():one('.close').onclick();
  // Without the server there is nobody to send to.
  document.getElementById('comment-all').hidden=location.protocol==='file:';
  if(location.protocol==='file:')document.body.classList.add('offline');
  text.oninput=refresh;
  text.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!send.disabled)send.click()};
  text.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();addFiles(e.clipboardData.files)}};
  picker.onchange=()=>{addFiles(picker.files);picker.value=''};
  const area=one('.write');
  box.ondragover=e=>{e.preventDefault();area.classList.add('drop')};
  box.ondragleave=()=>area.classList.remove('drop');
  box.ondrop=e=>{e.preventDefault();area.classList.remove('drop');addFiles(e.dataTransfer.files)};
  addEventListener('beforeunload',e=>{if(list.length||text.value.trim()||images.length)e.preventDefault()});
  return {
    count:(pane,row)=>[...list,...sent].filter(c=>c.target&&c.target.pane===pane&&c.target.row===row).length,
    start(pane,row){
      keep();
      const number=id=>Number(id.slice(4)),halves=$('.half:not(.void)',row),half=halves[halves.length-1].cloneNode(true);
      $('.note',half).forEach(n=>n.remove());
      const picture=$('img',half)[0],selection=pane.frame.contentDocument.getSelection();
      const selected=selection&&selection.rangeCount&&row.contains(selection.anchorNode)?selection.toString().trim():'';
      const section=$('.sec',pane.el).filter(b=>number(b.dataset.row)<=number(row.id)).pop();
      const paragraph=[half.textContent.trim(),picture?'［画像 '+picture.dataset.src+' '+picture.alt+'］':''].filter(Boolean).join(' ');
      target={pane,row:row.id,section:$('span',section)[0].textContent,paragraph:(row.classList.contains('del')?'［削除する段落］':'')+paragraph,selected};
      $('.hit',pane.frame.contentDocument).forEach(x=>x.classList.remove('hit'));
      row.classList.add('hit');
      open();
    },
  };
})();

const setup=el=>{
  const frame=$('iframe',el)[0],marks=$('.marks',el)[0],changes=$('.change',el),position=$('.position',el)[0];
  let current=0;
  const fit=()=>{
    const d=frame.contentDocument;
    if(!d||!d.body||!el.offsetParent)return;
    frame.style.height=Math.ceil(d.body.getBoundingClientRect().height)+'px';
    // Not inside the frame: some browsers run no listeners in a frame without scripts.
    const rows=$('.row',d);
    if(marks.childElementCount!==rows.length)marks.replaceChildren(...rows.map(row=>{
      const mark=document.createElement('button');
      mark.onclick=()=>comments.start(pane,row);
      return mark;
    }));
    rows.forEach((row,i)=>{
      const mark=marks.children[i],count=comments.count(pane,row.id);
      mark.hidden=!!row.closest('details:not([open])');
      mark.style.top=row.getBoundingClientRect().top+6+'px';
      mark.textContent=count||'💬';
      mark.className=count?'some':'';
      mark.title=mark.ariaLabel=count?'コメント '+count+' 件':'この段落にコメント';
    });
  };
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
  const pane={el,frame,fit,previous,next,jump};
  return pane;
};
const views=$('.view');
panes.push(...$('.pane').map(setup));
const tabs=$('[data-view]');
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
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.target.closest('textarea,input'))return;
  const pane=panes.find(p=>p.el.offsetParent);
  if(e.key==='n')pane.next();
  if(e.key==='p')pane.previous();
});
const flash=(button,text)=>{
  const label=button.dataset.label??=button.textContent;
  button.textContent=text;
  setTimeout(()=>button.textContent=label,1600);
};
$('.copy').forEach(button=>button.onclick=()=>{
  const {html,base}=button.dataset,doc=new DOMParser().parseFromString(html,'text/html');
  for(const name of ['src','href'])$('['+name+']',doc).forEach(e=>{
    const url=e.getAttribute(name);
    if(!url.startsWith('#')&&URL.canParse(url,base))e.setAttribute(name,new URL(url,base).href);
  });
  let copied=false;
  // Both at once: a source code field takes the text, and a visual editor the formatted version.
  const put=e=>{
    e.preventDefault();
    e.clipboardData.setData('text/plain',html);
    e.clipboardData.setData('text/html',doc.body.innerHTML);
    copied=true;
  };
  document.addEventListener('copy',put);
  document.execCommand('copy');
  document.removeEventListener('copy',put);
  flash(button,copied?'コピーしました':'コピーできませんでした');
  if(copied)$('.paste',button.closest('.view'))[0].hidden=false;
  panes.forEach(p=>p.fit());
});
$('.title-copy').forEach(button=>button.onclick=async()=>{
  try{await navigator.clipboard.writeText($('h1',button.closest('.view'))[0].textContent);flash(button,'コピーしました')}catch{flash(button,'コピーできませんでした')}
});
const copy=document.getElementById('change-id'),id=copy.textContent;
copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(id);copy.textContent='コピーしました'}catch{copy.textContent='コピーできませんでした'}
  setTimeout(()=>copy.textContent=id,1200);
};
`;
