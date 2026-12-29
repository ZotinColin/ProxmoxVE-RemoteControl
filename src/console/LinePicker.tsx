import {useLayoutEffect,useRef} from 'react'
import {ChevronLeft,ChevronRight} from 'lucide-react'
import {Button} from '../ui'
import {pageSize,selectLine,selectionBounds,type LineRange} from './lines'

type Props={rows:string[],range:LineRange,change:(range:LineRange)=>void,back:()=>void}
export function LinePicker({rows,range,change,back}:Props){
  const list=useRef<HTMLDivElement>(null)
  const {low,high}=selectionBounds(range)
  const {page}=range,offset=page*pageSize
  const pages=Math.ceil(rows.length/pageSize)
  useLayoutEffect(()=>{
    const el=list.current!
    const cursor=el.querySelector('[aria-pressed=true]')
    if(cursor)cursor.scrollIntoView({block:'center'})
    else el.scrollTop=page===pages-1?el.scrollHeight:0
  },[page,pages])
  const prompt=low<0?'点一行选中，再点末行可多选':range.last==null?
    '已选第 '+(low+1)+' 行 · 点末行可多选':
    '已选 '+(low+1)+'–'+(high+1)+' 行 · 再点可重选'
  return <>
    <div className="between">
      <small role="status">{prompt}</small>
      <Button variant="plain" onClick={back}>返回全文</Button>
    </div>
    {pages>1&&<div className="between">
      <Button icon={ChevronLeft} aria-label="上一页" disabled={!page} onClick={()=>change({...range,page:page-1})}/>
      <small>第 {page+1} / {pages} 页</small>
      <Button icon={ChevronRight} aria-label="下一页" disabled={page===pages-1} onClick={()=>change({...range,page:page+1})}/>
    </div>}
    <div className="log line-choices" ref={list} role="group" aria-label="按行选择">
      {rows.slice(offset,offset+pageSize).map((line,i)=>{
        const n=offset+i
        return <button key={n} type="button" aria-pressed={n>=low&&n<=high}
          onClick={()=>change(selectLine(range,n))}><span>{n+1}</span><code dir="ltr">{line||' '}</code></button>
      })}
    </div>
  </>
}
