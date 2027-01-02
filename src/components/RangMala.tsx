import React,{useEffect,useRef,useState} from 'react';
const source='https://res.cloudinary.com/thau92tz/image/upload/v1798865788/ak-mala/ribbon-studio/rangmala.webp';
const palette=['#ac0020','#00834a','#ffb900','#194bda','#f465a6','#702abb','#fff8df','#ff670d'];
const names=['Red','Green','Yellow','Blue','Pink','Violet','Ivory','Orange'];
const original=palette.slice(0,3);
const presets=[['Festive',2,3,0],['Peacock',3,2,1],['Lotus',4,6,5]] as const;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
// The source stays immutable so two groups can exchange colours in one pass.
function render(ctx:CanvasRenderingContext2D,base:ImageData,picks:string[]){
 const out=ctx.createImageData(base.width,base.height),src=base.data,d=out.data;
 d.set(src);
 const tones=picks.map((p,i)=>p===original[i]?null:p.slice(1).match(/../g)!.map(v=>parseInt(v,16)/255));
 for(let k=0;k<src.length;k+=4){
  const r=src[k],g=src[k+1],b=src[k+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
  if(delta<14)continue;
  const y=k*150/(base.width*base.height);
  const group=g>r&&g>b?1:r>g&&g-b<.26*delta?0:2;
  if(group===2&&!((y<61)||(y>=146&&y<182)||(y>=197&&y<233)||(y>=388&&y<423)||(y>=437&&y<478)||(y>=561&&y<584)))continue;
  if(group===0&&(y<54||y>554||y>303&&y<319))continue;
  const tone=tones[group];if(!tone)continue;
  const weight=clamp((delta-14)/36)*clamp((delta/hi-.11)/.32);
  const light=clamp((hi+lo)/510*(group===0?1.29:group===1?1.38:.85));
  for(let j=0;j<3;j++){
    const v=light<.5?light*2*tone[j]:1-(2-light*2)*(1-tone[j]);
    d[k+j]=src[k+j]*(1-weight)+255*v*weight;
  }
 }
 ctx.putImageData(out,0,0);
}
export function RangMala(){
 const [picks,set]=useState(original),[base,load]=useState<ImageData|null>(null),[failed,fail]=useState(false),[zoom,enlarge]=useState(false);
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const im=new Image();im.crossOrigin='anonymous';
  im.onerror=()=>fail(true);
  im.onload=()=>{
   if(!ref.current)return;
   const c=ref.current,ctx=c.getContext('2d')!;
   try{c.width=im.width;c.height=im.height;ctx.drawImage(im,0,0);load(ctx.getImageData(0,0,c.width,c.height))}catch{fail(true)}
  };
  im.src=source;return()=>{im.onload=null;im.onerror=null};
 },[]);
 useEffect(()=>{if(base&&ref.current)render(ref.current.getContext('2d')!,base,picks)},[base,picks]);
 function choose(i:number,v:string){set(prev=>prev.map((x,j)=>i===j?v:x))}
 return <section className="rang" aria-label="Rang Mala colour studio">
 <style>{`
 .rang{max-width:960px;display:grid;grid-template-columns:1fr 1fr;gap:4%;align-items:center;margin:26px auto;color:#57182d;text-align:center}
 .rang .portrait{height:clamp(390px,56svh,560px);overflow:auto;margin:auto;width:100%;border-radius:24px;background:#e7ded6}
 .rang canvas{display:block;height:100%;width:100%;object-fit:contain;max-width:none}
 .rang button,.rang input{cursor:pointer}
 .rang .choices{display:flex;justify-content:center;gap:clamp(5px,1vw,10px);margin:8px 0 16px}
 .rang .choices>*{border-radius:50%;width:min(7.2vw,34px);height:min(7.2vw,34px);padding:0;outline:1px solid #c1a685;border:2px solid ivory}
 .rang .choices button[aria-pressed=true],.rang input.custom{outline:2px solid #5a1428;outline-offset:1px}
 .rang input[type=color]{background:conic-gradient(red,gold,lime,blue,violet,red);overflow:hidden}
 .rang input::-webkit-color-swatch-wrapper{padding:5px}.rang input::-webkit-color-swatch{border:none;border-radius:50%}
 .rang .actions{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:10px 0}
 .rang .actions button{padding:9px 12px;border:1px solid #c9a876;border-radius:30px;font:500 13px system-ui}
 .rang .actions .save{background:#58132a;color:white}
 @media(max-width:700px){.rang{grid-template-columns:100%;gap:12px;margin:14px auto}.rang .portrait{height:36svh;min-height:220px;width:min(100%,32svh)}}
 `}</style>
 <div><div className="portrait">
 {failed?<p>Photo unavailable. Please refresh.</p>:<canvas role="img" aria-label="Three-colour satin mala" ref={ref} style={zoom?{width:'200%',height:'200%'}:{}}/>}
 </div><small>AI-styled preview · Colours may vary</small></div>
 <div>
 <div className="actions">{presets.map(([name,x,y,z])=><button key={name} onClick={()=>set([palette[x],palette[y],palette[z]])}>{name}</button>)}</div>
 {picks.map((v,i)=><div key={i}><span>{names[i]} ribbon → <b>{names[palette.indexOf(v)]||v}</b></span>
 <div className="choices">{palette.map((color,j)=><button key={color} aria-label={names[i]+' ribbon to '+names[j]} aria-pressed={color===v} onClick={()=>choose(i,color)} style={{background:color}}/>)}
 <input type="color" aria-label={'Custom '+names[i]+' ribbon colour'} className={palette.includes(v)?'':'custom'} value={v} onChange={e=>choose(i,e.target.value)}/></div></div>)}
 <small>Tap the rainbow for any shade</small>
 <div className="actions"><button onClick={()=>set([picks[2],picks[1],picks[0]])}>Swap red ↔ yellow</button><button onClick={()=>set([picks[1],picks[2],picks[0]])}>Rotate colours</button></div>
 <div className="actions"><button onClick={()=>{set(original);enlarge(false)}}>Reset</button><button onClick={()=>enlarge(!zoom)}>{zoom?'Fit':'Zoom'}</button>
 <button className="save" disabled={!base} onClick={()=>{const a=document.createElement('a');a.download='AK-Rang-Mala.png';a.href=ref.current!.toDataURL();a.click()}}>Save PNG</button></div>
 </div></section>
}