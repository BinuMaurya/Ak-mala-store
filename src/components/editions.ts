import type {Product} from '../types';
const groups:Record<string,string>={rose:'Rose',mogra:'Mogra',marigold:'Marigold',orchid:'Orchid',tulsi:'Tulsi',temple:'Temple',wedding:'Wedding',festive:'Festive'};
const shades:[string,RegExp][]=[
 ['Reds',/red|mar+o+n|ruby|crimson|लाल/i],['Blues',/blue|navy|नील/i],['Pinks',/pink|rose pink|गुलाबी/i],['Gold & yellow',/gold|yellow|saffron|orange|पीला/i],['Greens',/green|emerald|हरा/i],['White & ivory',/white|ivory|सफेद/i],['Violet',/violet|purple|lavender/i]
];
export function editions(products:Product[]){
 const all=products.filter(p=>!!p.image);
 const group=(id:string,name:string,items:Product[])=>({id,name,items,tag:String(items.length)});
 return [group('all','All collections',all),
 ...Object.entries(groups).map(([id,label])=>group(id,label,all.filter(p=>p.category===id))),
 ...shades.map(([label,re],i)=>group('shade-'+i,label,all.filter(p=>re.test([p.name,p.hindiName,...(Array.isArray(p.colors)?p.colors:[])].join(' ')))))]
 .filter(g=>g.id==='all'||g.items.length>0);
}
export function goCollections(){
 requestAnimationFrame(()=>document.getElementById('bestsellers-section')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
}