import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,CaseSensitive,Copy,Download,RefreshCw} from 'lucide-react'
import {native,useApp} from '../core'
import {Button,Sheet,Tabs} from '../ui'
import {copyConsoleText} from './Controls'
import {searchText} from './terminal'

type Props={read:()=>string,close:()=>void,insert?:(s:string)=>void,previous?:string,started?:boolean}
export function Output({read,close,insert,previous='',started=true}:Props){
  const {demo}=useApp()
  const [before,prior]=useState(!!previous&&!started)
  const [text,capture]=useState(()=>before?previous:read())
  const [query,search]=useState(''),[sensitive,exact]=useState(false)
  const [index,navigate]=useState(0),[message,report]=useState(''),[selected,select]=useState('')
  const [saving,save]=useState(false)
  const mark=useRef<HTMLElement>(null),area=useRef<HTMLPreElement>(null)
  const hits=useMemo(()=>searchText(text,query,sensitive),[query,text,sensitive])
  const current=hits.length?index%hits.length:0
  const pos=hits[current]
  useEffect(()=>{
    if(mark.current)mark.current.scrollIntoView({block:'center'})
    else if(!query&&area.current)area.current.scrollTop=area.current.scrollHeight
  },[text,query,current,sensitive])
  useEffect(()=>{
    const detect=()=>{
      const s=document.getSelection()
      if(s&&s.anchorNode&&area.current?.contains(s.anchorNode))select(s.toString())
    }
    document.addEventListener('selectionchange',detect)
    return ()=>document.removeEventListener('selectionchange',detect)
  },[])
  function reset(){
    select('');report('');navigate(0)
  }
  async function copy(){
    try{await copyConsoleText(selected||text);report(selected?'已复制选区':'已复制全部内容')}
    catch(e){report((e as Error).message||'请长按文本复制')}
  }
  async function exportLog(){
    save(true)
    try{await native('saveText',{filename:'console-'+Date.now()+'.txt',text:selected||text});report('已保存')}
    catch(e){report((e as Error).message)}
    finally{save(false)}
  }
  return <Sheet title="回看输出" onClose={close} footer={<>
    <Button icon={Copy} disabled={!text} onClick={copy}>{selected?'复制选区':'复制全文'}</Button>
    {insert&&selected&&<Button onClick={()=>insert(selected)}>送到编辑器</Button>}
    {!demo&&<Button icon={Download} aria-label="导出文本" disabled={saving||!text} onClick={exportLog}/>}
  </>}>
    <div className="output-search">
      {!!previous&&<Tabs value={before?'previous':'current'} items={[
        {value:'current',label:'本次连接'},{value:'previous',label:'断线前输出'}
      ]} onChange={v=>{prior(v==='previous');capture(v==='previous'?previous:read());reset()}}/>}
      <div className="remote-bar">
        <input type="search" aria-label="搜索输出" placeholder="搜索输出" enterKeyHint="search" value={query} autoCapitalize="off" autoComplete="off" spellCheck={false}
          onChange={e=>{search(e.target.value);reset()}} onKeyDown={e=>{if(e.key==='Enter'){navigate(current+1);e.currentTarget.blur()}}}/>
        <Button icon={CaseSensitive} aria-label="区分大小写" aria-pressed={sensitive} variant={sensitive?'soft':'plain'} onClick={()=>{exact(!sensitive);reset()}}/>
        <Button icon={ArrowUp} variant="plain" aria-label="上一处" disabled={!hits.length} onClick={()=>navigate((current+hits.length-1)%hits.length)}/>
        <Button icon={ArrowDown} variant="plain" aria-label="下一处" disabled={!hits.length} onClick={()=>navigate(current+1)}/>
      </div>
      <div className="between">
        <small role="status">{query?(hits.length?current+1+' / '+hits.length:'没有匹配结果'):selected?'已选 '+selected.length+' 个字符':'长按选择文本'}</small>
        {message&&<small role="status">{message}</small>}
        {before?<small>最多保留末尾 400 行</small>:
          <Button variant="plain" icon={RefreshCw} aria-label="刷新输出快照" onClick={()=>{capture(read());reset()}}/>}
      </div>
      <pre className="log" ref={area}>{pos==null?text||'暂无输出':<>{text.slice(0,pos)}<mark ref={mark}>{text.slice(pos,pos+query.length)}</mark>{text.slice(pos+query.length)}</>}</pre>
    </div>
  </Sheet>
}
