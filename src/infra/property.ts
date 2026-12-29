import type {Item} from './shared'
export const property=(raw:any,defaultKey='type'):Item=>typeof raw==='object'&&raw!==null?raw:
  Object.fromEntries(String(raw||'').split(',').filter(Boolean).map(x=>{
    const ix=x.indexOf('=')
    return ix<0?[defaultKey,x]:[x.slice(0,ix),x.slice(ix+1)]
  }))
export const clean=(o:Item)=>Object.fromEntries(Object.entries(o).filter(([,v])=>v!==''&&v!=null))
export const asArray=(value:any):string[]=>Array.isArray(value)?value:value==null||value===''?[]:[String(value)]
export function encode64(value:string){
  const data=new TextEncoder().encode(value)
  let bin=''
  for(let i=0;i<data.length;i+=8192)bin+=String.fromCharCode(...data.subarray(i,i+8192))
  return btoa(bin)
}
export function decode64(value:string){
  return new TextDecoder().decode(Uint8Array.from(atob(value),s=>s.charCodeAt(0)))
}
