// Only the visible page becomes interactive DOM. Line numbers never enter the
// copied text, including when users select a range across page boundaries.
export const pageSize=50
export type LineRange={page:number,anchor?:number,last?:number}

export function startSelection(text:string,match?:number):LineRange {
  const line=text.slice(0,match).split('\n').length-1
  return {page:Math.floor(line/pageSize),anchor:match==null?undefined:line}
}
export function selectLine(range:LineRange,index:number):LineRange {
  if(range.anchor==null||range.last!=null)return {page:range.page,anchor:index}
  return {...range,last:index}
}
export function selectionBounds(range:LineRange){
  const first=range.anchor??-1,last=range.last??first
  return {low:Math.min(first,last),high:Math.max(first,last)}
}
export function lineText(rows:string[],range:LineRange){
  const {low,high}=selectionBounds(range)
  return low<0?'':rows.slice(low,high+1).join('\n')
}
