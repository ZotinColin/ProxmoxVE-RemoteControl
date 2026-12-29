import {useEffect,useRef,useState} from 'react'
import {RefreshCw} from 'lucide-react'
import {useQuery} from '../core'
import {Button,State} from '../ui'

type Page={total:number,data:{n:number,t:string}[]}
export function CephLog({path}:{path:string}){
  const [pageSize,resize]=useState(100)
  const [offset,jump]=useState<number>()
  const [keyword,find]=useState('')
  const follow=offset==null
  const count=useQuery<Page>(path,{_withTotal:1,start:0,limit:1},follow?5000:0)
  const total=Number(count.data?.total||0)
  const end=Math.max(0,total-pageSize)
  const start=Math.min(offset??end,end)
  const page=useQuery<Page>(total?path:'',{_withTotal:1,start,limit:pageSize})
  const ref=useRef<HTMLPreElement>(null)
  const rows=(page.data?.data||[]).filter(row=>row.t.toLowerCase().includes(keyword.toLowerCase()))
  useEffect(()=>{
    const log=ref.current
    if(log&&page.data&&follow)log.scrollTop=log.scrollHeight
  },[page.data,follow])
  const refresh=()=>{count.reload();page.reload()}
  return <div className="stack">
    <div className="infra-log-tools">
      <input type="search" value={keyword} onChange={e=>find(e.target.value)} placeholder="过滤当前页" aria-label="过滤当前页日志"/>
      <select aria-label="每页条数" value={pageSize} onChange={e=>resize(Number(e.target.value))}>{[100,300,1000].map(n=><option key={n}>{n}</option>)}</select>
      <label className="guest-check"><input type="checkbox" checked={follow} onChange={e=>jump(e.target.checked?undefined:start)}/>跟随</label>
      <Button icon={RefreshCw} aria-label="刷新日志" onClick={refresh}/>
    </div>
    <State loading={count.loading&&!count.data||page.loading} error={count.error||page.error} retry={refresh} empty={!rows.length}/>
    {total>0&&<>
      <div className="between">
        <Button disabled={!start} onClick={()=>jump(Math.max(0,start-pageSize))}>更早</Button>
        <small>{start+1}–{Math.min(start+pageSize,total)} / {total}</small>
        <Button disabled={start===end} onClick={()=>jump(Math.min(end,start+pageSize))}>更新</Button>
      </div>
      {end>0&&<input aria-label="日志起始位置" type="range" min={0} max={end} value={start} onChange={e=>jump(+e.target.value)}/>}
      <pre className="ceph-log panel pad" ref={ref} onScroll={e=>{
        const el=e.currentTarget
        if(follow&&el.scrollHeight-el.scrollTop-el.clientHeight>48)jump(start)
      }}>{rows.map(r=>r.t).join('\n')}</pre>
    </>}
  </div>
}
