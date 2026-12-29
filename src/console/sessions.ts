import type {Page} from '../model.ts'
import type {Viewer} from '../consoleModel.ts'

export type ConsolePage=Extract<Page,{kind:'console'}>
export type Session={key:number,page:ConsolePage,mode?:Viewer}

export function sameTarget(one:ConsolePage,two:ConsolePage){
  return one.resource.id===two.resource.id&&one.cmd===two.cmd
}

// The foreground session is last. A stable key preserves the canvas, terminal and
// websocket when another page becomes visible. Never evict a running shell.
export function openSession(sessions:Session[],page:ConsolePage,mode?:Viewer):Session[]|undefined{
  const current=[...sessions].reverse().find(s=>sameTarget(s.page,page)&&(!mode||s.mode===mode||!!page.cmd))
  if(current)return [...sessions.filter(s=>s!==current),current]
  if(sessions.length>=2)return
  const key=Math.max(0,...sessions.map(s=>s.key))+1
  return [...sessions,{key,page,mode}]
}

export function selectMode(sessions:Session[],key:number,mode:Viewer){
  const current=sessions.find(s=>s.key===key)
  if(!current||current.mode===mode)return sessions
  const existing=sessions.find(s=>s.key!==key&&sameTarget(s.page,current.page)&&s.mode===mode)
  if(existing)return [...sessions.filter(s=>s!==existing),existing]
  return sessions.map(s=>s===current?{...s,mode}:s)
}
