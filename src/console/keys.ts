import {modifiers} from '../consoleModel.ts'
type VncKey=[number,string?]
export type SendKey=(sym:number,code?:string,down?:boolean)=>void
export const arrows=['←','↓','↑','→']
export const navigation=['Home','End','PgUp','PgDn','Ins','Del']
export const functionKeys=Array.from({length:12},(_,n)=>'F'+(n+1))
export const repeatKeys=[...arrows,'退格','Del','PgUp','PgDn']
export const named:Record<string,VncKey>={
  Esc:[0xff1b,'Escape'],Tab:[0xff09,'Tab'],'↑':[0xff52,'ArrowUp'],'↓':[0xff54,'ArrowDown'],
  '←':[0xff51,'ArrowLeft'],'→':[0xff53,'ArrowRight'],'退格':[0xff08,'Backspace'],'回车':[0xff0d,'Enter'],
  Home:[0xff50,'Home'],End:[0xff57,'End'],PgUp:[0xff55,'PageUp'],PgDn:[0xff56,'PageDown'],
  Ins:[0xff63,'Insert'],Del:[0xffff,'Delete'],'空格':[0x20,'Space'],
  Caps:[0xffe5,'CapsLock'],Num:[0xff7f,'NumLock'],PrtSc:[0xff61,'PrintScreen'],Pause:[0xff13,'Pause'],
  ...Object.fromEntries(functionKeys.map((name,n)=>[name,[0xffbe+n,name] as VncKey]))
}
export const physical:Record<string,string>=Object.fromEntries(Object.entries(named).map(([name,[,code]])=>[code,name]))
type Hardware=Pick<KeyboardEvent,'code'|'key'|'ctrlKey'|'altKey'|'shiftKey'|'metaKey'>
export function hardwareAction(e:Hardware){
  const name=physical[e.code]||physical[e.key]
  const combo=e.ctrlKey||e.altKey||e.metaKey
  // Leave plain text and composition to the IME. Let the browser's plain-text
  // paste shortcut enter the same review sheet as a mobile clipboard paste.
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='v')return
  if((!name||name==='空格')&&(!combo||e.key.length!==1))return
  const mods=[e.ctrlKey&&'Ctrl',e.altKey&&'Alt',e.metaKey&&'Win',e.shiftKey&&'Shift'].filter(Boolean) as string[]
  return {key:name||e.key,mods}
}
export function symbol(c:string):number {
  if(c==='\n'||c==='\r')return 0xff0d
  if(c==='\t')return 0xff09
  const cp=c.codePointAt(0)!
  return cp>255?0x01000000+cp:cp
}
export function keyEvent(name:string,send:SendKey){
  if(named[name])send(...named[name])
  else if(name.length===1)send(symbol(name),/^[a-z]$/i.test(name)?'Key'+name.toUpperCase():undefined)
}
export function shortcut(keys:string[],send:SendKey){
  const held=keys.slice(0,-1)
  for(const k of held)send(...modifiers[k],true)
  keyEvent(keys.at(-1)!,send)
  for(const k of held.reverse())send(...modifiers[k],false)
}

// Compose a paste deliberately. Never smuggle terminal control sequences through plain text.
export const cleanText=(text:string)=>text.replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'')
export const riskyPaste=(s:string)=>/[\r\n\t]/.test(s)
export const combinations=[
  ['Ctrl','Alt','Del'],['Ctrl','Shift','Esc'],['Alt','Tab'],['Alt','F4'],['Win','r'],['Win','d'],
  ['Ctrl','c'],['Ctrl','v'],['Ctrl','a'],['Ctrl','z'],['Ctrl','Alt','t'],['Shift','Ins']
]
export const namesForKey:Record<string,string>={'←':'方向左','↓':'方向下','↑':'方向上','→':'方向右',PgUp:'上翻页',PgDn:'下翻页',Ins:'插入',Del:'删除',PrtSc:'截屏键'}

export function shiftKey(original:string){
  const normal="`1234567890-=[]\\;',./"
  const upper='~!@#$%^&*()_+{}|:"<>?'
  const i=normal.indexOf(original)
  return i<0?original.toUpperCase():upper[i]
}
