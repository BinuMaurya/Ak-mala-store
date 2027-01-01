import React,{useState} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {ArrowRight} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {editions} from './editions';
import type {Product} from '../types';
const stock=(p:Product)=>p.inStock&&(p.stockQuantity===undefined||p.stockQuantity>0);
const price=(p:Product)=>p.price+(p.availableSizes?.length?Math.min(...p.availableSizes.map(x=>Number(x.extraPrice)||0)):0);

export function CategoryExplorer(){
 const {allProducts,selectedCategory,setSelectedCategory}=useApp();
 const groups=editions(allProducts);
 const active=groups.find(g=>g.id===selectedCategory);
 return <section id="bestsellers-section" aria-label="Mala collections" className="ak-ed">
 <style>{`
 .ak-ed{scroll-margin-top:120px;background:radial-gradient(ellipse at 20% 0%,#711933,transparent 55%),#270c19;color:#fff2df;text-align:center;padding:clamp(34px,5vw,80px) 5vw}
 .ak-ed button{cursor:pointer;color:inherit}
 .ak-ed small{font:600 11px system-ui;letter-spacing:.24em;color:#ebbf7f}
 .ak-ed h2{font:normal clamp(36px,5.5vw,78px)/1.08 Georgia,serif;margin:13px auto 24px;color:#fff1dd}
 .ak-ed nav,.ak-ed-tools{max-width:1120px;margin:auto;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}
 .ak-ed nav button,.ak-ed select,.ak-ed .more{border:1px solid #ebc58d77;border-radius:30px;padding:9px 15px;background:#300e1c;color:#ffe9c5;font:14px system-ui}
 .ak-ed nav button[aria-pressed=true],.ak-ed nav button:hover,.ak-ed .more{background:#ffdfa9;color:#431329}
 .ak-ed-tools{justify-content:space-between;margin:26px auto 17px;font-size:14px}
 .ak-ed-tools label{display:flex;gap:7px;align-items:center}
 .ak-ed input{accent-color:#d99147;width:17px;height:17px}
 .ak-ed-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px 22px;max-width:1120px;margin:auto}
 .ak-ed .piece{text-align:left;display:flex;flex-direction:column;gap:9px;min-width:0}
 .ak-ed .piece b{font:normal clamp(18px,2.1vw,29px)/1.14 Georgia,serif;text-transform:capitalize;overflow-wrap:anywhere}
 .ak-ed .piece span{display:block;width:100%;aspect-ratio:4/5;border-radius:46% 46% 10px 10px;overflow:hidden;background:#f4e8d7;border:1px solid #dcaf6e}
 .ak-ed .piece img{width:100%;height:100%;object-fit:cover;transition:transform .8s}
 .ak-ed .piece:hover img{transform:scale(1.06)}
 .ak-ed .piece em{display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:auto;font:14px system-ui;color:#ffd596}
 .ak-ed .more{margin-top:25px}
 @media(max-width:700px){.ak-ed-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 13px}.ak-ed nav button,.ak-ed select{padding:8px 11px;font-size:13px}.ak-ed-tools{font-size:13px}.ak-ed-tools output{width:100%;text-align:left}.ak-ed nav{gap:7px}}
 @media(prefers-reduced-motion:reduce){.ak-ed .piece:hover img{transform:none}}
 `}</style>
 <small>AK MALA &nbsp; / &nbsp; COLLECTIONS</small>
 <h2>{active?.name||(selectedCategory==='festive'?'Festive':'Collection')}</h2>
 <nav aria-label="Select collection">{groups.map(g=><button key={g.id} aria-pressed={g.id===selectedCategory} onClick={()=>setSelectedCategory(g.id)}>{g.name} · {g.tag}</button>)}</nav>
 <Pieces key={selectedCategory} items={active?.items||[]}/>
 </section>
}
function Pieces({items}:{items:Product[]}){
 const {setSelectedProductForDetail,setSelectedCategory}=useApp();
 const [only,limit]=useState(false),[sort,order]=useState('featured'),[count,more]=useState(6);
 const still=useReducedMotion();
 const list=items.filter(p=>!only||stock(p)).sort((a,b)=>sort==='low'?price(a)-price(b):sort==='high'?price(b)-price(a):Number(stock(b))-Number(stock(a)));
 return <>
 <div className="ak-ed-tools"><output aria-live="polite">{list.length} {list.length===1?'design':'designs'}</output>
 <label><input type="checkbox" checked={only} onChange={e=>{limit(e.target.checked);more(6)}}/>In stock only</label>
 <select aria-label="Sort collection" value={sort} onChange={e=>{order(e.target.value);more(6)}}><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div>
 <div className="ak-ed-grid">{list.slice(0,count).map((p,i)=><motion.button className="piece" key={p.id} initial={still?false:{opacity:0,y:24,rotateX:8}} whileInView={{opacity:1,y:0,rotateX:0}} transition={{duration:.48,delay:(i%3)*.06}} viewport={{once:true}} onClick={()=>setSelectedProductForDetail(p)}>
 <span><img loading="lazy" src={p.image} alt=""/></span><b>{p.name}</b><em>{stock(p)?'From ₹'+price(p):'Out of stock'} <ArrowRight size={18}/></em></motion.button>)}</div>
 {!list.length&&<><p>{only?'No designs in stock for this selection.':'No designs in this collection yet.'}</p><button className="more" onClick={()=>{limit(false);setSelectedCategory('all')}}>View all collections</button></>}
 {list.length>count&&<button className="more" onClick={()=>more(count+6)}>Show more designs ({list.length-count})</button>}
 </>
}