import {useId,useState} from 'react'
import {HardDrive,Plus,RefreshCw} from 'lucide-react'
import {api,bytes,enc,percent,useApp,useQuery} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State} from '../ui'
import {flag,join,Log,type Item} from '../infra/shared'
import {CephGuard} from '../infra/CephGuard'
import {Check,nodePath,submit} from '../guest/fields'
import {Choice,Fold,Num} from '../guest/FormParts'
import {cephPath,clusterPath,localVersion,versionLabel,type Events} from './model'
import {Rolling} from './Rolling'
import {Guide} from './Status'

const unused={type:'unused',skipsmart:1,'include-partitions':1}
const journal={...unused,type:'journal_disks'}
const available=(disk:Item)=>!disk.used&&!flag(disk.mounted)
const describe=(disk:Item)=>join(disk.devpath,disk.parent?'分区':'',bytes(disk.size),disk.model,disk.serial)
function Auxiliary({type,devices}:{type:'db'|'wal',devices:Item[]}){
  const [selected,pick]=useState('')
  const label=type.toUpperCase()
  return <>
    <Choice label={label+' 设备'} name={type+'_dev'} onChange={pick}
      choices={{'':type==='db'?'沿用数据盘':'沿用数据盘或 DB 盘',...Object.fromEntries(devices.map(d=>[d.devpath,describe(d)]))}}/>
    {!!selected&&<Num name={type+'_dev_size'} min={type==='db'?1:0.5} max={131072} step={0.01} label={label+' 容量 (GiB)'} placeholder="自动"/>}
  </>
}
function NewOsd({node,close,reload}:Events&{node:string}){
  const {run}=useApp()
  const classId=useId()
  const path=nodePath(node)+'/disks/list'
  const q=useQuery<Item[]>(path,unused)
  const db=useQuery<Item[]>(path,journal)
  const crush=useQuery<string>(cephPath(node)+'/crush')
  const [dev,select]=useState('')
  const devices=(q.data||[]).filter(available)
  const target=devices.find(d=>d.devpath===dev)
  const classes=new Set(['hdd','ssd','nvme'])
  if(typeof crush.data==='string')for(const match of crush.data.matchAll(/^device\s+\d+\s+osd\.\d+\s+class\s+(\S+)/gim))classes.add(match[1])
  const extra=(db.data||[]).filter(d=>d.devpath!==dev)
  return <Sheet title={'创建 OSD · '+node} onClose={close}>
    <form className="stack" onSubmit={submit(v=>{
      if(!target)return
      const params=Object.fromEntries(Object.entries(v).filter(([,val])=>!!val))
      void run({title:'创建 OSD',path:cephPath(node)+'/osd',params,danger:true,verify:dev,
        detail:[node,describe(target),v.db_dev&&'DB · '+v.db_dev,v.wal_dev&&'WAL · '+v.wal_dev,'将写入所选设备，原有数据可能永久丢失。'].filter(Boolean).join('\n'),
        preflight:async()=>{
          const [list,aux]=await Promise.all([api<Item[]>(path,'GET',unused),v.db_dev||v.wal_dev?api<Item[]>(path,'GET',journal):[]])
          const current=list.find(d=>d.devpath===dev&&available(d))
          if(!current||current.serial!==target.serial||current.wwn!==target.wwn||current.size!==target.size)throw new Error('目标磁盘已变化，请重新选择。')
          for(const device of [v.db_dev,v.wal_dev].filter(Boolean)){
            const latest=aux.find(d=>d.devpath===device)
            if(!latest||latest.serial!==extra.find(d=>d.devpath===device)?.serial)throw new Error('DB 或 WAL 设备已变化，请重新选择。')
          }
        },after:()=>{close();reload()}})
    })}>
      <State {...q} retry={q.reload} empty={!devices.length}/>
      <Choice name="dev" label="未使用的磁盘或分区" required onChange={select} choices={{'':'选择设备',...Object.fromEntries(devices.map(d=>[d.devpath,describe(d)]))}}/>
      {target&&<small>{describe(target)}</small>}
      <Check name="encrypted">加密 OSD</Check>
      <Field label="CRUSH 设备类别"><input name="crush-device-class" list={classId} placeholder="自动检测" autoCapitalize="none"/></Field>
      <datalist id={classId}>{[...classes].map(c=><option key={c}>{c}</option>)}</datalist>
      <Fold title="独立 DB 与 WAL 设备">
        <State {...db} retry={db.reload}/>
        <Auxiliary key={dev+'db'} type="db" devices={extra}/><Auxiliary key={dev+'wal'} type="wal" devices={extra}/>
      </Fold>
      <small className="danger-text">Ceph 不支持硬件 RAID 控制器提供的逻辑磁盘。请先确认所选设备可直接访问。</small>
      <Guide anchor="pve_ceph_osds" label="查看 OSD 硬件要求"/>
      <Button disabled={!target} variant="primary" type="submit">核对设备</Button>
    </form>
  </Sheet>
}

type BranchProps={items:Item[],meta?:Item,host?:string,select:(o:Item)=>void}
function Branch({items,host,meta,select}:BranchProps){
  return <>{items.map(b=>{
    const bucket=b.type!=='osd'&&!String(b.name).startsWith('osd.')
    if(bucket)return <details key={b.id??b.name} className="ceph-tree" open>
      <summary>{join(b.name,b.type,b.children?.length)}</summary>
      <Branch items={b.children||[]} host={b.type==='host'?b.name:host} select={select} meta={meta}/>
    </details>
    const node=b.host||host
    const version=b.ceph_version_short||meta?.osd?.find((o:Item)=>String(o.id)===String(b.id))?.ceph_version_short
    const usage=b.total_space?percent(b.bytes_used/b.total_space):undefined
    return <Row key={b.id} icon={HardDrive} title={join(b.name,b.device_class)} end={join(b.status,flag(b.in)?'in':'out')}
      sub={join(usage,versionLabel(meta,node,version),b.osdtype,b.blfsdev,b.dbdev&&'DB '+b.dbdev,b.waldev&&'WAL '+b.waldev)}
      onClick={()=>select({...b,host:node,ceph_version_short:version})}/>
  })}</>
}

export function Osds({node}:{node:string}) {
  const q=useQuery<Item>(cephPath(node)+'/osd',undefined,30000)
  const meta=useQuery<Item>(clusterPath+'/metadata',{scope:'all'},30000)
  const [selected,pick]=useState<Item>()
  const close=()=>pick(undefined)
  const items=q.data?.root?.children||[]
  const reload=()=>{q.reload();meta.reload()}
  return <Section title="OSD" action={<div className="actions">
    <Rolling kind="osd" node={node} reload={reload}/>
    <Button icon={Plus} variant="plain" onClick={()=>pick({})}>创建</Button>
    <Button icon={RefreshCw} variant="plain" onClick={reload} aria-label="刷新 OSD"/>
  </div>}>
    <State loading={!q.data&&q.loading} error={q.error||meta.error} retry={reload} empty={!items.length}/>
    {!!items.length&&<Group><Branch items={items} meta={meta.data} select={pick}/></Group>}
    {selected&&(selected.id!=null?<OsdInfo osd={selected} node={node} meta={meta.data} close={close} reload={reload}/>:
      <NewOsd node={node} close={close} reload={reload}/>)}
  </Section>
}
function Volume({path,devices}:{path:string,devices:Item[]}){
  const [active,set]=useState('')
  const selected=active||devices.find(d=>d.device==='block')?.device||devices[0]?.device
  const q=useQuery<Item>(selected?path+'/lv-info':'',{type:selected})
  const v=q.data
  return <Section title="物理设备与逻辑卷">
    <Group>{devices.map(d=><Row key={d.device} title={join(d.device,d.dev_node)} end={bytes(d.size)} onClick={()=>set(d.device)}
      sub={join(d.physical_device,d.type,flag(d.support_discard)?'支持 Discard':'不支持 Discard')}/>)}</Group>
    <State {...q} retry={q.reload}/>
    {v&&<Facts data={{设备:selected,逻辑卷:v.lv_name,卷组:v.vg_name,路径:v.lv_path,容量:bytes(v.lv_size),UUID:v.lv_uuid,创建时间:v.creation_time}}/>}
  </Section>
}

function OsdInfo({osd:o,node,meta,close,reload}:Events&{osd:Item,node:string,meta?:Item}) {
  const {run}=useApp()
  const host=o.host||node
  const base=cephPath(host),path=base+'/osd/'+enc(o.id)
  const q=useQuery<Item>(path+'/metadata')
  const m=q.data?.osd
  const [logs,setLogs]=useState(false)
  const action=flag(o.in)?'out':'in'
  const done=()=>{close();reload()}
  const ms=(value?:number)=>value!=null?value+' ms':undefined
  return <Sheet title={o.name} onClose={close}>
    <div className="stack">
      <Facts data={{节点:host,状态:join(o.status,flag(o.in)?'in':'out'),运行版本:o.ceph_version_short||m?.version,节点版本:localVersion(meta,host),
        '已用 / 总容量':join(bytes(o.bytes_used),bytes(o.total_space)),使用率:percent(o.total_space?o.bytes_used/o.total_space:undefined),
        'CRUSH 权重':o.crush_weight,reweight:o.reweight,放置组:o.pgs,Apply:ms(o.apply_latency_ms),Commit:ms(o.commit_latency_ms)}}/>
      <State {...q} retry={q.reload}/>
      {m&&<>
        <Facts data={{类型:o.device_class,存储引擎:m.osd_objectstore||o.osdtype,数据目录:m.osd_data,加密:flag(m.encrypted),PID:m.pid,PSS:bytes(m.mem_usage),
          BlueStore:o.blfsdev,DB:o.dbdev,WAL:o.waldev}}/>
        <Fold title="网络与心跳"><Facts data={{客户端:m.front_addr,客户端心跳:m.hb_front_addr,集群:m.back_addr,集群心跳:m.hb_back_addr}}/></Fold>
      </>}
      {!!q.data?.devices?.length&&<Volume path={path} devices={q.data.devices}/>}
      <Button onClick={()=>setLogs(true)}>查看系统日志</Button>
      {logs&&<Sheet title={o.name+' 日志'} onClose={()=>setLogs(false)}><Log path={nodePath(host)+'/syslog'} service={'ceph-osd@'+o.id} ranged/></Sheet>}
      <div className="actions">
        {Object.entries(o.status==='up'?{restart:'重启',stop:'停止'}:{start:'启动'}).map(([op,title])=>
          op==='stop'?<CephGuard key={op} host={host} service="osd" id={o.id} action="stop" after={done}/>:
          <Button key={op} onClick={()=>void run({title:title+' '+o.name,detail:host+' · 可能影响集群可用性。',
            path:base+'/'+op,params:{service:'osd.'+o.id},danger:op!=='start',after:done})}>{title}</Button>)}
        {[false,true].map(deep=><Button key={+deep} onClick={()=>void run({title:(deep?'深度校验 ':'校验 ')+o.name,detail:deep?host+' · 深度校验期间读写性能可能下降。':host,danger:deep,
          path:path+'/scrub',params:{deep},after:done})}>{deep?'深度校验':'校验'}</Button>)}
        <Button onClick={()=>void run({title:o.name+' 标记为 '+action,detail:host+' · 可能触发数据重新分布。',path:cephPath(node)+'/osd/'+enc(o.id)+'/'+action,danger:true,after:done})}>
          标记为 {action}</Button>
      </div>
      {o.status==='down'&&<CephGuard host={host} service="osd" id={o.id} action="destroy" inUse={flag(o.in)} after={done}/>}
    </div>
  </Sheet>
}
