import React,{useEffect,useRef,useState} from 'react';
import {useReducedMotion} from 'motion/react';
import {RotateCcw,Pause,Play} from 'lucide-react';

const {sin,cos,PI,pow}=Math;
type Point={x:number;y:number;z:number};
const silk=['350 82%','334 86%','37 95%','226 79%','161 79%','278 63%','44 45%'];
function draw(ctx:CanvasRenderingContext2D,t:number,angle:number,shade:number){
 const w=ctx.canvas.width;
 ctx.setTransform(w/600,0,0,w/600,0,0);
 ctx.clearRect(0,0,600,600);
 const tilt=.48+.23*cos(angle*.6);
 const project=(x:number,y:number,z:number)=>{
   const a=x*cos(angle)-y*sin(angle),b=x*sin(angle)+y*cos(angle);
   const depth=b*sin(tilt)+z*cos(tilt),k=980/(980-depth);
   return {x:300+a*k,y:310+(b*cos(tilt)-z*sin(tilt))*k,z:depth};
 };
 const faces:{pts:Point[];depth:number;light:number}[]=[];
 // Sweep a strip of satin around the bud. The outer edge flares and folds back on itself.
 let prev:Point[]=[];
 for(let i=0;i<=260;i++){
   const u=i/260, theta=u*PI*9.3, bend=theta*5.35+u*3;
   const wind=Math.max(0,Math.min(1,1.45*t-.45*u));
   const mix=wind*wind*(3-2*wind);
   const row:Point[]=[];
   for(let j=0;j<=7;j++){
     const v=j/7, fold=sin(bend)+.31*cos(2*bend);
     const r=12+u*152+v*v*(13+u*37)+fold*(3+13*u)*v;
     const z=28-60*u-60*(1-v)+28*v+fold*(5+15*u)*v+10*sin(v*PI);
     const x=(u-.5)*495,y=36*sin(u*7)+100*(v-.5)*cos(9*u);
     row.push(project(x+(r*cos(theta)-x)*mix,y+(r*sin(theta)-y)*mix,z*mix+100*(v-.5)*sin(9*u)*(1-mix)));
     if(!i||!j)continue;
     const pts=[prev[j-1],row[j-1],row[j],prev[j]];
     const [a,b,,c]=pts;
     const ax=b.x-a.x,ay=b.y-a.y,az=b.z-a.z,bx=c.x-a.x,by=c.y-a.y,bz=c.z-a.z;
     const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
     const n=Math.hypot(nx,ny,nz)||1;
     const diff=Math.abs((-.49*nx-.57*ny+.65*nz)/n);
     const shine=pow(Math.abs((-.27*nx-.33*ny+.904*nz)/n),13);
     faces.push({pts,depth:(a.z+b.z+c.z+row[j].z)/4,light:14+diff*33+shine*24+v*8+(j===7?11:0)});
   }
   prev=row;
 }
 faces.sort((a,b)=>a.depth-b.depth);
 ctx.lineWidth=1.05;ctx.lineJoin='round';
 for(const {pts,light} of faces){
   ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
   for(let j=1;j<4;j++)ctx.lineTo(pts[j].x,pts[j].y);
   ctx.closePath();
   ctx.strokeStyle=ctx.fillStyle='hsl('+silk[shade]+' '+(shade===6?46+light*.59:light)+'%)';
   ctx.fill();ctx.stroke();
 }
}
export function RibbonBloom({color,setColor,options,names,onDesign}:{color:number;setColor:(i:number)=>void;options:string[];names:string[];onDesign:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const reduced=useReducedMotion();
 const [manual,change]=useState<boolean|null>(null);
 const playing=manual??!reduced;
 const progress=useRef(reduced?1:0);
 const rotation=useRef(0);
 const scrub=useRef<HTMLInputElement>(null);
 const [revision,redraw]=useState(0);
 const [turn,rotate]=useState(0);
 const finger=useRef<number|null>(null);
 const [label,setLabel]=useState('Unfold');
 useEffect(()=>{
   const el=canvas.current,ctx=el?.getContext('2d');
   if(!el||!ctx)return;
   let raf=0,last=0,active=false;
   function render(time:number){
    if(!active)return;
    if(playing)raf=requestAnimationFrame(render);
    if(last&&time-last<40)return;
    const dt=last?Math.min(80,time-last):0;last=time;
    if(playing){
     progress.current=Math.min(1,progress.current+dt/4200);
     rotation.current+=dt*.00023;
    }
    const t=progress.current;
    if(scrub.current)scrub.current.value=String(Math.round(t*100));
    setLabel(t<.24?'Silk ribbon':t<.8?'Petals taking shape':'Ribbon rose');
    draw(ctx!,t,rotation.current+turn,color);
   }
   const observer=new IntersectionObserver(([e])=>{
    active=e.isIntersecting;cancelAnimationFrame(raf);last=0;
    if(active)render(performance.now());
   });
   observer.observe(el);
   return ()=>{active=false;observer.disconnect();cancelAnimationFrame(raf)};
 },[playing,color,turn,revision]);
 return <div className="bloom-stage" id="ribbon-rose">
   <div className="bloom-orbit">
    <canvas width="680" height="680" tabIndex={0} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();rotate(v=>v+(e.key==='ArrowLeft'?-.25:.25))}}} role="img" aria-label={names[color]+' ribbon sculpture'} ref={canvas}
      onPointerDown={e=>{finger.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(finger.current===null)return;const dx=e.clientX-finger.current;finger.current=e.clientX;rotate(v=>v+dx*.014)}}
      onLostPointerCapture={()=>{finger.current=null}}/>
    <span>{label}</span>
   </div>
   <div className="bloom-copy">
    <small>AK MALA &nbsp; / &nbsp; IN MOTION</small>
    <h2>A rose,<br/><em>fold by fold.</em></h2>
    <p>Drag the ribbon to turn it. Pick a shade to carry into your bouquet.</p>
    <div className="ac-colors"><div>{options.map((c,i)=><button key={c} aria-label={'Rose colour '+names[i]} aria-pressed={i===color} style={{background:c}} onClick={()=>setColor(i)}/>)}</div></div>
    <label style={{display:'block',maxWidth:360,margin:'0 auto 18px 0',color:'#f3d9b7',fontSize:12}}>
      <span style={{display:'flex',justifyContent:'space-between'}}><span>Ribbon</span><span>Full bloom</span></span>
      <input ref={scrub} type="range" aria-label="Rose opening" min="0" max="100" defaultValue={reduced?100:0}
       style={{width:'100%',accentColor:'#efbd78',cursor:'pointer'}} onChange={e=>{progress.current=Number(e.currentTarget.value)/100;change(false);redraw(n=>n+1)}}/>
    </label>
    <div className="bloom-actions">
     <button aria-label={playing?'Pause rose':'Play rose'} onClick={()=>change(!playing)}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
     <button aria-label="Replay ribbon animation" onClick={()=>{progress.current=0;rotation.current=0;rotate(0);change(true)}}><RotateCcw size={17}/></button>
     <button onClick={onDesign}>Use {names[color]} →</button>
    </div>
   </div>
 </div>
}
