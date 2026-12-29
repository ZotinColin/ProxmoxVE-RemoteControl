import {useState} from 'react'
import {ChevronRight,ExternalLink,Server} from 'lucide-react'
import {api,bytes,duration,enc,isGuest,label,native,percent,useApp,useQuery,type Params,type Resource} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {flag,join,Selector,type Item} from './shared'
import {DCOptions} from './DCOptions'
import {decode64,encode64} from './property'

const levels:Item={c:'社区',b:'基础',s:'标准',p:'高级','':'未订阅'}
const sum=(items:Resource[],key:string)=>items.reduce((n,r)=>n+(+r[key]||0),0)
const links=(n:Item)=>Object.fromEntries(Object.entries(n).filter(([k])=>/^(?:ring|link)\d+_addr$/.test(k)).map(([k,v])=>[k.slice(4,-5),v]))
export function Cluster(){
  const {resources,open,permissions:{can}}=useApp()
  const [view,show]=useState('summary')
  const [dialog,set]=useState('')
  const q=useQuery<Item[]>('/cluster/status')
  const cluster=q.data?.find(r=>r.type==='cluster')
  const nodes=q.data?.filter(r=>r.type==='node')??[]
  const current=nodes.find(n=>flag(n.local))?.name
  const configured=useQuery(cluster?'/cluster/config/join':'')
  const all=resources.filter(g=>g.type==='node')
  const tiers=all.map(r=>r.level??nodes.find(n=>n.name===r.node)?.level)
  const stores=[...new Map(resources.filter(g=>g.type==='storage'&&g.status!=='unknown').map(g=>[flag(g.shared)&&g.storage!=='local'?g.storage:g.id,g])).values()]
  const cpus=sum(all,'maxcpu'),used=all.reduce((a,n)=>a+(n.cpu*n.maxcpu||0),0)
  const usage=(list:Resource[],key:string)=>bytes(sum(list,key))+' / '+bytes(sum(list,'max'+key))
  const count=(type:string,status:string)=>resources.filter(r=>r.type===type&&(flag(r.template)?'template':r.status)===status).length
  const tier=tiers.includes('')?'存在未订阅节点':new Set(tiers.filter(Boolean)).size>1?'订阅等级不一致':levels[tiers.find(Boolean)||'unknown']||'未知'
  return <>
    <Selector value={view} onChange={show} labels={{summary:'集群',settings:'选项',support:'帮助与支持'}}/>
    {view==='settings'?<DCOptions/>:view==='support'?<Support node={current}/>:<>
      <State {...q} retry={q.reload}/>
      <Section title={cluster?.name||'独立节点'} action={<Button onClick={()=>set('batch')}>批量操作</Button>}>
        <Facts data={{...cluster&&{仲裁:flag(cluster.quorate)?'正常':'不足',节点:nodes.filter(r=>flag(r.online)).length+' / '+cluster.nodes,配置版本:cluster.version},
          CPU:join(percent(cpus?used/cpus:undefined),cpus+' 核'),内存:usage(all,'mem'),存储:usage(stores,'disk'),订阅:tier}}/>
      </Section>
      <Group>{[['qemu','虚拟机'],['lxc','容器']].map(([t,title])=><Row key={t} title={title} sub={join('运行 '+count(t,'running'),'暂停 '+(count(t,'paused')+count(t,'suspended')),'停止 '+count(t,'stopped'),'模板 '+count(t,'template'))}/>)}</Group>
      <Section title="成员与链路" action={cluster&&configured.data&&<Button onClick={()=>set('info')}>加入信息</Button>}>
        <State {...configured} retry={configured.reload}/>
        <Group>{nodes.map(n=>{
          const r=all.find(r=>r.node===n.name),info=configured.data?.nodelist?.find((s:Item)=>s.name===n.name)
          return <Row key={n.name} icon={Server} title={join(n.name,n.ip)} end={<Status value={flag(n.online)?'online':'offline'}/>}
            sub={<>{join(flag(n.local)?'当前节点':'',levels[r?.level??n.level]||'订阅未知',percent(r?.cpu),duration(r?.uptime))}
              {info&&<><br/>{join('ID '+info.nodeid,'票数 '+info.quorum_votes,...Object.entries(links(info)).map(([k,v])=>'链路 '+k+' · '+v))}</>}</>}
            onClick={r?()=>open({kind:'node',resource:r}):undefined}/>
        })}</Group>
      </Section>
      {!cluster&&q.data&&current&&can('/','Sys.Modify')&&<div className="actions">
        <Button onClick={()=>set('create')}>创建集群</Button>
        <Button onClick={()=>set('join')}>加入集群</Button>
      </div>}
      {dialog==='info'&&configured.data&&<JoinInfo data={configured.data} close={()=>set('')}/>}
      {['create','join'].includes(dialog)&&<ClusterSetup create={dialog==='create'} node={current} close={()=>set('')} after={q.reload}/>}
      {dialog==='batch'&&<Batch clustered={!!cluster} close={()=>set('')}/>}
    </>}
  </>
}

function Support({node}:{node?:string}){
  const {toast}=useApp()
  const q=useQuery('/nodes/'+enc(node||'localhost')+'/subscription')
  const paid=q.data?.status?.toLowerCase()==='active'&&q.data.level!=='c'
  const links:Item={'社区论坛':'https://forum.proxmox.com/','使用手册':'https://pve.proxmox.com/pve-docs/pve-admin-guide.html','缺陷跟踪':'https://bugzilla.proxmox.com/'}
  if(paid)links['订阅支持']='https://my.proxmox.com/'
  return <Section title={join(node,q.data?.productname||levels[q.data?.level])}>
    <State {...q} retry={q.reload}/>
    <Group>{Object.entries(links).map(([title,url])=><Row key={title} icon={ExternalLink} title={title} sub={url}
      onClick={()=>native('openExternal',{url}).catch(e=>toast(e.message))}/>)}</Group>
  </Section>
}

function JoinInfo({data,close}:{data:Item,close:()=>void}){
  const {toast}=useApp()
  const node=data.nodelist?.find((n:Item)=>n.name===data.preferred_node)
  if(!node)return <Sheet title="加入信息" onClose={close}><State error="未找到当前集群成员"/></Sheet>
  const peerLinks=links(node)
  const value=encode64(JSON.stringify({peerLinks,ring_addr:Object.values(peerLinks),ipAddress:node.pve_addr,fingerprint:node.pve_fp,totem:data.totem,pveVersion:data['pve-version']}))
  return <Sheet title="加入信息" onClose={close}><div className="stack">
    <Facts data={{节点:node.name,地址:node.pve_addr,'SHA-256 指纹':node.pve_fp}}/>
    <Field label="加入信息"><textarea rows={6} value={value} readOnly onFocus={e=>e.target.select()}/></Field>
    <Button onClick={async()=>{try{await navigator.clipboard.writeText(value);toast('已复制')}catch{toast('请长按文本复制')}}}>复制加入信息</Button>
  </div></Sheet>
}

function ClusterSetup({node,create,close,after}:{node:string,create:boolean,close:()=>void,after:()=>void}){
  const {run}=useApp()
  const [raw,setRaw]=useState(''),[peer,set]=useState<Item>({}),[error,warn]=useState('')
  const [ids,pick]=useState<number[]>([0])
  const net=useQuery<Item[]>('/nodes/'+enc(node)+'/network')
  const [verified,verify]=useState(false)
  const title=create?'创建集群':'加入集群'
  function parse(){
    try{
      const d=JSON.parse(decode64(raw.trim()))
      if(!d.totem?.cluster_name||!d.ipAddress||!d.fingerprint)throw Error()
      const advertised=Object.values<Item>(d.totem.interface??{}).map(i=>Number(i.linknumber))
      if(advertised.some(n=>!Number.isInteger(n)||n<0||n>7))throw Error()
      pick(advertised.length?advertised:[0]);set(d);warn('');verify(false)
    }catch{warn('无法解析加入信息，请重新复制或手动填写。')}
  }
  function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const val=(k:string)=>String(form.get(k)||'').trim()
    const params:Params=create?{clustername:val('clustername')}:{hostname:val('hostname'),password:String(form.get('password')),fingerprint:val('fingerprint')}
    for(const n of ids)if(val('link'+n))params['link'+n]=val('link'+n)+(create?',priority='+val('priority'+n):'')
    const risk='加入会覆盖本机集群配置并更换证书，当前会话可能断开。请先备份本机配置。'
    void run({title,path:'/cluster/config'+(create?'':'/join'),verify:node,danger:true,detail:create?node+' · '+params.clustername:node+' → '+params.hostname+'。'+risk,
      preflight:async()=>{
        const state=await api<Item[]>('/cluster/status')
        if(state.some(n=>n.type==='cluster'))throw Error('此节点已经加入集群')
        if(!create&&(await api<Resource[]>('/cluster/resources','GET',{type:'vm'})).some(isGuest))throw Error('请先迁出本机所有实例')
      },params,after:()=>{close();after()}})
  }
  return <Sheet title={title+' · '+node} onClose={close}>
    <form className="stack" onSubmit={submit}>
      {create?<Field label="集群名称"><input name="clustername" required/></Field>:<>
        <Field label="加入信息" hint="可粘贴现有集群的加入信息，或在下方手动填写"><textarea rows={3} value={raw} onChange={e=>setRaw(e.target.value)}/></Field>
        <Button disabled={!raw.trim()} onClick={parse}>解析加入信息</Button>
        <State error={error}/>
        {peer.totem&&<Facts data={{集群:peer.totem.cluster_name,版本:peer.pveVersion}}/>}
        <Field label="对端地址"><input required name="hostname" value={peer.ipAddress||''} onChange={e=>{set({...peer,ipAddress:e.target.value});verify(false)}}/></Field>
        <Field label="对端 SHA-256 指纹"><textarea required name="fingerprint" rows={4} value={peer.fingerprint||''} onChange={e=>{set({...peer,fingerprint:e.target.value});verify(false)}}/></Field>
        <label className="actions"><input type="checkbox" required checked={verified} onChange={e=>verify(e.target.checked)}/>已与对端核对地址及指纹</label>
        <Field label="对端 root 密码"><input type="password" autoComplete="off" required name="password"/></Field>
      </>}
      <datalist id="cluster-net">{net.data?.flatMap(n=>[n.address,n.address6]).filter(Boolean).map(ip=><option key={ip}>{ip}</option>)}</datalist>
      <Section title="Corosync 链路">
        {ids.map(n=><div key={n} className="stack panel pad">
          <Field label={'本机链路 '+n} hint={peer.peerLinks?.[n]?'对端 '+peer.peerLinks[n]:'填写本机 IP 或主机名'}>
            <input name={'link'+n} list="cluster-net" required={create||ids.length>1} pattern="[^, ]+"/></Field>
          {create&&<Field label="优先级（数值越小越优先）"><input type="number" name={'priority'+n} required min={0} max={255} defaultValue={n}/></Field>}
          <Button variant="plain" onClick={()=>pick(ids.filter(i=>i!==n))}>移除链路</Button>
        </div>)}
        <div className="actions">{Array.from({length:8},(_,n)=>n).filter(n=>!ids.includes(n)).map(n=><Button key={n} onClick={()=>pick([...ids,n])}>+ {n}</Button>)}</div>
      </Section>
      <Button type="submit" disabled={create&&!ids.length} variant="primary">{title}</Button>
    </form>
  </Sheet>
}

const actions:Record<string,string>={start:'启动',shutdown:'关机',suspend:'挂起',migrate:'迁移'}
function Batch({clustered,close}:{clustered:boolean,close:()=>void}){
  const {run,resources,permissions:{can}}=useApp()
  const [action,set]=useState('start'),[term,find]=useState(''),[filter,narrow]=useState<Item>({})
  const [ids,pick]=useState<string[]>([]),[target,dest]=useState('')
  const guests=resources.filter(g=>isGuest(g)&&!flag(g.template))
  const type=(g:Resource)=>g.type==='qemu'?'虚拟机':'容器'
  const filters:Record<string,(g:Resource)=>string[]>={类型:g=>[type(g)],节点:g=>[g.node],状态:g=>[g.status||'未知'],池:g=>[g.pool||'未分组'],HA:g=>[g.hastate||'未配置'],标签:g=>String(g.tags||'').split(/[;,]/).filter(Boolean)}
  const candidates=guests.filter(g=>g.node!==target&&can('/vms/'+g.vmid,(action==='migrate'?'VM.Migrate':'VM.PowerMgmt'))&&
    (action==='start'?g.status==='stopped':action==='suspend'?g.type==='qemu'&&g.status==='running':action==='shutdown'?g.status==='running':true))
  const rows=candidates.filter(g=>join(g.vmid,label(g),g.node,g.tags,g.pool).toLowerCase().includes(term.toLowerCase())&&
    Object.entries(filters).every(([key,get])=>!filter[key]||get(g).includes(filter[key])))
  const selected=candidates.filter(g=>ids.includes(String(g.vmid)))
  const vms=selected.map(g=>String(g.vmid))
  function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(!vms.length)return
    const data=new FormData(e.currentTarget)
    const params:Params={vms,'max-workers':String(data.get('parallel'))}
    if(action==='shutdown')Object.assign(params,{timeout:Number(data.get('timeout')),'force-stop':data.has('force-stop')})
    if(action==='migrate')Object.assign(params,{target,online:1,'with-local-disks':data.has('local')})
    void run({title:actions[action]+' '+vms.length+' 个实例',danger:action!=='start',detail:join(vms.join('、'),target&&'迁往 '+target,params['force-stop']&&'超时后强制停止'||'',action==='migrate'?'运行中的容器会重启':''),
      path:'/cluster/bulk-action/guest/'+action,params,after:close})
  }
  return <Sheet title="批量操作" onClose={close}>
    <form className="stack" onSubmit={submit}>
      <Selector labels={clustered?actions:{start:'启动',shutdown:'关机',suspend:'挂起'}} value={action} onChange={s=>{pick([]);dest('');set(s)}}/>
      {action==='migrate'&&<><Field label="目标节点"><select value={target} required onChange={e=>{dest(e.target.value);pick([])}}>
        <option value="">请选择</option>{resources.filter(r=>r.type==='node'&&r.status==='online').map(n=><option key={n.node}>{n.node}</option>)}
      </select></Field><label className="actions"><input type="checkbox" name="local" defaultChecked/>迁移本地磁盘</label></>}
      <input type="search" aria-label="搜索实例" placeholder="实例 ID、名称、节点、标签或池" value={term} onChange={e=>find(e.target.value)}/>
      <details className="infra-editor-section"><summary>筛选 · {rows.length} 个匹配</summary><div className="infra-grid">
        {Object.entries(filters).map(([name,get])=><Field key={name} label={name}><select value={filter[name]||''} onChange={e=>narrow({...filter,[name]:e.target.value})}>
          <option value="">全部</option>{[...new Set(guests.flatMap(get))].map(v=><option key={v}>{v}</option>)}
        </select></Field>)}
      </div><Button onClick={()=>narrow({})}>重置筛选</Button></details>
      <div className="actions"><Button onClick={()=>pick([...new Set([...vms,...rows.map(g=>String(g.vmid))])])}>选中匹配项</Button><Button onClick={()=>pick([])}>清空</Button></div>
      <div className="infra-many">{rows.map(g=><label key={g.id} className="actions"><input type="checkbox" checked={ids.includes(String(g.vmid))}
        onChange={e=>pick(e.target.checked?[...ids,String(g.vmid)]:ids.filter(v=>v!==String(g.vmid)))}/>{join(g.vmid,label(g),g.node)}</label>)}</div>
      <small>已选 {vms.length} 项 · {vms.join('、')}</small>
      {action==='shutdown'&&<><Field label="关机超时（秒）"><input type="number" name="timeout" min={0} max={7200} required defaultValue={180}/></Field>
        <label className="actions"><input type="checkbox" name="force-stop"/>超时后强制停止</label></>}
      <Field label="最大并发数"><input key={action} type="number" name="parallel" required min={1} max={64} defaultValue={action==='migrate'?1:4}/></Field>
      <Button icon={ChevronRight} type="submit" variant="primary" disabled={!vms.length}>核对{actions[action]}范围</Button>
    </form>
  </Sheet>
}
