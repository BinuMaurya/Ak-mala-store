import type { Product, MalaSize } from '../types/index.js';
export const inches = [4,6,8,10,12,14,16,18,20];
export const rates = [49,69,89,99,119,139,159,179,199];
export const valid = (v:number[])=>v.length===inches.length && v.every(n=>Number.isSafeInteger(n)&&n>0&&n<=100000);
export function pricing(v:number[]=rates){
 if(!valid(v))throw new Error('Enter nine whole rupee prices from ₹1 to ₹1,00,000.');
 return {price:v[0],availableSizes:inches.map((n,i)=>({size:(n+'"') as MalaSize,name:n+' inch',extraPrice:v[i]-v[0]}))};
}
export function amounts(p:Product){
 return inches.map(n=>p.price+(p.availableSizes?.find(x=>x.size===n+'"')?.extraPrice??NaN));
}
export function withPrices(p:Product):Product{
 const v=amounts(p);
 if(valid(v)&&p.price===v[0]&&p.availableSizes.length===9)return p;
 const schedule=pricing(valid(v)?v:rates);
 return {...p,...schedule,originalPrice:schedule.price,discountPercent:0};
}
export function validProductPrices(p:Product){
 return !!p&&Array.isArray(p.availableSizes)&&p.availableSizes.length===9&&p.availableSizes.every((x,i)=>x?.size===inches[i]+'"'&&Number.isSafeInteger(x.extraPrice))&&p.availableSizes[0].extraPrice===0&&valid(amounts(p));
}
