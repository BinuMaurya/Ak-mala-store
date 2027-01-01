import React, {useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {X, ZoomIn} from 'lucide-react';

type Props = {src:string; name:string; active?:boolean};

export function MalaZoom({src,name,active=true}:Props) {
  const [open,setOpen]=useState(false);
  const [scale,setScale]=useState(2);
  const frame=useRef<HTMLDivElement>(null);
  const photo=useRef<HTMLImageElement>(null);
  const drag=useRef<{id:number;x:number;y:number}|null>(null);
  const offset=useRef({x:0,y:0});

  function move(x:number,y:number){
    const img=photo.current, box=frame.current;
    if(!img || !box || !img.naturalWidth) return;
    const fit=Math.min(box.clientWidth/img.naturalWidth,box.clientHeight/img.naturalHeight);
    const limit=(v:number,d:number)=>Math.min(d,Math.max(-d,v));
    offset.current={
      x:limit(x,Math.max(0,(img.naturalWidth*fit*scale-box.clientWidth)/2)),
      y:limit(y,Math.max(0,(img.naturalHeight*fit*scale-box.clientHeight)/2))
    };
    img.style.transform='translate3d('+offset.current.x+'px,'+offset.current.y+'px,0) scale('+scale+')';
  }
  React.useLayoutEffect(()=>{
    if(!open || !frame.current) return;
    const center=()=>move(0,0);
    center();
    const observer=new ResizeObserver(center);
    observer.observe(frame.current);
    return ()=>observer.disconnect();
  },[open,scale,src]);

  return <>
    <button className="ak-enlarge" type="button" aria-label={'Zoom '+name} aria-haspopup="dialog"
      tabIndex={active?0:-1} onClick={()=>{setScale(2);setOpen(true)}}>
      <span><ZoomIn size={16}/> Zoom</span>
    </button>
    {open && createPortal(
      <dialog className="ak-closeup" aria-label={'Close-up of '+name}
        ref={node=>{if(node && !node.open)node.showModal()}}
        onClose={event=>{event.stopPropagation();drag.current=null;setOpen(false)}}
        onCancel={event=>event.stopPropagation()}
        onKeyDown={e=>{
          e.stopPropagation();
          if(!e.key.startsWith('Arrow'))return;
          e.preventDefault();
          move(offset.current.x+(e.key==='ArrowLeft'?60:e.key==='ArrowRight'?-60:0),
               offset.current.y+(e.key==='ArrowUp'?60:e.key==='ArrowDown'?-60:0));
        }}>
        <div className="ak-zoomtitle">
          <strong>{name}</strong>
          <button type="button" aria-label="Close zoom" onClick={e=>e.currentTarget.closest('dialog')?.close()}><X size={22}/></button>
        </div>
        <div className="ak-inspect" ref={frame} tabIndex={0} aria-label="Drag or use arrow keys to move photo"
          onPointerDown={e=>{
            if(!e.isPrimary)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current={id:e.pointerId,x:e.clientX-offset.current.x,y:e.clientY-offset.current.y};
          }}
          onPointerMove={e=>{
            const start=drag.current;
            if(start?.id===e.pointerId) move(e.clientX-start.x,e.clientY-start.y);
          }}
          onLostPointerCapture={()=>{drag.current=null}}>
          <img ref={photo} alt={name} src={src} draggable={false} onLoad={()=>move(0,0)}/>
        </div>
        <div className="ak-power">
          <span>{scale===1?'Full view':'Drag to explore'}</span>
          {[1,2,3].map(n=><button key={n} type="button" aria-pressed={scale===n} onClick={()=>setScale(n)}>{n}×</button>)}
        </div>
      </dialog>,document.body)}
  </>;
}
