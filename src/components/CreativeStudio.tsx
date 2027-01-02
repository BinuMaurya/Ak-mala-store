import {RangMala} from './RangMala';
import {PhotoStudio,useMalaColours} from './PhotoStudio';
import {RibbonBloom} from './RibbonBloom';
import React,{useRef,useState} from 'react';
import {useApp} from '../context/AppContext';
import {Gift,Download,ArrowRight} from 'lucide-react';
import {MalaZoom} from './MalaZoom';
const idol='https://res.cloudinary.com/thau92tz/image/upload/v1798804557/ak-mala/ribbon-studio/atelier-gopal.webp';
const palette=['#c51a34','#f675a2','#ef9018','#173fbb','#12745d','#833bad','#fff2cf'];
const names=['Ruby','Rose','Saffron','Royal blue','Emerald','Violet','Ivory'];
const occasions=[
 {name:'Birthday',colors:[1,6,3],message:'Happy Birthday',note:'Blush roses with ivory accents'},
 {name:'Anniversary',colors:[0,6,0],message:'Happy Anniversary',note:'Ruby roses in a wine wrap'},
 {name:'Wedding',colors:[2,0,1],message:'A lifetime of joy',note:'Saffron and scarlet with gold'},
];
const festivals=[
 {name:'Janmashtami',a:3,b:2,note:'जय श्री कृष्ण',drop:129},
 {name:'Diwali',a:0,b:2,note:'शुभ दीपावली',drop:155},
 {name:'Holi',a:1,b:5,note:'रंगों की शुभकामनाएँ',drop:108},
 {name:'Ganesh Chaturthi',a:2,b:6,note:'गणपति बप्पा मोरया',drop:140}
];
const wraps=['#65112d','#bc803f','#20202e','#af647e'];
function Rose({x,y,r,color}:{x:number;y:number;r:number;color:number}){
 return <g transform={'translate('+x+' '+y+') scale('+r/50+')'} fill={palette[color]}>
   <circle r="47" fill="#39171a" opacity=".5" cy="5"/>
   {Array.from({length:17},(_,i)=>{
    const d=1-i*.051;
    return <g key={i} transform={'rotate('+(i*137.5)+') scale('+d+')'}>
     <path d="M-39 -10 Q-47 -42 -8 -49 Q27 -55 43 -21 Q23 12 -24 18Z"/>
     <path d="M-39 -10 Q-47 -42 -8 -49 Q27 -55 43 -21 Q23 12 -24 18Z" fill="url(#fold)"/>
    </g>
   })}
   <circle r="4" fill="url(#pearl)"/>
 </g>
}
function Paint(){
 return <defs>
  <linearGradient id="fold" x2=".25" y2="1"><stop stopColor="#fff" stopOpacity=".57"/><stop offset=".2" stopColor="#fff" stopOpacity=".06"/><stop offset=".58" stopColor="#280112" stopOpacity=".46"/><stop offset="1" stopColor="#250215" stopOpacity=".83"/></linearGradient>
  <radialGradient id="pearl" cx=".32" cy=".28" r=".77"><stop stopColor="white"/><stop offset=".54" stopColor="#ffe9c3"/><stop offset="1" stopColor="#a46d33"/></radialGradient>
  <radialGradient id="paper"><stop stopColor="#fffdf4"/><stop offset="1" stopColor="#efd7bb"/></radialGradient>
 </defs>
}
function Bouquet({a,b,count,wrap}:{a:number;b:number;count:number;wrap:number}){
 const ring=count===7?6:count===12?9:12;
 const inside=count-ring;
 return <>
  <rect width="600" height="600" fill="url(#paper)"/>
  {[0,-24,24].map((n,i)=><g key={n} transform={'rotate('+n+' 300 430)'}>
   <path d="M300 13 L440 190 L327 521 L273 521 L160 190Z" fill={wraps[wrap]} stroke="#efd193" strokeWidth="3"/>
   <path d="M300 13 L440 190 L327 521 L273 521 L160 190Z" fill="url(#fold)" opacity={i?.6:.32}/>
  </g>)}
  {Array.from({length:count},(_,i)=>{
   const outer=i<ring,t=2*Math.PI*(outer?i/ring:(i-ring)/inside)+.25;
   const radius=outer?(count===7?115:135):inside===1?0:count===12?48:63;
   return <Rose key={i} x={300+Math.sin(t)*radius} y={217+Math.cos(t)*radius*.87} r={count===7?66:count===12?52:41} color={i%3===0?b:a}/>
  })}
  {[-1,1].map(n=><g key={n} transform={'translate(300 0) scale('+n+' 1)'}>
   <path d="M-28 457L-144 292Q-68 340 114 306L29 466Z" fill={wraps[wrap]} stroke="#f9d492" strokeWidth="3"/>
   <path d="M-28 457L-144 292Q-68 340 114 306L29 466Z" fill="url(#fold)"/>
   <path d="M0 451Q34 491 109 516L80 523L85 548Q29 530 0 451M0 451C97 340 126 500 0 451" fill={palette[b]} stroke="#dba762" strokeWidth="2"/>
  </g>)}
  <circle cx="300" cy="451" r="15" fill="url(#pearl)"/>
 </>;
}
function Shringar({a,b,drop}:{a:number;b:number;drop:number}){
 return <>
  <image href={idol} width="600" height="600"/>
  {[-1,1].map(side=><g key={side}>
    {Array.from({length:15},(_,i)=>{
      const t=i/14,x=300+side*52*Math.cos(t*1.57),y=270+drop*Math.sin(t*1.57);
      return i%4<2?<Rose key={i} x={x} y={y} r={12} color={i%8<4?a:b}/>:<g key={i}>
       {[-6,0,6].map(dx=><circle key={dx} cx={x+dx} cy={y} r="4.9" fill="url(#pearl)" stroke="#d79c49" strokeWidth=".7"/>)}
      </g>
    })}
  </g>)}
  <circle cx="300" cy={drop+283} r="10" fill="url(#pearl)"/>
  <Rose x={300} y={drop+300} r={13} color={a}/>
 </>;
}
function Swatches({title,value,choose}:{title:string;value:number;choose:(n:number)=>void}){
 return <div className="ac-colors"><p>{title} · <b>{names[value]}</b></p><div>{palette.map((color,i)=>
   <button key={i} title={names[i]} aria-label={title+' '+names[i]} aria-pressed={value===i} onClick={()=>choose(i)} style={{backgroundColor:color}}/>
 )}</div></div>
}
type Design={mala:boolean;a:number;b:number;wrap:number;drop:number;count:number;note:string};
const storageKey='ak-mala-designs-v1';
function readDesigns():Design[]{
 try{
  const data=JSON.parse(localStorage.getItem(storageKey)||'[]');
  return Array.isArray(data)?data.filter(d=>d&&typeof d.mala==='boolean'&&[d.a,d.b].every(n=>Number.isInteger(n)&&palette[n])&&Number.isInteger(d.wrap)&&wraps[d.wrap]&&[7,12,18].includes(d.count)&&Number.isInteger(d.drop)&&d.drop>=91&&d.drop<=177&&typeof d.note==='string'&&d.note.length<=54).slice(0,8):[];
 }catch{return []}
}
export function CreativeStudio(){
 const [drawing,sketch]=useState(false),[review,selectReview]=useState(0);
 const {reviews,allProducts,setSelectedProductForDetail}=useApp();
 const [mala,mode]=useState(true),[a,primary]=useState(0),[b,secondary]=useState(2),[wrap,wrapping]=useState(2);
 const [drop,length]=useState(129),[count,flowers]=useState(12),[occasion,preset]=useState(-1);
 const [gift,box]=useState(false),[note,message]=useState('With love'),[status,notify]=useState('');
 const selection=useMalaColours();
 React.useEffect(()=>{
   const open=()=>{if(window.location.hash==='#rang-mala'){showRang(true);sketch(false);document.getElementById('create-ribbon')?.scrollIntoView({block:'start'})}};
   open();window.addEventListener('hashchange',open);return()=>window.removeEventListener('hashchange',open);
 },[]);
 const [rang,showRang]=useState(()=>typeof window!=='undefined'&&location.hash==='#rang-mala');
 const [card,setCard]=useState('');
 const viewer=useRef<HTMLDialogElement>(null);
 const art=useRef<SVGSVGElement>(null);
 const [saved,updateSaved]=useState<Design[]>(readDesigns);
 const [shelfNote,shelfStatus]=useState('');
 const [rose,shade]=useState(0);
 function persist(list:Design[],label:string){
  try{localStorage.setItem(storageKey,JSON.stringify(list));updateSaved(list);shelfStatus(label)}
  catch{shelfStatus('Storage unavailable. Use Save PNG instead.')}
 }
 function remember(){
  const d={mala,a,b,wrap,drop,count,note};
  if(saved.some(x=>JSON.stringify(d)===JSON.stringify(x)))return shelfStatus('Already saved on this device.');
  if(saved.length>=8)return shelfStatus('Remove a saved design to make room.');
  persist([d,...saved],'Saved on this device.');
 }
 function edit(d:Design){
  showRang(false);sketch(true);  mode(d.mala);primary(d.a);secondary(d.b);wrapping(d.wrap);length(d.drop);flowers(d.count);message(d.note);preset(-1);box(false);notify('');shelfStatus('');
  document.getElementById('create-ribbon')?.scrollIntoView({block:'start'});
 }
 const gallery=reviews.filter(r=>r.status==='approved'&&r.verifiedDevotee).flatMap(r=>Array.from(new Set([r.photoUrl,...(r.photoUrls||[])])).filter((url):url is string=>!!url&&/^https:\/\//i.test(url)).map(url=>({url,r})));
 function choose(i:number){
  const item=occasions[i];preset(i);mode(false);primary(item.colors[0]);secondary(item.colors[1]);wrapping(item.colors[2]);message(item.message);box(false);
 }
 async function save(){
  if(!art.current)return;
  notify('Preparing your image…');
  try{
   const copy=art.current.cloneNode(true) as SVGSVGElement;
   copy.setAttribute('width','1200');copy.setAttribute('height','1200');
   const image=copy.querySelector('image');
   if(image){
    const result=await fetch(idol);
    if(!result.ok)throw Error();
    const reader=new FileReader();
    const blob=await result.blob();
    const data=await new Promise<string>((resolve,reject)=>{reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(blob)});
    image.setAttribute('href',data);
   }
   const pic=new Image();
   pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
   await pic.decode();
   const c=document.createElement('canvas');c.width=1200;c.height=1350;
   const ctx=c.getContext('2d')!;
   ctx.fillStyle='#380f20';ctx.fillRect(0,0,1200,1350);ctx.drawImage(pic,0,0,1200,1200);
   ctx.textAlign='center';ctx.font='italic 52px Georgia';ctx.fillStyle='#fff4d9';ctx.fillText(note,600,1268,1090);
   ctx.font='26px sans-serif';ctx.fillText('AK MALA   ·   '+(mala?'Shringar':count+' roses')+'   ·   '+names[a]+' + '+names[b]+'   ·   Concept preview',600,1320);
   setCard(c.toDataURL('image/png'));
   notify('');
   viewer.current?.showModal();
  }catch{notify('Could not save. Please retry when the photo loads.')}
 }
 const steps=[
 ['Fold the ribbon','Small folds bring the satin edges together into little rosettes.'],
 ['Add the pearls','Clusters of pearl beads alternate with the ribbon folds.'],
 ['Finish the mala','A single pearl and a matching ribbon flower complete the drop.']
 ];
 return <>
 <RibbonBloom color={rose} setColor={shade} options={palette} names={names} onDesign={()=>edit({mala:false,a:rose,b:rose===6?0:6,wrap,count,drop,note})}/>
 <div className="ac" id="create-ribbon">
  <dialog aria-label="Your design card" ref={viewer} onClose={()=>setCard('')} style={{margin:'auto',width:'min(92vw,60svh,520px)',borderRadius:16,padding:12,background:'#fff7ea',color:'#53142b'}}>
   {card&&<img style={{width:'100%',height:'auto'}} src={card} alt="Personalised AK MALA design card"/>}
   <div style={{display:'flex',alignItems:'center',justifyContent:'space-around',fontWeight:650,paddingTop:6}}>
    <a download="AK-MALA-design.png" href={card} style={{textDecoration:'underline'}}>Download PNG</a>
    <button onClick={()=>viewer.current?.close()}>Close card</button>
   </div>
   <p style={{fontSize:12,textAlign:'center',margin:0}}>On mobile, you can also press and hold the image to save it.</p>
  </dialog>
  <div className="ac-title"><small>AK MALA &nbsp; ✦ &nbsp; DESIGN STUDIO</small><h2>Make it yours</h2>
   <div className="ac-tabs" style={{display:'flex',flexWrap:'wrap',justifyContent:'center'}}><button aria-pressed={rang} onClick={()=>{showRang(true);sketch(false)}}>Rang Mala</button><button aria-pressed={!rang&&!drawing&&mala} onClick={()=>{mode(true);sketch(false);showRang(false)}}>Mala</button>
    <button aria-pressed={!rang&&!drawing&&!mala} onClick={()=>{mode(false);sketch(false);showRang(false)}}>Bouquet</button>
    <button aria-pressed={drawing} onClick={()=>{showRang(false);sketch(true)}}>Sketch tools</button></div>
    {drawing&&   <div className="ac-tabs"><button aria-pressed={mala} onClick={()=>{mode(true);preset(-1);box(false)}}>Laddu Gopal Shringar</button>
   <button aria-pressed={!mala} onClick={()=>{mode(false);box(false)}}>Bouquet builder</button></div>}
  </div>
  <div hidden={!rang}><RangMala/></div>
  {!rang&&!drawing&&<PhotoStudio selection={selection} key={String(mala)} bouquet={!mala}/>}
  <div hidden={!drawing}>
  <div className="ac-grid">
   <div className="ac-preview">
    <div className="ac-art">
     <svg ref={art} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" role="img" aria-label={mala?'Illustrated Laddu Gopal wearing your mala':count+' ribbon roses in a bouquet'}>
      <Paint/>{mala?<Shringar a={a} b={b} drop={drop}/>:<Bouquet a={a} b={b} count={count} wrap={wrap}/>}
     </svg>
     <button className="ac-lid" hidden={!gift} onClick={()=>box(false)} aria-label="Open gift box"><b>AK MALA</b><em>{note}</em><span>Tap to open</span></button>
    </div>
    <p>Illustrative preview · Colours and fit may vary</p>
   </div>
   <div className="ac-controls" onChange={()=>notify('')}>
    <h3>{mala?'Dress your Laddu Gopal':'Arrange ribbon roses'}</h3>
    {mala&&<><p>Festival colours · Choose a look, then personalise it</p><div className="ac-picks">{festivals.map(f=><button key={f.name} aria-pressed={a===f.a&&b===f.b&&drop===f.drop} onClick={()=>{primary(f.a);secondary(f.b);length(f.drop);box(false);notify('');if(note==='With love'||festivals.some(x=>x.note===note)||occasions.some(x=>x.message===note))message(f.note)}}>{f.name}</button>)}</div></>}
    {!mala&&<div className="ac-picks">{occasions.map((item,i)=><button key={i} aria-pressed={occasion===i} onClick={()=>choose(i)}>{item.name}</button>)}</div>}
    {!mala&&occasion>=0&&<p>{occasions[occasion].note}</p>}
    <Swatches title="Ribbon" value={a} choose={n=>{primary(n);preset(-1);box(false)}}/>
    <Swatches title="Accent" value={b} choose={n=>{secondary(n);preset(-1);box(false)}}/>
    {mala?<label>Mala drop · {drop<116?'Short':drop<154?'Medium':'Long'}
     <input type="range" min="91" max="177" value={drop} onChange={e=>{length(+e.target.value);box(false)}}/></label>:
     <><div className="ac-picks">{[7,12,18].map(n=><button key={n} aria-pressed={count===n} onClick={()=>{flowers(n);box(false)}}>{n} roses</button>)}</div>
     <div className="ac-picks">{['Wine','Gold','Black','Blush'].map((s,i)=><button key={s} aria-pressed={wrap===i} onClick={()=>{wrapping(i);preset(-1);box(false)}}>{s} wrap</button>)}</div></>}
    <label>Gift message<input maxLength={54} type="text" value={note} onChange={e=>message(e.target.value)}/></label>
    <div className="ac-actions"><button onClick={()=>{box(!gift);art.current?.parentElement?.scrollIntoView({block:'center'})}}><Gift size={17}/>{gift?'Open gift':'Wrap gift'}</button>
     <button onClick={save}><Download size={17}/>Save PNG</button></div>
    <p role="status">{status}</p>
    <button className="save-device" onClick={remember}>♡ Save design on this device</button>
    <p role="status">{shelfNote}</p>
    <p>Design only. No order is placed.</p>
   </div>
  </div>
  </div>
  {saved.length>0&&<div className="ac-shelf"><small>MY DESIGNS · {saved.length} / 8</small>
    <div>{saved.map((d,i)=><div key={i} className="ac-saved">
      <button onClick={()=>edit(d)} aria-label={'Edit saved design '+(i+1)}>
       <span style={{background:'linear-gradient(120deg,'+palette[d.a]+' 50%,'+palette[d.b]+' 50%)'}}/>
       <strong>{d.mala?'Shringar':d.count+' roses'}</strong><em>{d.note||'Untitled'}</em>
      </button>
      <button aria-label={'Remove saved design '+(i+1)} onClick={()=>persist(saved.filter((_,n)=>i!==n),'Removed from this device.')}>Remove</button>
    </div>)}</div>
  </div>}
  <section id="story" aria-label="Ganpati Shringar" style={{scrollMarginTop:110}}>
   <PhotoStudio idol bouquet={false} selection={selection}/>
   <details style={{maxWidth:790,margin:'18px auto',padding:'12px 18px',color:'#531328'}}>
    <summary style={{cursor:'pointer',textAlign:'center'}}>How we make a mala</summary>
    {steps.map(([title,detail])=><p key={title} style={{marginTop:10}}><b>{title}</b> · {detail}</p>)}
   </details>
  </section>
  <div className="ac-community" id="reviews-photos" style={{scrollMarginTop:120}}>
   <small>AK MALA &nbsp; / &nbsp; COMMUNITY</small><h3>Reviews &amp; photos</h3>
   <h4>Verified customer photos</h4>
   {gallery.length?<><div style={{display:'block',maxWidth:390,margin:'auto'}}>{gallery.slice(review%gallery.length,review%gallery.length+1).map(({url,r})=>{
    const product=allProducts.find(p=>p.id===r.productId);
    return <figure key={r.id+url}><div><img loading="lazy" src={url} alt={r.title||'Customer photo'}/><MalaZoom src={url} name="Customer photo"/></div>
     <figcaption>{r.rating}/5 · {r.title}{product&&<button onClick={()=>setSelectedProductForDetail(product)}>{product.name} <ArrowRight size={15}/></button>}</figcaption></figure>
   })}</div>{gallery.length>1&&<nav aria-label="Customer photographs" style={{display:'flex',justifyContent:'center',gap:18,alignItems:'center'}}><button onClick={()=>selectReview((review+gallery.length-1)%gallery.length)}>← Previous</button><span>{review%gallery.length+1} / {gallery.length}</span><button onClick={()=>selectReview((review+1)%gallery.length)}>Next →</button></nav>}</>:<p>Verified customer photos will appear here once approved.</p>}
  </div>
 </div></>
}
