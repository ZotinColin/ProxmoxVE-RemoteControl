import {arrows,functionKeys,navigation} from './keys.ts'
import {shortcuts} from './terminal.ts'

export type Workspace='vnc'|'shell'

const original={
  vnc:['Ctrl','Alt','Esc','Tab',...arrows,'Shift','Win','退格','回车'],
  shell:['Esc','Tab','Ctrl','Ctrl C',...arrows,'Alt','Shift','退格','回车',...navigation]
}
export function keyPresets(mode:Workspace){
  return {
    '默认':original[mode].slice(0,8),
    '编辑':mode==='shell'?['Esc','Ctrl C','Ctrl A','Ctrl E','Ctrl W','Ctrl R','←','→']
      :['Ctrl','Shift','Tab','Esc','Home','End','Del','退格'],
    '功能键':functionKeys.slice(0,8)
  }
}
export function keyGroups(mode:Workspace){
  const groups:Record<string,string[]>={
    '常用':['Esc','Tab','Ctrl','Alt','Shift',...(mode==='vnc'?['Win','Caps','Num']:[]),'空格','退格','回车'],
    '导航':[...arrows,...navigation],
    'F1–12':functionKeys
  }
  if(mode==='shell')groups['组合']=Object.keys(shortcuts)
  return groups
}
export function setSlot(keys:string[],slot:number,key:string){
  const result=keys.slice()
  const other=keys.indexOf(key)
  if(other!==-1)result[other]=keys[slot]
  result[slot]=key
  return result
}
export function keyStrip(mode:Workspace,slots:string[]){
  // Moving a common key off the first screen must never remove it from the strip.
  return [...new Set([...slots,...original[mode]])]
}
export function keyCaption(key:string){
  if(key.startsWith('Ctrl '))return '^'+key.slice(5)
  if(key.startsWith('Alt '))return 'M-'+key.slice(4)
  return key
}
