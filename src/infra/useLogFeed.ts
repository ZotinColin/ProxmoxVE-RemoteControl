import {useEffect,useRef,useState} from 'react'
import {api,type Params} from '../core'
import type {Item} from './shared'
import {journalEntries} from './nodeOps'

/** PVE returns the journal oldest first with cursor records, the access log newest first with page fields. */
export function useLogFeed(path:string,params:Params,live:boolean){
  const [rows,set]=useState<Item[]>([]),[more,older]=useState(false)
  const [loading,wait]=useState(true),[error,fail]=useState(''),[warning,warn]=useState('')
  const [revision,reload]=useState(0)
  const key=JSON.stringify(params)
  const next=useRef<()=>void>(()=>{})
  useEffect(()=>{
    let disposed=false,busy=false,head='',tail='',timer=0,count=0
    const journal=path.endsWith('/journal')
    set([]);older(false);fail('');warn('');wait(!!path)
    if(!path)return
    async function load(mode:'first'|'live'|'older'){
      if(busy||disposed||mode==='older'&&!tail)return
      clearTimeout(timer)
      busy=true
      if(mode!=='live')wait(true)
      try{
        const history=mode==='older',poll=mode==='live'&&!!head
        const page=journal?
          poll?{startcursor:head}:live?{lastentries:150,endcursor:tail||undefined}:{}:
          {limit:150,cursor:history?tail:undefined,after:poll?head:undefined}
        const data=await api(path,'GET',{...params,...page})
        if(disposed)return
        let items:Item[],first='',last=''
        if(journal){
          const result=journalEntries(data)
          items=result.lines
          last=items.length?result.older:''
          const marker=data.at(-1)
          first=typeof marker==='string'?marker:data.filter((e:Item)=>e.ty==='cursor').at(-1)?.c
        }else{
          items=data.entries??[]
          first=data['head-cursor'];last=data['next-cursor']
          if(!data.complete||data.gaps?.length||data['dated-copies']?.length||data['invalid-lines'])warn('部分轮转文件或记录无法读取，日志可能不完整。')
        }
        if(!history&&first)head=first
        if(!poll){
          tail=last&&last!==tail?last:''
          older(!!tail)
        }
        if(history){
          count+=items.length
          set(previous=>[...previous,...items])
        }else if(poll&&items.length){
          count+=items.length
          set(previous=>[...items,...previous])
        }else if(!poll){
          count=items.length
          set(items)
        }
        fail('')
      }catch(e){if(!disposed)fail((e as Error).message)}
      finally{
        busy=false
        if(!disposed){
          wait(false)
          if(live&&count<1500)timer=window.setTimeout(()=>{if(!document.hidden)void load('live')},5000)
          else if(live)warn('已暂停实时追踪，刷新可回到最新记录。')
        }
      }
    }
    next.current=()=>void load('older')
    const resume=()=>{if(live&&!document.hidden&&count<1500)void load('live')}
    document.addEventListener('visibilitychange',resume)
    void load('first')
    return ()=>{disposed=true;clearTimeout(timer);document.removeEventListener('visibilitychange',resume)}
  },[path,key,live,revision])
  return {rows,more,loading,error,warning,reload:()=>reload(r=>r+1),older:()=>next.current()}
}
