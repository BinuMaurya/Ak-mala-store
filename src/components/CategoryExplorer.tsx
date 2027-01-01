import {MalaZoom} from './MalaZoom';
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
 const festive=selectedCategory==='lookbook';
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
 <h2>{festive?"Festive designs":active?.name||(selectedCategory==='festive'?'Festive':'Collection')}</h2>
 <nav aria-label="Select collection">{groups.map(g=><button key={g.id} aria-pressed={g.id===selectedCategory} onClick={()=>setSelectedCategory(g.id)}>{g.name} · {g.tag}</button>)}<button aria-pressed={festive} onClick={()=>setSelectedCategory('lookbook')}>Festive lookbook ✦</button></nav>
 {festive?<FestiveAlbum/>:<Pieces key={selectedCategory} items={active?.items||[]}/>}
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
const assets:Record<number,string>={
  "34572": "https://res.cloudinary.com/thau92tz/image/upload/v1798824139/ak-mala/festive-lookbook/34572.webp",
  "34574": "https://res.cloudinary.com/thau92tz/image/upload/v1798824143/ak-mala/festive-lookbook/34574.webp",
  "34575": "https://res.cloudinary.com/thau92tz/image/upload/v1798824147/ak-mala/festive-lookbook/34575.webp",
  "34576": "https://res.cloudinary.com/thau92tz/image/upload/v1798824158/ak-mala/festive-lookbook/34576.webp",
  "34577": "https://res.cloudinary.com/thau92tz/image/upload/v1798824162/ak-mala/festive-lookbook/34577.webp",
  "34581": "https://res.cloudinary.com/thau92tz/image/upload/v1798824154/ak-mala/festive-lookbook/34581.webp",
  "34582": "https://res.cloudinary.com/thau92tz/image/upload/v1798824167/ak-mala/festive-lookbook/34582.webp",
  "34584": "https://res.cloudinary.com/thau92tz/image/upload/v1798824129/ak-mala/festive-lookbook/34584.webp",
  "34587": "https://res.cloudinary.com/thau92tz/image/upload/v1798824178/ak-mala/festive-lookbook/34587.webp",
  "34588": "https://res.cloudinary.com/thau92tz/image/upload/v1798824172/ak-mala/festive-lookbook/34588.webp"
};
const posters=[
 [34572,'Toran','Sindoor & saffron · Set of four'],
 [34584,'Necklaces','Ruby & pearl · Beaded necklace'],
 [34587,'Pooja','Red & ivory · Pooja pair'],
 [34574,'Toran','Pink & yellow · Pearl bands'],
 [34575,'Toran','Festive bells · Mini toran pair'],
 [34582,'Necklaces','Beaded necklace · Pooja gift set'],
 [34576,'Toran','Golden folds · Cotton wicks'],
 [34581,'Toran','Pink & gold · Twin bells'],
 [34577,'Toran','Marigold & pink · Door décor']
] as const;
function FestiveAlbum(){
 const [filter,setFilter]=useState('All'),[page,setPage]=useState(0);
 const reduced=useReducedMotion();
 const set=posters.filter(p=>filter==='All'||filter===p[1]);
 const [id,,title]=set[page];
 const advance=(delta:number)=>setPage(p=>(p+delta+set.length)%set.length);
 const start=React.useRef<number|null>(null);
 return <section aria-label="Festive lookbook" className="fest-book">
 <style>{`
 .fest-book{border:1px solid #c28f56;border-radius:24px;max-width:1050px;margin:26px auto 0;padding:clamp(14px,3vw,44px);background:radial-gradient(ellipse at 25% 30%,#963447,#470f23 58%,#220813);display:grid;grid-template-columns:1.1fr 1fr;align-items:center;gap:4%;text-align:left}
 .fest-book h3{font:normal clamp(28px,3.6vw,56px)/1.05 Georgia,serif;color:#ffe2ac;margin:12px 0}
 .fest-book p{color:#f7dcc6;font:14px/1.6 system-ui;margin:12px 0}
 .fest-book .fest-pic{position:relative;perspective:1000px;touch-action:pan-y;min-width:0}
 .fest-pic img{width:100%;height:min(490px,58vh);object-fit:contain;border-radius:12px}
 .fest-pic .ak-enlarge{position:absolute;inset:0;display:flex;align-items:end;cursor:zoom-in}
 .fest-book nav{justify-content:flex-start;gap:6px;margin:12px 0}
 .fest-book nav button{font-size:13px;padding:9px 12px}
 .fest-book summary{cursor:pointer;color:#ffdc96;font-size:14px;padding:12px 0}
 .fest-book .fest-row{display:flex;align-items:center;gap:12px}
 .fest-row button{border:1px solid #c89762;border-radius:50%;width:44px;height:44px;font-size:21px}
 .fest-book h4{font:normal 22px/1.2 Georgia,serif;margin:16px 0;color:#fff3dd}
 @media(max-width:740px){.fest-book{display:flex;flex-direction:column;gap:14px}.fest-book>div{width:100%}.fest-pic img{height:min(88vw,48vh)}.fest-book nav button{padding:8px 10px}}
 `}</style>
 <div className="fest-pic" onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-(start.current??e.changedTouches[0].clientX);if(Math.abs(dx)>55)advance(dx<0?1:-1);start.current=null}}>
 <motion.img key={id} src={assets[id]} alt={title} initial={reduced?false:{opacity:0,rotateY:-16,scale:.95}} animate={{opacity:1,rotateY:0,scale:1}} transition={{duration:.48}}/>
 <MalaZoom key={title} name={title} src={assets[id]}/>
 </div>
 <div><small>AK MALA · FESTIVE EDIT</small><h3>Festive lookbook</h3>
 <p>Preview only · Poster offers are not active at checkout.</p><p lang="hi">सिर्फ़ डिज़ाइन प्रीव्यू। पोस्टर के ऑफ़र चेकआउट पर लागू नहीं हैं।</p>
 <nav aria-label="Poster categories">{['All','Toran','Pooja','Necklaces'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(0)}}>{f}</button>)}</nav>
 <h4 aria-live="polite">{title}</h4>
 {set.length>1&&<div className="fest-row"><button aria-label="Previous poster" onClick={()=>advance(-1)}>←</button><span>{page+1} / {set.length}</span><button aria-label="Next poster" onClick={()=>advance(1)}>→</button></div>}
 <details><summary>दीया सेट · माप की पुष्टि बाकी</summary>
 <p>इस पोस्टर पर 8 और 4 इंच दोनों लिखे हैं। यह सेट अभी बिक्री के लिए उपलब्ध नहीं है।</p>
 <div className="fest-pic"><img loading="lazy" src={assets[34588]} alt="Toran with diya · size unconfirmed"/><MalaZoom name="Diya set draft" src={assets[34588]}/></div>
 </details></div></section>
}