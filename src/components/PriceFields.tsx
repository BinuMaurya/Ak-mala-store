import React,{useRef,useState} from 'react';
import type {Product} from '../types';
import {amounts,inches,rates,pricing,valid} from '../data/sizePricing';
export function PriceFields({values,change}:{values:number[],change:(next:number[])=>void}){
 return <fieldset style={{gridColumn:'1 / -1',minWidth:0,padding:'12px 0',color:'#ffe3ab'}}>
 <legend>Size prices · हर साइज़ की कीमत (₹)</legend>
 <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:10}}>
 {inches.map((n,i)=><label key={n} style={{fontSize:13}}>{n}″ · ₹
 <input aria-label={n+' inch price'} type="number" inputMode="numeric" min={1} max={100000} step={1} required value={values[i]||''}
 style={{display:'block',width:'100%',minWidth:0,padding:9,color:'white',background:'#251322',border:'1px solid #aa805b',borderRadius:8,fontSize:16}}
 onChange={e=>{const next=values.slice();next[i]=Number(e.target.value);change(next)}}/></label>)}
 </div>
 <button type="button" style={{textDecoration:'underline',marginTop:10}} onClick={()=>change([...rates])}>Use suggested prices</button>
 {!valid(values)&&<p role="alert">₹1 से ₹1,00,000 तक पूरे रुपये भरें।</p>}
 </fieldset>
}
export function EditRates({product,save}:{product:Product,save:(patch:Partial<Product>)=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [v,set]=useState(()=>amounts(product));
 return <><button type="button" className="text-amber-200 text-xs p-2" onClick={()=>{set(amounts(product));ref.current?.showModal()}}>Edit prices</button>
 <dialog aria-label="Edit size prices" ref={ref} style={{margin:'auto',borderRadius:18,padding:22,width:'min(94vw,440px)',background:'#170e1c',color:'#ffefd5'}}>
 <h3>{product.name}</h3>
 <PriceFields values={v} change={set}/>
 <div style={{display:'flex',justifyContent:'space-between',paddingTop:10}}>
 <button type="button" onClick={()=>ref.current?.close()}>Cancel</button>
 <button type="button" disabled={!valid(v)} className="rounded-xl bg-amber-200 text-black px-4 py-3 disabled:opacity-50" onClick={()=>{save({...pricing(v),originalPrice:v[0],discountPercent:0});ref.current?.close()}}>Save prices</button></div>
 </dialog></>
}