import {useEffect,useState} from 'react'
import {Bell,BellOff,Copy,ExternalLink,RefreshCw} from 'lucide-react'
import {bytes,duration,enc,native,percent,useApp,useCapabilities,useQuery} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Trend} from '../ui'
import {flag,join,Selector,type Item} from '../infra/shared'
import {Check,submit} from '../guest/fields'
import {Setup} from './Setup'
import {clusterPath,compareVersion,daemonLabels,latestVersion,osdCounts,pgLabels,pgSeverity,setupStage,type Events} from './model'

const tips:Record<string,string>={
  AUTH_INSECURE_SERVICE_KEY_TYPE:'请用 Cephx 迁移助手检查服务端密钥。',
  AUTH_INSECURE_SERVICE_TICKETS:'请检查服务票据迁移状态。',
  AUTH_INSECURE_CLIENT_KEY_TYPE:'先检查客户端兼容性，再迁移客户端密钥。',
  AUTH_INSECURE_KEYS_ALLOWED:'请先确认所有客户端已兼容新的密钥格式。',
  AUTH_INSECURE_KEYS_CREATABLE:'请检查是否仍需创建旧格式密钥。',
  AUTH_INSECURE_ROTATING_SERVICE_KEY_TYPE:'请检查服务密钥轮换状态。'
}
export function Guide({anchor,label}:{anchor:string,label:string}){
  const {toast}=useApp()
  return <Button icon={ExternalLink} onClick={()=>void native('openExternal',{url:'https://pve.proxmox.com/pve-docs/pve-admin-guide.html#'+anchor}).catch(e=>toast(e.message))}>{label}</Button>
}
function HealthDetail({code,check,close,reload}:Events&{code:string,check:Item}){
  const {run,toast}=useApp()
  const {can}=useCapabilities()
  const muted=flag(check.muted)
  const lines=[code,check.severity,check.summary?.message||check.summary,...(check.detail||[]).map((d:Item)=>d.message||d)].filter(Boolean).join('\n')
  return <Sheet title="健康检查" onClose={close}>
    <div className="stack">
      <pre className="guest-pre">{lines}</pre>
      <Button icon={Copy} onClick={async()=>{try{await navigator.clipboard.writeText(lines);toast('已复制')}catch{toast('请长按文本复制')}}}>复制详细信息</Button>
      {tips[code]&&<div className="guest-summary">
        <strong>Cephx 密钥迁移</strong>
        <small>{tips[code]} 此检查本身不代表存储不可用或数据已降级。</small>
        <Guide anchor="pveceph_cephx_migration" label="查看官方迁移指南"/>
      </div>}
      {can('/','Sys.Modify')&&<form className="stack" onSubmit={submit(v=>{
        void run({title:(muted?'恢复告警 ':'静默 ')+code,path:clusterPath+'/health-mute/'+enc(code),method:'PUT',
          params:muted?{value:false}:{value:true,ttl:v.ttl||undefined,sticky:!!v.sticky},danger:!muted,
          detail:muted?'恢复此项集群告警。':join(v.ttl||'无截止时间',v.sticky?'情况恶化时仍保持静默':'情况恶化时恢复告警'),after:()=>{close();reload()}})
      })}>
        {muted?<small>当前已静默 · {check.ttl||'无截止时间'}{flag(check.sticky)?' · 持续静默':''}</small>:<>
          <Field label="静默时长" hint="如 2h、1d12h 或 1w，留空不设截止时间"><input name="ttl" defaultValue="2h" pattern="([0-9]+[smhdw])+" autoCapitalize="none"/></Field>
          <Check name="sticky">情况恶化时仍保持静默</Check>
        </>}
        <Button icon={muted?Bell:BellOff} type="submit" variant={muted?'primary':'danger'}>{muted?'恢复告警':'静默此项检查'}</Button>
      </form>}
    </div>
  </Sheet>
}

type Sample={time:number,read:number,write:number,readOps:number,writeOps:number,speed:number}
function Activity({pg,updated}:{pg:Item,updated:number}){
  const [points,append]=useState<Sample[]>([])
  const [metric,set]=useState('speed')
  const read=pg.read_bytes_sec||0,write=pg.write_bytes_sec||0
  const readOps=pg.read_op_per_sec||0,writeOps=pg.write_op_per_sec||0
  const speed=pg.recovering_bytes_per_sec||0
  const remaining=(pg.degraded_objects||0)+(pg.misplaced_objects||0)+(pg.unfound_objects||0)
  const total=pg.misplaced_total||pg.unfound_total||pg.degraded_total
  const ratio=total?Math.max(0,1-remaining/total):undefined
  useEffect(()=>{
    const sample={time:updated/1000,read,write,readOps,writeOps,speed}
    append(p=>p.at(-1)?.time===sample.time?p:[...p.slice(-119),sample])
  },[updated,read,write,readOps,writeOps,speed])
  const bandwidth=(v:number)=>bytes(v)+'/s'
  const ops=metric==='ops'
  return <>
    <Section title="客户端 I/O">
      <div className="panel pad stack">
        <Selector labels={{speed:'吞吐量',ops:'IOPS'}} value={metric} onChange={set}/>
        <div className="guest-usage"><div>读取<strong>{ops?readOps:bandwidth(read)}</strong></div><div>写入<strong>{ops?writeOps:bandwidth(write)}</strong></div></div>
        {points.length>1?<Trend data={points} metric={ops?'readOps':'read'} compare={ops?'writeOps':'write'} format={ops?n=>String(Math.round(n)):bandwidth}/>:<small>等待下一次采样</small>}
      </div>
    </Section>
    {(speed>0||remaining>0)&&<Section title="恢复与再平衡">
      {ratio!=null&&<progress aria-label="恢复进度" className="ceph-progress" max={1} value={ratio}/>}
      <Facts data={{进度:percent(ratio),速度:bandwidth(speed),'待恢复对象':remaining,剩余估计:speed?duration(Math.round(remaining*4194304/speed)):undefined}}/>
      {points.length>1&&<Trend data={points} metric="speed" format={bandwidth}/>}
    </Section>}
  </>
}

function ServiceSummary({meta,status:d}:{meta:Item,status:Item}){
  const newest=latestVersion(meta)
  const stale=(meta.osd||[]).filter((o:Item)=>o.ceph_version_short&&compareVersion(o.ceph_version_short,newest)<0)
  const missing=(meta.osd||[]).filter((o:Item)=>!o.ceph_version_short)
  const ids=(items:Item[])=>items.map(o=>'osd.'+o.id).join('、')
  const state=(kind:string,name:string)=>{
    if(kind==='mon')return d.quorum_names?.includes(name)?'仲裁中':'未参与仲裁'
    if(kind==='mgr')return d.mgrmap?.active_name===name?'活动':d.mgrmap?.standbys?.some((s:Item)=>s.name===name)?'待机':'未知'
    const mds=d.fsmap?.by_rank?.find((s:Item)=>s.name===name)
    return mds?join('#'+mds.rank,mds.status):'待机或离线'
  }
  return <Section title="服务与版本">
    <Group>
      <Row title="集群最新版本" end={newest||'未检测到'}/>
      {Object.entries(daemonLabels).map(([kind,label])=><Row key={kind} title={label} sub={Object.keys(meta[kind]||{}).map(id=>{
        const name=id.split('@')[0]
        return name+' '+state(kind,name)
      }).join('、')||'未检测到'}/>)}
      {stale.length>0&&<Row title="低于集群版本的 OSD" sub={ids(stale)}/>}
      {missing.length>0&&<Row title="缺失版本元数据" sub={ids(missing)}/>}
    </Group>
  </Section>
}

export function CephStatus({node,base}:{node:string,base:string}){
  const [scope,select]=useState(node?'node':'cluster')
  const path=scope==='cluster'?clusterPath:base
  const status=useQuery<Item>(path+'/status',undefined,5000)
  const d=status.data
  const meta=useQuery<Item>(d?.health?clusterPath+'/metadata':'',{scope:'all'},30000)
  const muted=useQuery<Item[]>(d?.health?clusterPath+'/health-mute':'',undefined,30000)
  const [selected,show]=useState('')
  const reload=()=>{status.reload();meta.reload();muted.reload()}
  const checks:Record<string,Item>={...d?.health?.checks}
  for(const m of muted.data||[])checks[m.code]={...m,...checks[m.code],muted:true}
  const pg=d?.pgmap||{},states:Item[]=pg.pgs_by_state||[]
  const counts=osdCounts(d||{})
  const setup=scope==='node'?setupStage(status.error):undefined
  return <>
    {node&&<Selector labels={{node:'当前节点',cluster:'数据中心'}} value={scope} onChange={select}/>}
    <Section title="集群健康" action={<Button icon={RefreshCw} variant="plain" aria-label="刷新 Ceph" onClick={reload}/>}>
      <State error={setup?'':status.error} loading={!d&&status.loading} retry={reload} empty={!setup&&!d?.health}/>
      {setup&&<Setup node={node} stage={setup} reload={reload}/>}
      {d?.health&&<Facts data={{健康:d.health.status,监视器:d.quorum_names?.join(', '),管理器:d.mgrmap?.active_name,
        '已用 / 总容量':bytes(pg.bytes_used)+' / '+bytes(pg.bytes_total),对象:pg.num_objects,放置组:pg.num_pgs}}/>}
    </Section>
    {!!Object.keys(checks).length&&<Group>{Object.entries(checks).map(([code,c])=><Row key={code} title={code}
      sub={c.summary?.message||c.summary} icon={c.muted?BellOff:Bell} end={c.muted?'已静默':c.severity} onClick={()=>show(code)}/>)}</Group>}
    {selected&&checks[selected]&&<HealthDetail code={selected} check={checks[selected]} reload={reload} close={()=>show('')}/>}
    {d?.health&&<>
      <Activity pg={pg} updated={status.updated}/>
      <State error={meta.error} retry={meta.reload}/>
      {meta.data&&<ServiceSummary meta={meta.data} status={d}/>}
      <Section title="OSD 分布">
        <Facts data={{'在线 · in':counts.upIn,'在线 · out':counts.upOut,'离线 · in':counts.downIn,'离线 · out':counts.downOut}}/>
      </Section>
      {!!states.length&&<Section title="放置组">
        <Group>{pgLabels.map((label,i)=>{
          const group=states.filter(p=>pgSeverity(p.state_name)===i)
          return group.length?<Row key={i} title={label} end={group.reduce((n,p)=>n+p.count,0)}
            sub={group.map(p=>p.state_name+' × '+p.count).join('、')}/>:null
        })}</Group>
      </Section>}
    </>}
  </>
}
