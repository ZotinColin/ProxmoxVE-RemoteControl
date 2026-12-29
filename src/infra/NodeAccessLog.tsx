import {useState} from 'react'
import {ChartColumn,ListFilter,RefreshCw} from 'lucide-react'
import {bytes,timestamp,useQuery,type Params} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State} from '../ui'
import {flag,join,Selector,type Item} from './shared'
import {useLogFeed} from './useLogFeed'
import {validIp} from './nodeConfig'

const statuses:Record<string,string>={success:'成功（< 400）',error:'错误（≥ 400）',client:'客户端错误',server:'服务端错误',code:'指定状态码'}
const defaults={search:'',user:'',exact:false,client:'',path:'',method:'',status:'',code:'',since:'',until:''}
type Filters=typeof defaults
function query(f:Filters):Params{
  const limits:Record<string,Params>={success:{'max-status':399},error:{'min-status':400},client:{'min-status':400,'max-status':499},
    server:{'min-status':500},code:{'min-status':f.code,'max-status':f.code}}
  return {search:f.search.trim()||undefined,'auth-id':f.user.trim()||undefined,'auth-id-exact':f.user&&f.exact?1:undefined,
    client:f.client.trim()||undefined,path:f.path.trim()||undefined,method:f.method||undefined,
    since:f.since?Date.parse(f.since)/1000:undefined,until:f.until?Date.parse(f.until)/1000+59:undefined,...limits[f.status]}
}
export function NodeAccessLog({base}:{base:string}){
  const path=base+'/access-log'
  const [f,apply]=useState(defaults)
  const [detail,select]=useState<Item>(),[edit,show]=useState(false),[report,view]=useState(false)
  const params=query(f)
  const live=!f.since&&!f.until
  const q=useLogFeed(path,params,live)
  function update(value:Filters){apply(value);select(undefined);show(false)}
  return <>
    <div className="actions infra-actions">
      <Button icon={ListFilter} onClick={()=>show(true)}>搜索与筛选</Button>
      <Button icon={ChartColumn} onClick={()=>view(true)}>统计</Button>
      <Button icon={RefreshCw} aria-label="刷新请求" onClick={q.reload}/>
    </div>
    <div className="between">
      <small>{join(live?'实时':join(f.since.replace('T',' '),f.until.replace('T',' ')),f.search,f.user,f.client,f.method,f.path,f.status==='code'?f.code:statuses[f.status])}</small>
      {f!==defaults&&<Button variant="plain" onClick={()=>update(defaults)}>重置</Button>}
    </div>
    {q.warning&&<small className="danger-text">{q.warning}</small>}
    <State loading={q.loading&&!q.rows.length} error={q.error} empty={!q.rows.length} retry={q.reload}/>
    {!!q.rows.length&&<div style={{maxHeight:'60dvh',overflowY:'auto'}} onScroll={e=>{
      const el=e.currentTarget
      if(el.scrollHeight-el.scrollTop-el.clientHeight<100&&!q.loading&&q.more)q.older()
    }}><Group>
      {q.rows.map((r,i)=><Row key={i} title={join(r.method,r.uri||r['request-line'])||'未知请求'}
        sub={join(timestamp(r.time),r['auth-id'],r.client)} end={<span className={r.status>=400?'danger-text':''}>{r.status??'—'}</span>}
        onClick={()=>select(r)}/>)}
    </Group></div>}
    {q.more&&<Button disabled={q.loading} onClick={q.older}>读取更早记录</Button>}
    {edit&&<FilterForm initial={f} update={update} close={()=>show(false)}/>}
    {report&&<Stats path={path+'/stats'} params={params} close={()=>view(false)}/>}
    {detail&&<Sheet title="请求详情" onClose={()=>select(undefined)}><div className="stack">
      <Facts data={{时间:timestamp(detail.time),客户端:detail.client,用户:detail['auth-id'],请求行:detail['request-line']||
        [detail.method,detail.uri,detail['http-version']].filter(Boolean).join(' '),HTTP版本:detail['http-version'],状态码:detail.status,
        响应大小:bytes(detail.size),用户代理:detail['user-agent']}}/>
      <Section title="筛选相同请求"><div className="actions infra-actions">
        {detail.client&&<Button onClick={()=>update({...f,client:detail.client})}>同一客户端</Button>}
        <Button onClick={()=>update({...f,user:detail['auth-id']||'-',exact:true})}>同一用户</Button>
        {detail.uri&&<Button onClick={()=>update({...f,path:detail.uri.split('?')[0]})}>相同路径</Button>}
        <Button onClick={()=>update(defaults)}>清空筛选</Button>
      </div></Section>
    </div></Sheet>}
  </>
}

function FilterForm({initial,update,close}:{initial:Filters,update:(v:Filters)=>void,close:()=>void}){
  const [f,set]=useState(initial)
  const bad=!!f.client&&!validIp(f.client.trim())
  return <Sheet title="访问日志筛选" onClose={close}>
    <form className="stack" onSubmit={e=>{e.preventDefault();update(f)}}>
      <Field label="快速搜索"><input type="search" value={f.search} placeholder="客户端、用户或路径" onChange={e=>set({...f,search:e.target.value})}/></Field>
      <Field label="用户或令牌"><input value={f.user} placeholder="root@pam" onChange={e=>set({...f,user:e.target.value})}/></Field>
      <label className="actions"><input type="checkbox" checked={f.exact} onChange={e=>set({...f,exact:e.target.checked})}/>精确匹配身份</label>
      <Field label="客户端 IP" hint={bad?'请检查 IPv4 或 IPv6 地址':undefined}><input value={f.client} onChange={e=>set({...f,client:e.target.value})}/></Field>
      <Field label="方法"><select value={f.method} onChange={e=>set({...f,method:e.target.value})}>
        <option value="">全部</option>{['GET','POST','PUT','DELETE','HEAD','OPTIONS','PATCH'].map(m=><option key={m}>{m}</option>)}
      </select></Field>
      <Field label="路径包含"><input value={f.path} onChange={e=>set({...f,path:e.target.value})}/></Field>
      <Field label="状态"><select value={f.status} onChange={e=>set({...f,status:e.target.value})}>
        <option value="">全部</option>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></Field>
      {f.status==='code'&&<Field label="状态码"><input type="number" required min={100} max={999} value={f.code} onChange={e=>set({...f,code:e.target.value})}/></Field>}
      <Field label="开始时间"><input type="datetime-local" max={f.until||undefined} value={f.since} onChange={e=>set({...f,since:e.target.value})}/></Field>
      <Field label="结束时间"><input type="datetime-local" min={f.since||undefined} value={f.until} onChange={e=>set({...f,until:e.target.value})}/></Field>
      <Button variant="primary" type="submit" disabled={bad}>应用</Button>
      <Button onClick={()=>update(defaults)}>重置</Button>
    </form>
  </Sheet>
}

function Stats({path,params,close}:{path:string,params:Params,close:()=>void}){
  const q=useQuery(path,params)
  const [group,change]=useState('clients')
  const [index,pick]=useState(0)
  const data=q.data,total=data?.total,h=data?.histogram,ranking=data?.[group]
  const bars:Item[]=h?.counts??[],max=Math.max(1,...bars.map(b=>b.requests))
  const errors=(r:Item)=>join('4xx '+r['client-errors'],'5xx '+r['server-errors'])
  return <Sheet title="请求统计" onClose={close}><div className="stack">
    <State {...q} retry={q.reload}/>
    {data&&<>
      {(!flag(data.complete)||data['dated-copies']?.length>0||data['invalid-lines']>0)&&<div className="danger-text">
        <strong>部分数据未计入</strong>
        {data.gaps?.map((g:Item,i:number)=><p key={i}>{join(g.file,g.reason)}</p>)}
        {!!data['dated-copies']?.length&&<p>按日期轮转的文件 · {data['dated-copies'].join('、')}</p>}
        {!!data['invalid-lines']&&<p>无效记录 · {data['invalid-lines']}</p>}
      </div>}
      {total&&<Facts data={{开始:timestamp(data.since),结束:timestamp(data.until),请求:total.requests,未认证:total.unauthenticated,
        客户端错误:total['client-errors'],服务端错误:total['server-errors']}}/>}
      {!!bars.length&&<Section title="时间分布">
        <div className="panel pad stack">
          <div style={{display:'flex',alignItems:'end',height:100,gap:1}} onPointerMove={e=>{
            if(e.buttons===1){const rect=e.currentTarget.getBoundingClientRect();pick(Math.max(0,Math.min(bars.length-1,Math.floor((e.clientX-rect.left)/rect.width*bars.length))))}
          }}>
            {bars.map((b,i)=><span key={i} onClick={()=>pick(i)} style={{flex:1,minWidth:0,height:Math.max(1,b.requests/max*100)+'%',background:i===index?'var(--brand)':'var(--muted)'}}/>)}
          </div>
          <input type="range" min={0} max={bars.length-1} value={index} aria-label="查看统计时段" onChange={e=>pick(+e.target.value)}/>
          <small>{join(timestamp(h.start+index*h.bucket),bars[index]?.requests+' 次',errors(bars[index]??{}))}</small>
        </div>
      </Section>}
      <Selector value={group} onChange={change} labels={{clients:'客户端','auth-ids':'用户','path-groups':'路径组',statuses:'状态'}}/>
      {flag(ranking?.truncated)&&<small>分组过多，超出的记录计入其他。</small>}
      <Group>{ranking?.rows?.map((r:Item,i:number)=><Row key={i} title={r.key??'未知'} sub={join(errors(r),timestamp(r.last))} end={r.requests+' 次'}/>)}
        {ranking?.others?.requests>0&&<Row title="其他" sub={errors(ranking.others)} end={ranking.others.requests+' 次'}/>}</Group>
    </>}
  </div></Sheet>
}
