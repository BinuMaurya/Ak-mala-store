import React from 'react';
import {MalaZoom} from './MalaZoom';
export const photos: Record<number,string> = {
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

// Extend chapters with original photo IDs and corresponding views.
export const archive=chapters.flatMap(c=>c.ids.map((id,i)=>({id,src:photos[id],title:c.title,detail:c.views[i]}))).sort((a,b)=>{
 const rank=(p:typeof a)=>chapters.find(c=>c.title===p.title)!.ids.indexOf(p.id);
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
