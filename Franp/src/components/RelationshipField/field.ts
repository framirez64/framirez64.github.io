/* The landing page's behaviour, originally ported from relationship_field_layer_prototype.html.

   The floating words (and their drift, gathering and blinking) are gone: the page is the
   name, a row of page boxes beneath it, and the layer each box opens. React renders the
   static markup; this script fills the layer and runs its open/close motion directly on
   the DOM, scoped to `root`, and returns a cleanup that cancels timers, animations and
   listeners (StrictMode mounts, unmounts and remounts in dev). */

type Page = { title: string; desc: string; kicker: string; tags: string[]; detail: string; sub: string }
type Flight = { el: HTMLElement; to: Element; a: Animation[] }

export function mountField(root: HTMLElement): () => void {
  const abort = new AbortController()
  const signal = abort.signal
  const byId = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!

  const pages:Record<string,Page>={
   about:{title:"About",desc:"The person behind the work: background, education, and the interests that shape how I think.",kicker:"Page / 01 · About",tags:["México","Omaha","español","English","UNO · CS"],detail:"A bilingual computer scientist with roots in Mexico and a home in the Midwest. My path brings together curiosity about people, language, and technology.",sub:"Background & perspective"},
   expertise:{title:"Expertise",desc:"The questions and technical domains I keep returning to.",kicker:"Page / 02 · Expertise",tags:["LLM evals","benchmarks","local AI","privacy-first"],detail:"AI and language-model evaluation, knowledge representation, formal reasoning, and local-first intelligent systems.",sub:"Research & domains"},
   skills:{title:"Skills",desc:"The tools and foundations I use to turn ideas into working systems.",kicker:"Page / 03 · Skills",tags:["Python","C","React","Deutsch","français"],detail:"Programming, application development, model experimentation, and the ability to move between technical and human contexts.",sub:"Languages & tools"},
   projects:{title:"Projects",desc:"Experiments, applications, and research translated into tangible work.",kicker:"Page / 04 · Projects",tags:["Eidolon","HalGPT","desktop app","GitHub","consulting"],detail:"A selected collection of AI experiments and software projects. Each project starts with a question and becomes something you can inspect, test, or use.",sub:"Selected work"}
  };
  const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const layerEl=byId("layer"),fly=byId("fly");
  let flights:Flight[]=[],opener:HTMLElement|null=null;

  function fillLayer(pageKey:string){
   const layer=pages[pageKey];
   byId("layerKicker").textContent=layer.kicker;
   byId("layerTitle").textContent=layer.title;
   byId("layerDesc").textContent=layer.desc;
   byId("detailTitle").textContent=layer.sub;
   byId("detailCopy").innerHTML="<p>"+layer.detail+"</p>";
   byId("pills").innerHTML=layer.tags.map(t=>'<span class="pill">'+t+'</span>').join("");
  }
  /* Opens straight away: the box answers on press (CSS) and the layer unmasks from that
     box, so it reads as the box expanding into the page. */
  function open(box:HTMLElement){
   cancelFlights();
   const pageKey=box.dataset.page!;
   fillLayer(pageKey);
   const b=box.getBoundingClientRect(),r=root.getBoundingClientRect();
   root.style.setProperty("--ox",(b.left+b.width/2-r.left)+"px");
   root.style.setProperty("--oy",(b.top+b.height/2-r.top)+"px");
   opener=box;
   buildWindow(box.querySelector<HTMLElement>(".page-box-label")??box);
   root.classList.add("open");
   byId("close").focus({preventScroll:true});
  }
  function close(){
   if(!root.classList.contains("open"))return;
   cancelFlights();
   root.classList.remove("open");
   opener?.focus({preventScroll:true});opener=null;
  }
  /* The clicked box's label flies into the layer's title and grows to its size; the title
     stays hidden until it lands, then the copy is removed. */
  function textRect(el:Element){const r=document.createRange();r.selectNodeContents(el);return r.getBoundingClientRect()}
  function cancelFlights(){flights.forEach(f=>{f.a.forEach(a=>a.cancel());f.el.remove();f.to.classList.remove("pending")});flights=[]}
  function buildWindow(from:HTMLElement){
   if(reduceMotion)return;
   layerEl.scrollTop=0;
   // the layer is still at scale(.78); work out where the title will sit once it reaches full size
   const L=layerEl.getBoundingClientRect(),k=L.width/layerEl.offsetWidth||1,cx=L.left+L.width/2,cy=L.top+L.height/2;
   const to=byId("layerTitle");
   const s=textRect(from),sc=getComputedStyle(from);
   const t=to.getBoundingClientRect(),tc=getComputedStyle(to),sSize=parseFloat(sc.fontSize),tSize=parseFloat(tc.fontSize);
   const tx=cx+(t.left-cx)/k,ty=cy+(t.top+t.height/2-cy)/k;
   const el=document.createElement("span"),A=document.createElement("span"),B=document.createElement("span");
   el.className="fw";
   A.textContent=(from.textContent??"").trim();
   A.style.cssText="font:"+sc.fontWeight+" "+sc.fontSize+"/1 "+sc.fontFamily+";letter-spacing:"+sc.letterSpacing+";text-transform:"+sc.textTransform+";color:"+sc.color;
   B.textContent=to.textContent;
   B.style.cssText="font:"+tc.fontWeight+" "+tc.fontSize+"/1 "+tc.fontFamily+";letter-spacing:"+tc.letterSpacing+";color:"+tc.color;
   el.append(A,B);fly.appendChild(el);
   to.classList.add("pending");
   const o:KeyframeAnimationOptions={duration:760,easing:"cubic-bezier(.65,0,.35,1)",fill:"both"};
   const mv=el.animate([{transform:"translate("+s.left+"px,"+(s.top+s.height/2)+"px)"},{transform:"translate("+tx+"px,"+ty+"px)"}],o);
   const a=A.animate([{transform:"translateY(-50%)",opacity:1},{opacity:1,offset:.25},{opacity:0,offset:.55},{transform:"translateY(-50%) scale("+(tSize/sSize)+")",opacity:0}],o);
   const bb=B.animate([{transform:"translateY(-50%) scale("+(sSize/tSize)+")",opacity:0},{opacity:0,offset:.25},{opacity:1,offset:.55},{transform:"translateY(-50%) scale(1)",opacity:1}],o);
   const f={el,to,a:[mv,a,bb]};flights.push(f);
   mv.onfinish=()=>{to.classList.remove("pending");el.remove();flights=flights.filter(x=>x!==f)};
  }

  root.querySelectorAll<HTMLButtonElement>(".page-box").forEach(b=>b.addEventListener("click",()=>open(b),{signal}));
  byId("close").addEventListener("click",close,{signal});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")close()},{signal});

  return () => {
    cancelFlights()
    abort.abort()
    root.classList.remove('open')
    fly.replaceChildren()
  }
}
