/* The relationship field, ported from relationship_field_layer_prototype.html.

   This is the prototype's script, kept as close to verbatim as TypeScript allows. It
   drives the DOM directly (inline styles per word, setTimeout chains, Web Animations
   for the flying words, a requestAnimationFrame loop for drift, gravity and blinking),
   so React only renders the static markup and hands the root element to mountField.

   Differences from the prototype, all mechanical:
   - document.getElementById / querySelector are scoped to `root`;
   - the "open" class is toggled on `root` instead of document.body;
   - listeners are registered with an AbortSignal, and the rAF id and timers are kept,
     so the returned cleanup can undo everything (StrictMode mounts, unmounts and
     remounts in dev, and must not end up with duplicate words). */

type Item = { name: string; x: number; y: number; group: string; el: HTMLButtonElement }
type Page = { title: string; desc: string; kicker: string; tags: string[]; detail: string; sub: string }
type Flight = { el: HTMLElement; to: Element; a: Animation[] }
type Pair = { from: HTMLElement; to: HTMLElement; box?: boolean }

export function mountField(root: HTMLElement): () => void {
  const abort = new AbortController()
  const signal = abort.signal
  let raf = 0
  let disposed = false
  const byId = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!

  const items = [
   {name:"México",x:24,y:21,group:"background"},{name:"Omaha",x:15,y:25,group:"background"},{name:"español",x:29,y:29,group:"languages"},{name:"English",x:13,y:36,group:"languages"},{name:"français",x:21,y:35,group:"languages"},{name:"Deutsch",x:26,y:43,group:"languages"},
   {name:"Python",x:15,y:68,group:"engineering"},{name:"C",x:24,y:64,group:"engineering"},{name:"React",x:29,y:72,group:"engineering"},{name:"UNO · CS",x:21,y:77,group:"education"},{name:"LLM evals",x:13,y:78,group:"research"},{name:"consulting",x:26,y:85,group:"work"},
   {name:"Eidolon",x:76,y:21,group:"projects"},{name:"HalGPT",x:85,y:25,group:"projects"},{name:"local AI",x:70,y:29,group:"local"},{name:"desktop app",x:78,y:35,group:"local"},{name:"privacy-first",x:86,y:36,group:"local"},{name:"benchmarks",x:73,y:43,group:"research"},
   {name:"GitHub",x:76,y:64,group:"work"},{name:"email",x:85,y:68,group:"work"},{name:"remote roles",x:70,y:72,group:"work"},{name:"collaborate",x:78,y:77,group:"work"},{name:"say hello",x:87,y:78,group:"work"},{name:"open to work",x:73,y:85,group:"work"}
  ] as Item[];
  const pageFor:Record<string,string>={
   "México":"about","Omaha":"about","español":"about","English":"about","français":"about","Deutsch":"about","UNO · CS":"about",
   "Python":"skills","C":"skills","React":"skills",
   "LLM evals":"expertise","benchmarks":"expertise","local AI":"expertise","privacy-first":"expertise",
   "desktop app":"projects","Eidolon":"projects","HalGPT":"projects",
   "GitHub":"projects","email":"about","remote roles":"about","collaborate":"about","say hello":"about","open to work":"about","consulting":"about"
  };
  const pages:Record<string,Page>={
   about:{title:"About",desc:"The person behind the work: background, education, and the interests that shape how I think.",kicker:"Page / 01 · About",tags:["México","Omaha","español","English","UNO · CS"],detail:"A bilingual computer scientist with roots in Mexico and a home in the Midwest. My path brings together curiosity about people, language, and technology.",sub:"Background & perspective"},
   expertise:{title:"Expertise",desc:"The questions and technical domains I keep returning to.",kicker:"Page / 02 · Expertise",tags:["LLM evals","benchmarks","local AI","privacy-first"],detail:"AI and language-model evaluation, knowledge representation, formal reasoning, and local-first intelligent systems.",sub:"Research & domains"},
   skills:{title:"Skills",desc:"The tools and foundations I use to turn ideas into working systems.",kicker:"Page / 03 · Skills",tags:["Python","C","React","Deutsch","français"],detail:"Programming, application development, model experimentation, and the ability to move between technical and human contexts.",sub:"Languages & tools"},
   projects:{title:"Projects",desc:"Experiments, applications, and research translated into tangible work.",kicker:"Page / 04 · Projects",tags:["Eidolon","HalGPT","desktop app","GitHub","consulting"],detail:"A selected collection of AI experiments and software projects. Each project starts with a question and becomes something you can inspect, test, or use.",sub:"Selected work"}
  };
  /* Phones get their own map. The desktop coordinates put three labels side by side in
     each quadrant, which on a 375px screen overlap and run off the right edge; this one
     uses the height instead: two columns per side, rows staggered so no two neighbours
     share a line. Columns A (x 5 / 50) take the longer words. */
  const MOBILE:Record<string,[number,number]>={
   "México":[5,15],"Omaha":[26,20.5],"español":[5,26],"English":[26,31.5],"français":[5,37],"Deutsch":[26,42.5],
   "Eidolon":[50,15],"HalGPT":[71,20.5],"local AI":[50,26],"desktop app":[71,31.5],"privacy-first":[50,37],"benchmarks":[71,42.5],
   "Python":[5,62],"C":[26,66.8],"React":[5,71.6],"UNO · CS":[26,76.4],"LLM evals":[5,81.2],"consulting":[26,86],
   "GitHub":[50,62],"email":[71,66.8],"remote roles":[50,71.6],"collaborate":[71,76.4],"open to work":[50,81.2],"say hello":[71,86]
  };
  const desk=new Map(items.map(it=>[it,[it.x,it.y] as [number,number]]));
  const narrow=matchMedia("(max-width: 700px)");
  const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dots=byId("dots");let active:string|null=null;let openTimer=0,resetTimer=0,flights:Flight[]=[];let swap:Animation[]=[];
  // Point every word's home at the map for this screen; words at rest glide to it.
  function applyLayout(){
   items.forEach(it=>{[it.x,it.y]=narrow.matches&&MOBILE[it.name]?MOBILE[it.name]:desk.get(it)!;
     if(active===null&&it.el){it.el.style.left=it.x+"%";it.el.style.top=it.y+"%"}});
  }
  applyLayout();
  narrow.addEventListener("change",applyLayout,{signal});
  items.forEach(it=>{const b=document.createElement("button");b.className="dot";b.textContent=it.name;b.style.left=it.x+"%";b.style.top=it.y+"%";b.dataset.group=it.group;b.setAttribute("aria-label","Explore "+it.name);b.addEventListener("click",()=>select(it.group,it.name),{signal});dots.appendChild(b);it.el=b;});
  const markNav=(pageKey:string|null)=>root.querySelectorAll<HTMLAnchorElement>(".main-nav a").forEach(a=>a.classList.toggle("current",a.dataset.page===pageKey));
  /* Timing. The gather used to spend ~2.2s before the layer even began to open (a 260ms
     pause, 115ms per word, then the full 1.05s move plus 420ms of stillness), so the
     page felt like it had ignored the click. The words now answer at once, stagger
     tightly, and the layer starts opening while they're still settling: the eased
     move covers most of its distance in its first half, so the cluster reads as
     gathered by then. */
  const FOCUS=reduceMotion?0:120,STAGGER=reduceMotion?0:55,SPREAD=330,OPEN_AT=reduceMotion?0:430;
  // Words step in 55ms apart, but a big page (About gathers 12) squeezes them into
  // SPREAD so it doesn't keep you waiting longer than a small one.
  const stagger=(n:number)=>n>1?Math.min(STAGGER,SPREAD/(n-1)):0;
  /* Move the words for a page: the clicked one lifts, its relatives gather round the
     centre, the rest recede. Returns how many words gather. */
  function arrange(pageKey:string,selectedNode:Item|undefined){
   const relatedItems=items.filter(it=>(pageFor[it.name]||"about")===pageKey);
   const step=stagger(relatedItems.length);
   items.forEach(it=>{it.el.style.transitionDelay="0ms";it.el.style.opacity=".28";it.el.style.color="";it.el.classList.remove("active");});
   if(selectedNode){
     selectedNode.el.classList.add("active");
     selectedNode.el.style.opacity="1";
     selectedNode.el.style.color="#17212b";
     selectedNode.el.style.transform="translate(-3px,-50%) scale(1.28)";
   }
   relatedItems.forEach((it,index)=>{
     if(it===selectedNode)return;
     const angle=index*2.399;const radius=14+(index%3)*3;
     it.el.style.transitionDelay=(FOCUS+index*step)+"ms";
     it.el.style.left=(50+Math.cos(angle)*radius)+"%";
     it.el.style.top=(54+Math.sin(angle)*radius)+"%";
     it.el.style.transform="translate(-3px,-50%) scale(1.12)";
     it.el.style.color="#667d94";it.el.style.opacity="1";
   });
   items.filter(it=>!relatedItems.includes(it)).forEach(it=>{
     it.el.style.transitionDelay=FOCUS+"ms";
     it.el.style.left=it.x+"%";it.el.style.top=it.y+"%";
     it.el.style.opacity=".09";
     it.el.style.transform="translate(-3px,-50%) scale(.86)";
   });
   return relatedItems.length;
  }
  function fillLayer(pageKey:string,selected:string){
   const layer=pages[pageKey];
   byId("layerKicker").textContent=layer.kicker;
   byId("layerTitle").textContent=layer.title;
   byId("layerDesc").textContent=layer.desc;
   byId("detailTitle").textContent=layer.sub;
   byId("detailCopy").innerHTML="<p>"+layer.detail+"</p><p class='arrived'>Arrived from: <strong>"+selected+"</strong></p>";
   byId("pills").innerHTML=layer.tags.map(t=>'<span class="pill">'+t+'</span>').join("");
  }
  function select(group:string,selected:string){
   const pageKey=pages[group]?group:(pageFor[selected]||"about");
   // Already open: the nav switches pages in place instead of collapsing the layer
   // and running the whole gather again.
   if(root.classList.contains("open")){if(pageKey!==active)swapLayer(pageKey,selected);return}
   clearTimeout(openTimer);clearTimeout(resetTimer);cancelFlights();
   active=pageKey;
   markNav(pageKey);
   const selectedNode=items.find(it=>it.name===selected);
   const n=arrange(pageKey,selectedNode);
   fillLayer(pageKey,selected);
   openTimer=window.setTimeout(()=>{buildWindow(pageKey,selectedNode);root.classList.add("open")},
     reduceMotion?0:FOCUS+Math.max(0,n-1)*stagger(n)+OPEN_AT);
  }
  /* Cross-fade the layer's content to another page. The outgoing copy lifts away, the new
     copy settles in from slightly below; a second switch mid-fade starts from wherever the
     first one is rather than waiting for it. */
  function swapLayer(pageKey:string,selected:string){
   cancelFlights();
   active=pageKey;markNav(pageKey);
   arrange(pageKey,undefined);                       // keep the field behind the layer in step
   const parts=[byId("layerKicker"),root.querySelector<HTMLElement>(".layer-body")!];
   const from=parts.map(p=>parseFloat(getComputedStyle(p).opacity));
   swap.forEach(a=>a.cancel());
   const lift=reduceMotion?"none":"translateY(-6px)",drop=reduceMotion?"none":"translateY(8px)";
   swap=parts.map((p,i)=>p.animate([{opacity:from[i]},{opacity:0,transform:lift}],{duration:130*from[i],easing:"ease-in",fill:"forwards"}));
   swap[0].onfinish=()=>{
     fillLayer(pageKey,selected);byId("layer").scrollTop=0;
     swap.forEach(a=>a.cancel());
     swap=parts.map(p=>p.animate([{opacity:0,transform:drop},{opacity:1,transform:"none"}],{duration:280,easing:"cubic-bezier(.2,.75,.15,1)"}));
   };
  }
  function closeLayer(){clearTimeout(openTimer);cancelFlights();swap.forEach(a=>a.cancel());swap=[];root.classList.remove("open","gather");
   // The words start home while the layer is still closing, so the two read as one motion.
   resetTimer=window.setTimeout(()=>{items.forEach(it=>{it.el.style.transitionDelay="0ms";it.el.style.left=it.x+"%";it.el.style.top=it.y+"%";it.el.style.opacity="";it.el.style.transform="translate(-3px,-50%)";it.el.style.color="";});root.querySelectorAll(".dot").forEach(d=>d.classList.remove("active"));markNav(null);active=null},reduceMotion?0:220)}
  /* The words build the window: as the layer opens, the gathered tags fly out of the field
     into its pills, the page's nav label grows into the title, and the clicked word lands in
     "Arrived from". Each target stays hidden until its word arrives, then the copy is removed. */
  const fly=byId("fly");
  function textRect(el:Element){const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect()}
  function cancelFlights(){flights.forEach(f=>{f.a.forEach(a=>a.cancel());f.el.remove();f.to.classList.remove("pending")});flights=[]}
  function buildWindow(pageKey:string,selectedNode:Item|undefined){
   if(reduceMotion)return;
   const layerEl=byId("layer");layerEl.scrollTop=0;
   // the layer is still at scale(.78); work out where each target will sit once it reaches full size
   const L=layerEl.getBoundingClientRect(),k=L.width/layerEl.offsetWidth||1,cx=L.left+L.width/2,cy=L.top+L.height/2;
   const settle=(x:number,y:number)=>[cx+(x-cx)/k,cy+(y-cy)/k];
   const pairs:Pair[]=[];
   const nav=root.querySelector<HTMLElement>('.main-nav a[data-page="'+pageKey+'"]');
   if(nav)pairs.push({from:nav,to:byId("layerTitle")});
   root.querySelectorAll<HTMLElement>("#pills .pill").forEach(p=>{const it=items.find(i=>i.name===p.textContent);if(it)pairs.push({from:it.el,to:p,box:true})});
   const strong=root.querySelector<HTMLElement>("#detailCopy strong");
   if(selectedNode&&strong)pairs.push({from:selectedNode.el,to:strong});
   pairs.forEach((p,i)=>{
     const s=textRect(p.from),sc=getComputedStyle(p.from),sk=sc.transform==="none"?1:new DOMMatrix(sc.transform).a;
     const t=p.to.getBoundingClientRect(),tc=getComputedStyle(p.to),sSize=parseFloat(sc.fontSize),tSize=parseFloat(tc.fontSize);
     const pad=p.box?parseFloat(tc.paddingLeft)+parseFloat(tc.borderLeftWidth):0;
     const [tx,ty]=settle(t.left+pad*k,t.top+t.height/2);
     const el=document.createElement("span"),A=document.createElement("span"),B=document.createElement("span");
     el.className="fw";
     A.textContent=(p.from.textContent??"").trim();
     A.style.cssText="font:"+sc.fontWeight+" "+sc.fontSize+"/1 "+sc.fontFamily+";letter-spacing:"+sc.letterSpacing+";text-transform:"+sc.textTransform+";color:"+sc.color;
     B.textContent=p.to.textContent;
     if(p.box){B.className="pill";B.style.left=(-pad)+"px"}
     else B.style.cssText="font:"+tc.fontWeight+" "+tc.fontSize+"/1 "+tc.fontFamily+";letter-spacing:"+tc.letterSpacing+";color:"+tc.color;
     el.append(A,B);fly.appendChild(el);
     p.to.classList.add("pending");
     if(p.from.classList.contains("dot")){p.from.style.transitionDelay="0ms";p.from.style.opacity="0"}
     const o:KeyframeAnimationOptions={duration:820,delay:i*50,easing:"cubic-bezier(.65,0,.35,1)",fill:"both"};
     const mv=el.animate([{transform:"translate("+s.left+"px,"+(s.top+s.height/2)+"px)"},{transform:"translate("+tx+"px,"+ty+"px)"}],o);
     const a=A.animate([{transform:"translateY(-50%) scale("+sk+")",opacity:1},{opacity:1,offset:.25},{opacity:0,offset:.55},{transform:"translateY(-50%) scale("+(tSize/sSize)+")",opacity:0}],o);
     const b=B.animate([{transform:"translateY(-50%) scale("+(sSize*sk/tSize)+")",opacity:0},{opacity:0,offset:.25},{opacity:1,offset:.55},{transform:"translateY(-50%) scale(1)",opacity:1}],o);
     const f={el,to:p.to,a:[mv,a,b]};flights.push(f);
     mv.onfinish=()=>{p.to.classList.remove("pending");el.remove();flights=flights.filter(x=>x!==f)};
   });
  }
  byId("close").addEventListener("click",closeLayer,{signal});
  root.querySelectorAll<HTMLAnchorElement>(".main-nav a").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();select(a.dataset.page!,(a.textContent??"").trim());},{signal}));
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeLayer()},{signal});
  /* Passive motion. Every word has mass (longer words are heavier). It rests in a gravity
     well at its place in the field, is pulled by the words around it and, faintly, by the
     name at the centre, and is pushed by a slow drift that keeps changing, so heavy words
     move less and swing back more slowly. Now and then a word blinks out of existence:
     while it's gone its pull disappears too, then it re-forms somewhere else in its well
     and falls home. Motion is drawn with the CSS translate/scale/filter properties, which
     sit on top of the left/top/transform/opacity the layout animates, so the two never
     collide. Everything settles onto the layout while a tag is selected or the layer is open. */
  (function(){
   if(reduceMotion)return;
   const G=2e5,EPS=40,K=6,DAMP=1.15,TAU=2.6,WIND=64,MAXR=48;
   const ease=(t:number,k:string)=>k==="in"?t*t*t:1-Math.pow(1-t,3);
   const gauss=()=>{let u=0;while(!u)u=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*Math.random())};
   type Body={it:Item;el:HTMLButtonElement;m:number;ox:number;oy:number;vx:number;vy:number;wx:number;wy:number;px:number;py:number;
     p:number;state:string;pFrom:number;pTo:number;t0:number;dur:number;ek:string;t1:number;cool:number;hold:boolean;f:string;sc:string;tr:string};
   const bodies:Body[]=items.map(it=>({it,el:it.el,m:Math.min(1.8,.7+.06*it.name.length),ox:0,oy:0,vx:0,vy:0,wx:0,wy:0,px:0,py:0,
     p:1,state:"in",pFrom:1,pTo:1,t0:0,dur:1,ek:"out",t1:0,cool:0,hold:false,f:"",sc:"",tr:""}));
   bodies.forEach(b=>{
     b.el.addEventListener("pointerenter",()=>b.hold=true,{signal});b.el.addEventListener("pointerleave",()=>b.hold=false,{signal});
     b.el.addEventListener("focus",()=>b.hold=true,{signal});b.el.addEventListener("blur",()=>b.hold=false,{signal});
   });
   const fade=(b:Body,now:number,to:number,dur:number,ek:string,state:string)=>{b.pFrom=b.p;b.pTo=to;b.t0=now;b.dur=dur;b.ek=ek;b.state=state};
   let last=performance.now(),nextBlink=last+1800;
   function step(now:number){
     if(disposed)return;
     const dt=Math.max(0,Math.min(.033,(now-last)/1000));last=now;   // the first frame can be stamped before setup
     const W=innerWidth,H=innerHeight,amp=W<700?.6:1,still=active!==null;
     bodies.forEach(b=>{b.px=b.it.x/100*W+b.ox;b.py=b.it.y/100*H+b.oy});
     bodies.forEach(b=>{
       if(still){                                   // a tag is selected: settle exactly onto the layout
         const k=Math.exp(-dt*6);b.ox*=k;b.oy*=k;b.vx=b.vy=0;
         if(b.state==="out"||b.state==="gone")fade(b,now,1,300,"out","return");
       }else{
         const s=WIND*amp*Math.sqrt(dt);
         b.wx+=-b.wx/TAU*dt+s*gauss();b.wy+=-b.wy/TAU*dt+s*gauss();
         let fx=b.wx-K*b.m*b.ox,fy=b.wy-K*b.m*b.oy;  // drift + the well
         const r=Math.hypot(b.ox,b.oy);if(r>MAXR){const e=(r-MAXR)*K*4*b.m/r;fx-=e*b.ox;fy-=e*b.oy}
         bodies.forEach(o=>{if(o===b||o.p<=0)return;   // neighbours pull in proportion to their mass and presence
           const dx=o.px-b.px,dy=o.py-b.py,d2=dx*dx+dy*dy+EPS*EPS,f=G*amp*b.m*o.m*o.p/(d2*Math.sqrt(d2));fx+=f*dx;fy+=f*dy});
         {const dx=W/2-b.px,dy=H*.54-b.py,d2=dx*dx+dy*dy+4*EPS*EPS,f=G*amp*b.m*10/(d2*Math.sqrt(d2));fx+=f*dx;fy+=f*dy}
         const hd=b.hold?7:0;                       // a hovered word is caught, so it's easy to click
         b.vx+=(fx/b.m-(DAMP+hd)*b.vx)*dt;b.vy+=(fy/b.m-(DAMP+hd)*b.vy)*dt;
         b.ox+=b.vx*dt;b.oy+=b.vy*dt;
       }
       // presence: blinking out, gone, re-forming
       if(b.state==="gone"){
         if(now>b.t1){const a=Math.random()*Math.PI*2,rr=(26+Math.random()*18)*amp;
           b.ox=Math.cos(a)*rr;b.oy=Math.sin(a)*rr;b.vx=b.vy=0;fade(b,now,1,700,"out","return")}
       }else if(b.state!=="in"){
         const u=Math.min(1,(now-b.t0)/b.dur);b.p=b.pFrom+(b.pTo-b.pFrom)*ease(u,b.ek);
         if(u>=1){if(b.state==="out"){b.state="gone";b.p=0;b.t1=now+600+Math.random()*1300}else{b.state="in";b.p=1;b.cool=now+7000}}
       }
       const tr=b.ox.toFixed(1)+"px "+b.oy.toFixed(1)+"px";
       const f=b.p<1?"blur("+((1-b.p)*5).toFixed(2)+"px) opacity("+b.p.toFixed(3)+")":"";
       const sc=b.p<1?(b.state==="return"?(1+.25*(1-b.p)):(.5+.5*b.p)).toFixed(3):"";
       if(tr!==b.tr){b.el.style.translate=tr;b.tr=tr}
       if(f!==b.f){b.el.style.filter=f;b.f=f}
       if(sc!==b.sc){b.el.style.scale=sc;b.sc=sc}
     });
     if(!still&&now>nextBlink){                     // pick a word to blink out; never more than two gone at once
       const gone=bodies.filter(b=>b.state!=="in").length;
       const pool=bodies.filter(b=>b.state==="in"&&!b.hold&&now>b.cool);
       if(gone<2&&pool.length){fade(pool[Math.random()*pool.length|0],now,0,280,"in","out")}
       nextBlink=now+700+Math.random()*1700;
     }
     raf=requestAnimationFrame(step);
   }
   raf=requestAnimationFrame(step);
  })();

  return () => {
    disposed = true
    cancelAnimationFrame(raf)
    clearTimeout(openTimer)
    clearTimeout(resetTimer)
    cancelFlights()
    swap.forEach(a => a.cancel())
    abort.abort()
    root.classList.remove('open', 'gather')
    root.querySelectorAll('.main-nav a').forEach(a => a.classList.remove('current'))
    dots.replaceChildren()
    fly.replaceChildren()
  }
}
