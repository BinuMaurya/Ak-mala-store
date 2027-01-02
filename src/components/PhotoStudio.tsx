import React,{useState,useEffect,useRef} from 'react';
import {photos} from './MakerPhotos';
const sources=['https://res.cloudinary.com/thau92tz/image/upload/v1798860816/ak-mala/ribbon-studio/panna-colour.webp','https://res.cloudinary.com/thau92tz/image/upload/v1798860831/ak-mala/ribbon-studio/gulab-colour.webp',photos[39924]];
const colors=['#be1022','#ffb40a','#058450','#f668a4','#244acc','#7636b6','#fff2d5'];
const labels=['Ruby','Yellow','Emerald','Pink','Blue','Violet','Ivory'];
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function paint(base:ImageData,ctx:CanvasRenderingContext2D,a:number,b:number,mala:boolean,workshop:boolean,idol=false){
 // Flower outline in the original 39924 portrait, excluding the reflective wrap.
 const edges=[[67,140],[101,154],[137,146],[158,167],[176,153],[215,158],[232,190],[275,197],[284,223],[302,241],[280,269],[288,291],[318,314],[314,352],[291,373],[296,391],[281,406],[272,427],[256,439],[239,447],[201,446],[180,435],[148,435],[122,407],[92,400],[76,386],[67,364],[66,335],[41,317],[26,294],[34,281],[34,250],[11,230],[8,194],[20,179],[37,178],[49,150]];
 const outline=new Path2D();
 edges.forEach(([x,y])=>outline.lineTo(x*base.width/369,y*base.height/492));outline.closePath();
 const out=ctx.createImageData(base.width,base.height),src=base.data,d=out.data;d.set(src);
 const tones=[a,b].map(i=>i<0?null:colors[i].slice(1).match(/../g)!.map(x=>parseInt(x,16)/255));
 for(let k=0;k<src.length;k+=4){
  const r=src[k],g=src[k+1],blue=src[k+2],hi=Math.max(r,g,blue),lo=Math.min(r,g,blue),delta=hi-lo;
  if(delta<12)continue;
  const hue=hi===r?(g-blue)/delta:hi===g?2+(blue-r)/delta:4+(r-g)/delta;
  const red=hue>=-.5&&hue<.31;
  const accent=mala?hue>1.45&&hue<3.1:hue>=.31&&hue<1.18;
  if(!red&&!accent)continue;
  if(idol){
    const x=(k/4%base.width)*512/base.width,y=k*128/(base.width*base.height);
    const side=Math.min(x,512-x);
    if(red){
      const outer=side>=121&&side<=179&&y>=167&&y<=281;
      const inner=side>=170&&side<=220&&y>=172&&y<=237;
      if(!(outer||inner)||hue>.24||delta/hi<.38)continue;
    }else if(side<157||y<275||y>445)continue;
  }else if(mala){
    const y=k/(4*base.width*base.height);
    if(red?y<.19||y>.425:y<.575||y>.83)continue;
  }
  const tone=tones[red?0:1];if(!tone)continue;
  const mask=clamp((delta-12)/40)*clamp((delta/hi-.16)/.28);
  const light=clamp((hi+lo)/510+(red?.07:-.035));
  for(let j=0;j<3;j++){
    const target=light<.5?2*light*tone[j]:1-2*(1-light)*(1-tone[j]);
    d[k+j]=src[k+j]*(1-mask)+255*mask*target;
  }
 }
 if(!workshop){ctx.putImageData(out,0,0);return}
 const layer=document.createElement('canvas');layer.width=base.width;layer.height=base.height;
 layer.getContext('2d')!.putImageData(out,0,0);
 ctx.putImageData(base,0,0);
 ctx.save();ctx.clip(outline);ctx.drawImage(layer,0,0);ctx.restore();
}
export const useMalaColours=()=>({upper:useState(-1),lower:useState(-1),compare:useState(false)});
export function PhotoStudio({bouquet,idol=false,selection}:{bouquet:boolean;idol?:boolean;selection?:ReturnType<typeof useMalaColours>}){
 const local=useMalaColours();
 const {upper:[a,A],lower:[b,B],compare:[before,compare]}=bouquet||!selection?local:selection;
 const [real,setReal]=useState(false);
 const [base,load]=useState<ImageData|null>(null),[error,fail]=useState(false),[zoom,Z]=useState(false);
 const canvas=useRef<HTMLCanvasElement>(null);
 const src=idol?"https://res.cloudinary.com/thau92tz/image/upload/v1798862793/ak-mala/ribbon-studio/ganpati-twin-satin.webp":sources[bouquet?real?2:1:0];
 useEffect(()=>{
   let alive=true;load(null);fail(false);
   const im=new Image();im.crossOrigin='anonymous';
   im.onerror=()=>{if(alive)fail(true)};
   im.onload=()=>{
    if(!alive)return;
    try{
     const c=canvas.current!,ctx=c.getContext('2d')!;
     c.width=im.naturalWidth;c.height=im.naturalHeight;
     ctx.drawImage(im,0,0);load(ctx.getImageData(0,0,c.width,c.height));
    }catch{fail(true)}
   };im.src=src;return()=>{alive=false};
 },[src]);
 useEffect(()=>{
   if(!base||!canvas.current)return;
   const ctx=canvas.current.getContext('2d')!;
   if(before||(a===-1&&b===-1))ctx.putImageData(base,0,0);
   else paint(base,ctx,a,b,!bouquet,real,idol);
 },[base,a,b,before,bouquet,real,idol]);
 function swatches(label:string,value:number,set:(v:number)=>void,original:number){
  return <div style={{marginBottom:12}}><p style={{margin:'0 0 6px'}}>{label} · <b>{labels[value<0?original:value]}</b></p>
   <div style={{display:'flex',justifyContent:'center',gap:'clamp(5px,2vw,13px)'}}>{colors.map((color,i)=>
    <button key={color} aria-label={(idol?'Ganpati ':'')+label+' '+labels[i]} aria-pressed={(value<0?original:value)===i} onClick={()=>{set(i===original?-1:i);compare(false)}} style={{width:'min(8.2vw,36px)',aspectRatio:1,border:'2px solid #fff6e8',borderRadius:'50%',background:color,outline:(value<0?original:value)===i?'2px solid #a97739':'1px solid #cab89c'}}/>
   )}</div></div>
 }
 return <div className={idol?"akPhoto akDarshan":"akPhoto"}>
 <style>{`
 .akPhoto{display:grid;grid-template-columns:1.1fr 1fr;align-items:center;gap:3vw;max-width:980px;margin:22px auto;color:#54182b;text-align:center}
 .akDarshan{background:linear-gradient(135deg,#641731,#340919);color:#fff4dc;border-radius:26px;padding:clamp(12px,2vw,25px);box-shadow:0 12px 30px #42122619}
 .akDarshan .tools button[aria-pressed=true]{background:#ffe4bb;color:#531328}
 .akDarshan h3{font:normal clamp(26px,3vw,42px)/1.1 Georgia,serif;margin:8px 0 16px;color:#fff1cf}
 .akDarshan small{letter-spacing:2px;font-size:10px;color:#edc485}
 .akDarshan p{color:inherit}
 .akPhoto button{cursor:pointer}.akPhoto .tools{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
 .akPhoto .tools button{font:500 13px system-ui;padding:10px 14px;border:1px solid #b58966;border-radius:24px}
 .akPhoto .tools button[aria-pressed=true]{background:#531328;color:ivory}
 .akPhoto canvas{max-width:none;transition:width .3s}
 @media(max-width:700px){.akPhoto{grid-template-columns:100%;gap:14px;margin:12px auto}.akPhoto .frame{max-width:min(100%,40svh)}}
 `}</style>
 <div className="frame" style={{width:'100%',margin:'auto',aspectRatio:1,overflow:'auto',borderRadius:22,background:'#eae2d9',position:'relative'}}>
 <canvas ref={canvas} role="img" aria-label={idol?'Ganpati Bappa wearing two matching ribbon malas':bouquet?'Ribbon rose bouquet':'Panna ribbon mala'} style={{display:'block',width:zoom?'180%':'100%',height:zoom?'180%':'100%',objectFit:'contain',visibility:base?'visible':'hidden'}}/>
 {!base&&<span style={{position:'absolute',inset:'40% 5%'}}>{error?'Image unavailable. Please reload.':'Loading satin…'}</span>}
 </div>
 <div>
 {idol&&<><small>श्री गणेशाय नमः</small><h3>Ganpati Shringar</h3></>}
 {swatches(bouquet?'Red roses':'Upper ribbon',a,A,0)}
 {swatches(bouquet?'Yellow flowers':'Lower ribbon',b,B,bouquet?1:2)}
 <div className="tools">
 <button aria-pressed={before} onClick={()=>compare(!before)}>{before?'My colours':'Original colours'}</button>
 <button onClick={()=>{A(-1);B(-1);compare(false);Z(false)}}>Reset</button>
 <button aria-pressed={zoom} onClick={()=>Z(!zoom)}>{zoom?'Fit':'Zoom'}</button>
 {bouquet&&<button onClick={()=>{setReal(!real);Z(false)}}>{real?'Studio view':'Use workshop photo'}</button>}
 <button disabled={!base} onClick={()=>{const link=document.createElement('a');link.href=canvas.current!.toDataURL();link.download=idol?'AK-MALA-Ganpati.png':'AK-MALA-colours.png';link.click()}}>Save PNG</button>
 </div>
 <p style={{fontSize:12,marginTop:12}}>{real?'Workshop photo':'AI-styled photo'} · Colour preview only</p>
 {!bouquet&&!idol&&<a href="#story" style={{display:'inline-block',borderBottom:'1px solid',padding:5,marginTop:8}}>See both malas on Ganpati ↓</a>}
 </div></div>
}
