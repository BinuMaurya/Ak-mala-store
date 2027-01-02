import React from 'react';
import {MalaZoom} from './MalaZoom';
export const photos: Record<number,string> = {
 40135:"https://res.cloudinary.com/thau92tz/image/upload/v1798865769/ak-mala/ribbon-studio/40135.webp",40136:"https://res.cloudinary.com/thau92tz/image/upload/v1798865764/ak-mala/ribbon-studio/40136.webp",1798865538033:"https://res.cloudinary.com/thau92tz/image/upload/v1798865774/ak-mala/ribbon-studio/image-1798865538033.webp",
  40110: "https://res.cloudinary.com/thau92tz/image/upload/v1798860323/ak-mala/ribbon-studio/40110.webp",
  40111: "https://res.cloudinary.com/thau92tz/image/upload/v1798860330/ak-mala/ribbon-studio/40111.webp",
  40112: "https://res.cloudinary.com/thau92tz/image/upload/v1798860342/ak-mala/ribbon-studio/40112.webp",
  40113: "https://res.cloudinary.com/thau92tz/image/upload/v1798860336/ak-mala/ribbon-studio/40113.webp",
  40114: "https://res.cloudinary.com/thau92tz/image/upload/v1798860353/ak-mala/ribbon-studio/40114.webp",
  40115: "https://res.cloudinary.com/thau92tz/image/upload/v1798860348/ak-mala/ribbon-studio/40115.webp",
  40116: "https://res.cloudinary.com/thau92tz/image/upload/v1798860359/ak-mala/ribbon-studio/40116.webp",
  40117: "https://res.cloudinary.com/thau92tz/image/upload/v1798860364/ak-mala/ribbon-studio/40117.webp",
  40118: "https://res.cloudinary.com/thau92tz/image/upload/v1798860372/ak-mala/ribbon-studio/40118.webp",
  40119: "https://res.cloudinary.com/thau92tz/image/upload/v1798860378/ak-mala/ribbon-studio/40119.webp",
  "38226": "https://res.cloudinary.com/thau92tz/image/upload/v1798803065/ak-mala/ribbon-studio/38226.webp",
  "38227": "https://res.cloudinary.com/thau92tz/image/upload/v1798803108/ak-mala/ribbon-studio/38227.webp",
  "38228": "https://res.cloudinary.com/thau92tz/image/upload/v1798803096/ak-mala/ribbon-studio/38228.webp",
  "38229": "https://res.cloudinary.com/thau92tz/image/upload/v1798803092/ak-mala/ribbon-studio/38229.webp",
  "38230": "https://res.cloudinary.com/thau92tz/image/upload/v1798803076/ak-mala/ribbon-studio/38230.webp",
  "39920": "https://res.cloudinary.com/thau92tz/image/upload/v1798803055/ak-mala/ribbon-studio/39920.webp",
  "39921": "https://res.cloudinary.com/thau92tz/image/upload/v1798803086/ak-mala/ribbon-studio/39921.webp",
  "39923": "https://res.cloudinary.com/thau92tz/image/upload/v1798803104/ak-mala/ribbon-studio/39923.webp",
  "39924": "https://res.cloudinary.com/thau92tz/image/upload/v1798803115/ak-mala/ribbon-studio/39924.webp"
};
export const chapters=[
 {title:'Ember & Gold',kind:'Ribbon bouquet',tone:'#842d19',text:'Ruby and saffron ribbon roses, tucked into a black wrap edged with pearls.',ids:[39920,39924,39923,39921],views:['Rose detail','Open bouquet','Wrapped bouquet','Side view']},
 {title:'Sindoor',kind:'Red ribbon mala',tone:'#82102a',text:'Little folds of scarlet satin frame rows of white beads and a single pearl drop.',ids:[38228,38226,38227],views:['Full mala','Pearl detail','Ribbon tie']},
 {title:'Neel',kind:'Blue ribbon mala',tone:'#243565',text:'Royal blue pleats, gold accents and pale beads, finished with a matching ribbon tie.',ids:[38230,38229],views:['Full mala','Packed mala']}
];

export const fresh=[
 {title:'Panna',ids:[40112,40110,40111],views:['Red, ivory & green','Satin folds','Gold-tone drop']},
 {title:'Genda',ids:[40113,40114,40115],views:['Yellow ribbon tie','Ivory centre','Marigold folds']},
 {title:'Mogra',ids:[40116,40117,40118,40119],views:['White ribbon tie','Ivory folds','Golden centre','Full length']}
];
export const albums=[...fresh,...chapters,{title:'Rang Mala',ids:[40135,40136,1798865538033],views:['Packed mala','Ribbon detail','Workshop batch']}];
export const archive=albums.flatMap(c=>c.ids.map((id,i)=>({id,src:photos[id],title:c.title,detail:c.views[i]}))).sort((a,b)=>{
 const rank=(p:typeof a)=>albums.find(c=>c.title===p.title)!.ids.indexOf(p.id);
 return rank(a)-rank(b)
});

export function MakerPhotos(){
 return <details className="rounded-xl border border-amber-200/25 p-3 text-amber-100">
  <summary className="cursor-pointer text-sm font-semibold">AK MALA · Original photos ({archive.length})</summary>
  <p className="mt-2 text-xs text-gray-300">From our workshop · These samples show different designs across the collection. See the product images above for this item.</p>
  <div style={{display:'flex',overflowX:'auto',gap:10,scrollSnapType:'x mandatory',paddingBlock:10}}>
   {archive.map(p=><figure key={p.id} style={{flex:'0 0 124px',scrollSnapAlign:'start'}}>
    <div style={{position:'relative'}}>
     <img loading="lazy" src={p.src} alt={p.title+' · '+p.detail} style={{width:124,height:155,objectFit:'cover',borderRadius:12}}/>
     <MalaZoom src={p.src} name={p.title+' '+p.detail}/>
    </div>
    <figcaption className="mt-1 text-xs">{p.title} · {p.detail}</figcaption>
   </figure>)}
  </div>
 </details>
}
