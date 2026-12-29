import {createContext, useCallback, useContext, useEffect, useState} from 'react'
import {listParams, type Page, type Params, type Profile, type Resource} from './model.ts'
import {access} from './permissions'
import {demoRequest} from './demo.ts'
export * from './model.ts'

export type Failure = {message:string,status?:number,fingerprint?:string,challenge?:string}
declare global {
  interface Window {
    Native?: {postMessage:(msg:string|ArrayBuffer)=>void,onmessage?:(event:MessageEvent)=>void}
    nativeReply: (id:number,result:any,error?:Failure)=>void
    nativeSocket: (id:number,event:string,data:string)=>void
    appBack: ()=>boolean
  }
}
const pending = new Map<number,{resolve:(result:any)=>void,reject:(err:Error)=>void}>()
let serial = 0
window.nativeReply = (id,result,error) => {
  const call = pending.get(id)
  if (!call) return
  pending.delete(id)
  if (error) call.reject(Object.assign(new Error(error.message),error))
  else call.resolve(result)
}
export function native<T=any>(op:string,args:object={}):Promise<T> {
  return new Promise((resolve,reject)=>{
    if (!window.Native) return reject(new Error('请在 Android 应用中连接服务器'))
    const id = ++serial
    pending.set(id,{resolve,reject})
    try { window.Native.postMessage(JSON.stringify({id,op,...args})) }
    catch (e) { pending.delete(id); reject(e) }
  })
}
let offline = false
export function setDemo(value:boolean) { offline = value }
export async function api<T=any>(path:string,method='GET',params?:Params):Promise<T> {
  const clean = listParams(params)
  if (offline) return demoRequest(path,method,clean)
  return native('request',{path,method,params:clean})
}

export function useQuery<T=any>(path:string,params?:Params,intervalMs=0) {
  const [revision,reloadNow] = useState(0)
  const reload = useCallback(()=>reloadNow(n=>n+1),[])
  const key = JSON.stringify([path,params])
  const [state,set] = useState<{key:string,data?:T,loading:boolean,error:string,updated:number}>({key,loading:!!path,error:'',updated:0})
  useEffect(()=>{
    if (!path) return
    let dead = false, busy = false, timer:number
    async function load() {
      if (dead || busy) return
      busy = true
      clearTimeout(timer)
      set(s=>s.key===key?{...s,loading:true}:{key,loading:true,error:'',updated:0})
      try {
        const data = await api<T>(path,'GET',params)
        if (!dead) set({key,data,loading:false,error:'',updated:Date.now()})
      } catch (err) {
        if (!dead) set(s=>({...s,error:(err as Error).message,loading:false}))
      } finally {
        busy = false
        if (!dead && intervalMs && !document.hidden) timer = window.setTimeout(load,intervalMs)
      }
    }
    const visibility = () => { if (document.hidden) clearTimeout(timer); else if (intervalMs) void load() }
    document.addEventListener('visibilitychange',visibility)
    void load()
    return ()=>{dead=true;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility)}
  },[key,revision,intervalMs])
  const current = state.key===key && path ? state : {data:undefined,loading:!!path,error:'',updated:0}
  const {data,loading,error,updated}=current
  return {data,loading,error,updated,reload}
}

export type Operation = {title:string,result?:(data:any)=>void,stay?:boolean,preflight?:()=>Promise<void>,verify?:string,delay?:number,detail?:string,danger?:boolean,path:string,method?:string,params?:Params,after?:()=>void}
export type App = {
  updateView:(id:string,section:string)=>void,
  permissions:ReturnType<typeof access>,
  profile:Profile, resources:Resource[], open:(page:Page)=>void, back:()=>void, refresh:()=>void,
  toast:(text:string)=>void,demo:boolean,run:(options:Operation)=>Promise<boolean>
}
export const Context = createContext<App|null>(null)
export const useApp = () => useContext(Context)!
export const useCapabilities=()=>useApp().permissions
export function usePreference<T>(key:string,initial:T):[T,(v:T)=>void] {
  const [value,set] = useState<T>(()=>JSON.parse(localStorage.getItem(key)??'null')??initial)
  return [value,(v:T)=>{localStorage.setItem(key,JSON.stringify(v));set(v)}]
}

export function usePageTab(resource:Resource,initial:string){
  const {updateView}=useApp()
  const [section,set]=useState(initial)
  return [section,(next:string)=>{set(next);updateView(resource.id,next)}] as const
}
