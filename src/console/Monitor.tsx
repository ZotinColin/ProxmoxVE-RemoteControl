import {useEffect,useRef,useState} from 'react'
import {History,ScrollText,Send,Terminal} from 'lucide-react'
import {api,useApp} from '../core'
import {Button,Group,Row,Sheet} from '../ui'
import {Output} from './Output'

const common:Record<string,string>={
  'info status':'运行状态','info cpus':'处理器','info block':'磁盘设备','info network':'网络设备',
  'info pci':'PCI 设备','info usb':'USB 设备','info snapshots':'快照','info migrate':'迁移进度',
  'info version':'QEMU 版本','help':'列出命令'
}
export function Monitor({base}:{base:string}){
  const {demo,permissions:{can}}=useApp()
  const [lines,append]=useState<string[]>([]),[text,edit]=useState(''),[busy,start]=useState(false)
  const [panel,show]=useState(''),[history,remember]=useState<string[]>([]),[index,pick]=useState(-1)
  const output=useRef<HTMLPreElement>(null),input=useRef<HTMLInputElement>(null)
  const path='/vms/'+base.split('/').at(-1)
  const command=text.trim()
  const query=/^(?:help|info|\?)(?:\s|$)/.test(command)
  const permitted=can(path,'Sys.Modify')||can(path,'Sys.Audit')&&query
  const enabled=!busy&&!!command&&permitted&&!demo
  const close=()=>show('')
  function fill(s:string){
    edit(s);pick(-1);close()
    requestAnimationFrame(()=>input.current?.focus())
  }
  useEffect(()=>{if(output.current)output.current.scrollTop=output.current.scrollHeight},[lines])
  async function submit(){
    if(!enabled)return
    close();start(true);edit('');pick(-1)
    remember(items=>[command,...items.filter(q=>q!==command)].slice(0,32))
    append(v=>[...v,'(qemu) '+command])
    try{const body=await api(base+'/monitor','POST',{command});append(v=>[...v,String(body)].slice(-100))}
    catch(e){append(v=>[...v,(e as Error).message])}finally{start(false)}
  }
  return <>
    <pre ref={output} className="log remote-output">{lines.join('\n')||'QEMU Monitor\n(qemu) '}</pre>
    <div className="remote-bar monitor-tools">
      <Button icon={Terminal} onClick={()=>show('common')}>常用查询</Button>
      <Button icon={History} disabled={!history.length} onClick={()=>show('history')}>历史</Button>
      <Button icon={ScrollText} disabled={!lines.length} onClick={()=>show('out')}>回看</Button>
    </div>
    {demo?<small>演示模式只能预填命令。</small>:!permitted&&<small>仅允许查询，输入 info 或 help</small>}
    <form className="remote-bar monitor-input" onSubmit={e=>{e.preventDefault();if(enabled){if(query)void submit();else show('confirm')}}}>
      <input ref={input} placeholder="输入 QEMU 命令" aria-label="QEMU 命令" autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false} value={text}
        onChange={e=>{edit(e.target.value);pick(-1)}} onKeyDown={e=>{
          if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return
          e.preventDefault()
          const next=Math.min(history.length-1,Math.max(-1,index+(e.key==='ArrowUp'?1:-1)))
          pick(next);edit(history[next]||'')
        }}/>
      <Button type="submit" variant="primary" icon={Send} disabled={!enabled} aria-label="执行命令"/>
    </form>
    {panel==='out'&&<Output read={()=>lines.join('\n')} close={close}/>}
    {panel==='common'&&<Sheet title="常用查询" onClose={close}><Group>
      {Object.entries(common).map(([s,label])=><Row key={s} title={label} sub={s} onClick={()=>fill(s)}/>)}
    </Group></Sheet>}
    {panel==='history'&&<Sheet title="本次会话" onClose={close}>
      <Group>{history.map(s=><Row key={s} title={<code>{s}</code>} onClick={()=>fill(s)}/>)}</Group>
    </Sheet>}
    {panel==='confirm'&&<Sheet title={'执行 QEMU 命令 · '+path.split('/').at(-1)} onClose={close} footer={<>
      <Button onClick={close}>取消</Button><Button variant="danger" disabled={!enabled} onClick={submit}>确认执行</Button></>}>
      <pre className="log">{command}</pre></Sheet>}
  </>
}
