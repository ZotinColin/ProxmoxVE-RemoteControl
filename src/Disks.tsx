import {useState, type ReactNode} from 'react'
import {
  Activity, Database, FileText, Folder, HardDrive, Layers, Plus, RefreshCw, Server, Settings2, ShieldCheck, Trash2
} from 'lucide-react'
import {bytes, enc, useApp, useQuery, type Params} from './core'
import {Button, Facts, Field, Group, Row, Section, Sheet, State, Status} from './ui'
import {choice, Editor, flag, join, Log, names, Records, Selector, text, yesNo, type Input, type Item} from './infra/shared'
import {CephGuard} from './infra/CephGuard'

const poolTypes:Record<string,string>={zfs:'ZFS',lvm:'LVM',lvmthin:'LVM-Thin',directory:'目录'}
const raidLevels:Record<string,string>={single:'单盘',mirror:'镜像',raid10:'RAID 10',raidz:'RAIDZ',raidz2:'RAIDZ2',raidz3:'RAIDZ3'}
const storageName=(kind:string,pool:Item)=>kind==='directory'?pool.path?.split('/').pop():pool.lv??pool.name
const nodePath=(node:string)=>'/nodes/'+enc(node)

type Close={close:()=>void, reload:()=>void}
function Remove({name,path,node,title,detail,params,after,children}:{
  name:string,path:string,node:string,title:string,detail:string,params?:Params,after:()=>void,children?:ReactNode
}) {
  const {run}=useApp()
  const [prompt,show]=useState(false)
  const [value,set]=useState('')
  if(!prompt)return <Button icon={Trash2} variant="danger" onClick={()=>show(true)}>{title}</Button>
  return <>
    <p className="danger-text">{detail}</p>{children}
    <Field label={'输入 '+name+' 确认'}><input value={value} autoComplete="off" autoCapitalize="none"
      onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} onChange={e=>set(e.target.value)}/></Field>
    <Button variant="danger" disabled={!name||value!==name} onClick={()=>void run({
      title:title+' '+name,detail:node+' · '+detail,danger:true,path,method:'DELETE',params,after
    })}>{title}</Button>
  </>
}

export function Disks({node}:{node:string}) {
  const [kind,show]=useState('zfs')
  return <div className="stack">
    <Selector labels={poolTypes} value={kind} onChange={show}/>
    <LocalPools node={node} kind={kind} key={node+'/'+kind}/>
  </div>
}

function LocalPools({node,kind}:{node:string,kind:string}) {
  const path=nodePath(node)+'/disks/'+kind
  const query=useQuery(path)
  const [selected,pick]=useState<Item>()
  const close=()=>pick(undefined)
  const rows:Item[]=((kind==='lvm'?query.data?.children:query.data)??[]).filter((p:Item)=>storageName(kind,p))
  const title=poolTypes[kind]
  return <>
    <Section title={title} action={<div className="actions">
      <Button icon={Plus} variant="plain" onClick={()=>pick({})}>创建</Button>
      <Button icon={RefreshCw} variant="plain" onClick={query.reload} aria-label={'刷新'+title}/>
    </div>}>
      <State {...query} retry={query.reload} empty={!rows.length}/>
      <Group>{rows.map(pool=>{
        const name=storageName(kind,pool)
        const sub=kind==='directory'?join(pool.device,pool.type):kind==='lvmthin'?join(pool.vg,bytes(pool.used)+' / '+bytes(pool.lv_size)):
          join(bytes(pool.size),'空闲 '+bytes(pool.free))
        return <Row key={pool.vg?pool.vg+'/'+name:name} title={pool.path||name} sub={sub}
          icon={kind==='directory'?Folder:Layers} end={pool.health && <Status value={pool.health}/>} onClick={()=>pick(pool)}/>
      })}</Group>
    </Section>
    {selected && (storageName(kind,selected)?
      <PoolInfo node={node} kind={kind} path={path} pool={selected} close={close} reload={query.reload}/>:
      <DeviceForm node={node} kind={kind} path={path} close={close} reload={query.reload}/>)}
  </>
}

function PoolInfo({node,kind,pool:p,path,close,reload}:Close&{node:string,kind:string,pool:Item,path:string}) {
  const name=storageName(kind,p)
  const target=path+'/'+enc(name)
  const zfs=useQuery(kind==='zfs'?target:'')
  const [cleanup,toggle]=useState(false)
  const result=zfs.data
  const directory=kind==='directory'
  return <Sheet title={name} onClose={close}>
    <div className="stack">
      {kind==='zfs' && <>
        <Facts data={{状态:p.health,容量:bytes(p.size),已用:bytes(p.alloc),空闲:bytes(p.free),碎片率:p.frag,重复数据删除:p.dedup}}/>
        <State {...zfs} retry={zfs.reload}/>
        {result && <>
          <Facts data={{上次扫描:result.scan,错误:result.errors,...result.status&&{详情:result.status},...result.action&&{建议:result.action}}}/>
          <Group>{treeRows(result.children).map((v,i)=><Row key={i} title={join(v.parentName,v.name)} end={v.state}
            sub={v.read!=null?'读 / 写 / 校验错误 '+[v.read,v.write,v.cksum].join(' / '):v.msg}/>)}</Group>
        </>}
      </>}
      {kind==='lvm' && <>
        <Facts data={{卷组:p.name,容量:bytes(p.size),空闲:bytes(p.free)}}/>
        <Section title="物理卷"><Group>{p.children?.map((pv:Item)=>
          <Row key={pv.name} icon={HardDrive} title={pv.name} sub={bytes(pv.size)} end={'空闲 '+bytes(pv.free)}/>)}</Group></Section>
      </>}
      {kind==='lvmthin' && <Facts data={{卷组:p.vg,精简池:p.lv,已用:bytes(p.used)+' / '+bytes(p.lv_size),元数据:bytes(p.metadata_used)+' / '+bytes(p.metadata_size)}}/>}
      {directory && <Facts data={{挂载路径:p.path,设备:p.device,文件系统:p.type,选项:p.options,挂载单元:p.unitfile}}/>}
      <Remove name={name} node={node} path={target} title={directory?'卸载目录':'删除 '+poolTypes[kind]}
        detail={directory?'将卸载文件系统并移除挂载单元。':'存储池及其中的数据将永久删除，请先迁移使用中的卷。'}
        params={{'cleanup-config':cleanup,'volume-group':kind==='lvmthin'?p.vg:undefined}} after={()=>{close();reload()}}>
        <label className="actions"><input type="checkbox" checked={cleanup} onChange={e=>toggle(e.target.checked)}/>同时清理关联存储配置</label>
      </Remove>
    </div>
  </Sheet>
}

function treeRows(children:Item[]=[],parentName?:string):Item[] {
  return children.flatMap(row=>[{...row,parentName},...treeRows(row.children,row.name)])
}

function DeviceForm({node,path,kind,close,reload}:Close&{node:string,path:string,kind:string}) {
  const {run}=useApp()
  const query=useQuery<Item[]>(nodePath(node)+'/disks/list',{type:'unused',skipsmart:1})
  const devices=(query.data||[]).filter(d=>!d.used&&!flag(d.mounted))
  const [selected,select]=useState<string[]>([])
  const [raid,level]=useState('single')
  const osd=kind==='osd', zfs=kind==='zfs'
  const title='创建 '+(osd?'OSD':poolTypes[kind])
  const min:Record<string,number>={single:1,mirror:2,raid10:4,raidz:3,raidz2:4,raidz3:5}
  const enough=selected.length>=min[raid]&&(raid!=='raid10'||selected.length%2===0)
  function changeRaid(value:string) {
    level(value)
    if(value==='single')select(selected.slice(0,1))
  }
  const multi=zfs&&raid!=='single'
  return <Sheet title={title} onClose={close}>
    <form className="stack" onSubmit={e=>{
      e.preventDefault()
      const form=new FormData(e.currentTarget)
      const params:Params={name:form.get('name')?.toString(),add_storage:osd?undefined:form.has('add_storage')}
      if(osd)Object.assign(params,{dev:selected[0],encrypted:form.has('encrypted')})
      else if(zfs)Object.assign(params,{devices:selected.join(','),raidlevel:raid,ashift:form.get('ashift'),compression:form.get('compression')})
      else Object.assign(params,{device:selected[0],filesystem:form.get('filesystem')||undefined})
      void run({title:join(title,params.name),detail:join(node,zfs?raidLevels[raid]:'',selected.join(', '))+'\n将写入所选设备，原有数据可能永久丢失。',
        path,params,danger:true,after:()=>{close();reload()}})
    }}>
      {!osd && <Field label="名称"><input required name="name" autoCapitalize="none" pattern="[a-zA-Z][a-zA-Z0-9_.\-]*"/></Field>}
      {kind==='directory'&&<Field label="文件系统"><select name="filesystem"><option>ext4</option><option>xfs</option></select></Field>}
      {zfs&&<>
        <Field label="RAID 级别" hint={multi?'至少 '+min[raid]+' 块磁盘'+(raid==='raid10'?'，数量为偶数':''):undefined}>
          <select value={raid} onChange={e=>changeRaid(e.target.value)}>{Object.entries(raidLevels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="压缩"><select name="compression">{['on','off','lz4','zstd','gzip','lzjb','zle'].map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="扇区大小指数 (ashift)"><input name="ashift" type="number" required min={9} max={16} defaultValue={12}/></Field>
      </>}
      <Section title="未使用的磁盘">
        <State {...query} retry={query.reload} empty={!devices.length}/>
        {devices.map(d=><label className="row" key={d.devpath}>
          <input type={multi?'checkbox':'radio'} name="devices" checked={selected.includes(d.devpath)}
            onChange={e=>select(!multi?[d.devpath]:e.target.checked?[...selected,d.devpath]:selected.filter(s=>s!==d.devpath))}/>
          <span className="row-copy">{join(d.devpath,bytes(d.size))}<small>{join(d.model,d.serial)}</small></span>
        </label>)}
      </Section>
      <label className="actions"><input type="checkbox" name={osd?'encrypted':'add_storage'} defaultChecked={!osd}/>{osd?'加密 OSD':'同时添加到 PVE 存储'}</label>
      <Button type="submit" variant="primary" disabled={!enough}>{title}</Button>
    </form>
  </Sheet>
}

const daemonLabels:Record<string,string>={mon:'监视器',mgr:'管理器',mds:'元数据服务'}
const cephTabs={status:'概览',osd:'OSD',pool:'存储池',fs:'CephFS',...daemonLabels,flags:'标记',cfg:'配置',log:'日志'}

export function Ceph({node}:{node:string}) {
  const [tab,select]=useState('status')
  const base=nodePath(node)+'/ceph'
  const path=base+'/'+tab
  const mds=useQuery<Item[]>(tab==='fs'?base+'/mds':'',undefined,30000)
  const canCreate=tab!=='fs'||(!mds.error&&mds.data?.some(m=>m.state==='up:standby'))
  return <div className="stack">
    <Selector labels={cephTabs} value={tab} onChange={select}/>
    <div key={path} className="stack">
      {tab==='status'&&<CephStatus node={node} base={base}/>}
      {tab==='osd'&&<Osds node={node} path={path}/>}
      {tab==='pool'&&<Records path={path} title="存储池" create="创建"
        row={(p,open)=><Row title={p.pool_name} icon={Database} onClick={open} end={bytes(p.bytes_used)}
          sub={join(p.crush_rule_name,p.size+' 副本',p.pg_num+' PG')}/>}
        details={(pool,close,reload)=><CephPool node={node} path={path} pool={pool} close={close} reload={reload}/>}/>}
      {tab==='fs'&&!canCreate&&(mds.error||mds.loading?<State {...mds} retry={mds.reload}/>:
        <Row title="创建 CephFS 需要待机 MDS" sub="查看元数据服务" onClick={()=>select('mds')}/>)}
      {(tab==='fs'||daemonLabels[tab])&&<Records path={path} title={daemonLabels[tab]||'CephFS'} create={canCreate?'创建':undefined}
        row={(d,open)=><Row icon={tab==='fs'?Folder:Server} title={d.name} sub={join(d.host,d.addr,d.ceph_version_short,d.data_pool,d.fs_name)} end={d.state} onClick={open}/>}
        details={(item,close,reload)=><Service node={node} kind={tab} item={item} close={close} reload={reload}/>}/>}
      {tab==='flags'&&<Records path="/cluster/ceph/flags" title="集群标记"
        row={(f,open)=><Row icon={ShieldCheck} title={f.name} sub={f.description} end={<Status value={flag(f.value)?'enabled':'disabled'}/>} onClick={open}/>}
        details={(f,close,reload)=><Flag item={f} close={close} reload={reload}/>}/>}
      {tab==='cfg'&&<CephConfig base={base}/>}
      {tab==='log'&&<Log path={path}/>}
    </div>
  </div>
}

function CephStatus({node,base}:{node:string,base:string}) {
  const query=useQuery(base+'/status',undefined,30000)
  const [init,show]=useState(false)
  const d=query.data
  const osd=d?.osdmap?.osdmap??d?.osdmap
  const pg=d?.pgmap
  const checks=Object.entries<Item>(d?.health?.checks||{})
  return <>
    <Section title="集群健康" action={<Button icon={RefreshCw} variant="plain" aria-label="刷新 Ceph" onClick={query.reload}/>}>
      <State error={query.error} loading={!d&&query.loading} retry={query.reload}/>
      {d?.health?<Facts data={{健康:d.health.status,监视器:d.quorum_names?.join(', '),管理器:d.mgrmap?.active_name,
        '在线 OSD':join(osd?.num_up_osds,'共 '+(osd?.num_osds??'—')),'参与 OSD':osd?.num_in_osds,
        '已用 / 总容量':bytes(pg?.bytes_used)+' / '+bytes(pg?.bytes_total),对象:pg?.num_objects,放置组:pg?.num_pgs,
        读取:bytes(pg?.read_bytes_sec)+'/s',写入:bytes(pg?.write_bytes_sec)+'/s'}}/>:null}
    </Section>
    {!!checks.length&&<Group>{checks.map(([k,v])=><Row key={k} title={k} sub={v.summary?.message} end={v.severity}/>)}</Group>}
    {!!pg?.pgs_by_state?.length&&<Group>{pg.pgs_by_state.map((p:Item)=><Row icon={Activity} key={p.state_name} title={p.state_name} end={p.count}/>)}</Group>}
    {!query.loading&&!d?.health && <Button icon={Settings2} onClick={()=>show(true)}>初始化 Ceph</Button>}
    {init&&<Editor title="初始化 Ceph" onClose={()=>show(false)} after={query.reload} submit="初始化"
      request={{path:base+'/init',title:'初始化 Ceph',detail:node+' · 仅适用于已安装 Ceph、尚未初始化的集群。',danger:true}}
      fields={[text('network','公共网络','10.0.0.0/24',true),text('cluster-network','集群网络','10.1.0.0/24'),...replicas]}/>}
  </>
}

const replicas:Input[]=[
  {key:'size',label:'副本数',kind:'number',initial:'3',min:1},
  {key:'min_size',label:'最小副本数',kind:'number',initial:'2',min:1}
]
const pgs:Input={key:'pg_num',label:'放置组数',kind:'number',initial:'128',min:1}
function CephPool({node,path,pool:p,close,reload}:Close&{node:string,path:string,pool:Item}) {
  const name=p.pool_name
  const target=name?path+'/'+enc(name):path
  const fields:Input[]=[
    ...(!name?[text('name','名称','vm-data',true),choice('application','应用',names(['rbd','cephfs','rgw']),'rbd'),
      {...choice('add_storages','同时添加 PVE 存储',yesNo,'0'),when:(v:Item)=>v.application==='rbd'}]:[]),
    ...replicas,pgs,choice('pg_autoscale_mode','自动调整 PG',{on:'开启',off:'关闭',warn:'仅提醒'},'warn'),
    text('crush_rule','CRUSH 规则')
  ]
  return <Editor title={name||'创建 Ceph 存储池'} onClose={close} after={reload} fields={fields}
    source={{...p,crush_rule:p.crush_rule_name}}
    validate={v=>+v.min_size>+v.size?'最小副本数不能大于副本数':undefined}
    request={{title:name?'修改 '+name:'创建 Ceph 存储池',path:target,method:name?'PUT':'POST',detail:node+' · 副本数会影响故障容忍能力。',danger:!!name}}>
    {name&&<>
      <Facts data={{已用:bytes(p.bytes_used),应用:Object.keys(p.application_metadata??{}).join(', '),编号:p.pool}}/>
      <Remove node={node} name={name} path={target} title="删除存储池" detail="该池内的所有对象将永久丢失。" after={()=>{close();reload()}}/>
    </>}
  </Editor>
}

function Service({node,kind,item:d,close,reload}:Close&{node:string,kind:string,item:Item}) {
  const {run}=useApp()
  const fs=kind==='fs'
  const [name,set]=useState(fs?'cephfs':node)
  const host=d.host||node
  const label=daemonLabels[kind]||'CephFS'
  const base=nodePath(host)+'/ceph'
  const target=base+'/'+kind+'/'+enc(d.name||name)
  const done=()=>{close();reload()}
  if(!d.name)return <Editor title={'创建 '+label} onClose={close} after={reload} submit="创建"
    fields={fs?[{...pgs,min:8,required:true},choice('add-storage','同时添加 PVE 存储',yesNo,'1')]:
      kind==='mon'?[text('mon-address','监视器 IP 地址')]:kind==='mds'?[choice('hotstandby','热备',yesNo,'0')]:[]}
    validate={v=>{
      if(fs&&+v.pg_num>32768)return '放置组数不能超过 32768'
      if(kind==='mds'&&!/^[a-zA-Z]([-a-zA-Z0-9]*[a-zA-Z0-9])?$/.test(name))return 'MDS ID 须以字母开头，使用字母、数字或连字符，末尾不能是连字符。'
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name))return '名称格式不正确'
    }}
    request={{path:target,title:'创建 '+label,detail:join(node,name)}}>
    <Field label="名称"><input value={name} required autoCapitalize="none" onChange={e=>set(e.target.value)}/></Field>
  </Editor>
  return <Sheet title={d.name} onClose={close}>
    <div className="stack">
      {fs?<Facts data={{数据池:d.data_pools||d.data_pool,元数据池:d.metadata_pool}}/>:<>
        <Facts data={{主机:host,地址:d.addr,状态:d.state,版本:d.ceph_version,...(kind==='mds'?{文件系统:d.fs_name}:{})}}/>
        <div className="actions">{Object.entries({start:'启动',restart:'重启',stop:'停止'}).map(([op,title])=>
          op==='stop'&&(kind==='mon'||kind==='mds')?<CephGuard key={op} host={host} service={kind} id={d.name} action="stop" after={done}/>:
          <Button key={op} onClick={()=>void run({title:title+' '+kind+'.'+d.name,detail:host+' · 可能影响集群可用性。',
            path:base+'/'+op,params:{service:kind+'.'+d.name},danger:op!=='start',after:done})}>{title}</Button>)}</div>
      </>}
      {kind==='mon'?<CephGuard host={host} service={kind} id={d.name} action="destroy" after={done}/>:
        <Remove name={d.name} node={host} path={target} title={'删除 '+label}
          detail={fs?'删除文件系统将导致数据不可访问。':'将删除该服务实例，可能影响集群可用性。'} after={done}/>}
    </div>
  </Sheet>
}

function Flag({item:f,close,reload}:Close&{item:Item}) {
  const {run}=useApp()
  const title=(flag(f.value)?'取消':'设置')+' '+f.name
  return <Sheet title={f.name} onClose={close}>
    <div className="stack">
      <p>{f.description}</p>
      <Button variant="danger" onClick={()=>void run({title,detail:'影响整个 Ceph 集群。'+f.description,danger:true,
        path:'/cluster/ceph/flags/'+enc(f.name),method:'PUT',params:{value:!flag(f.value)},after:()=>{close();reload()}})}>{title}</Button>
    </div>
  </Sheet>
}

function CephConfig({base}:{base:string}) {
  const [src,set]=useState('cfg/raw')
  const q=useQuery<string>(src==='db'?'':base+'/'+src)
  return <>
    <Selector value={src} onChange={set} labels={{'cfg/raw':'ceph.conf',db:'配置数据库',crush:'CRUSH'}}/>
    {src==='db'?<Records title="配置项" path={base+'/cfg/db'} search="搜索参数"
      row={d=><Row icon={FileText} title={d.name} sub={join(d.section,d.mask)} end={d.value}/>}/>:<>
      <State {...q} retry={q.reload} empty={!q.data}/>
      {typeof q.data==='string'&&<pre className="infra-log panel pad">{q.data}</pre>}
    </>}
  </>
}

function Osds({node,path}:{node:string,path:string}) {
  const q=useQuery(path)
  const [selected,pick]=useState<Item>()
  const close=()=>pick(undefined)
  const items=treeRows(q.data?.root?.children).filter(o=>o.type==='osd'||String(o.name).startsWith('osd.'))
  return <Section title="OSD" action={<div className="actions">
    <Button icon={Plus} variant="plain" onClick={()=>pick({})}>创建</Button>
    <Button icon={RefreshCw} variant="plain" onClick={q.reload} aria-label="刷新 OSD"/>
  </div>}>
    <State {...q} retry={q.reload} empty={!items.length}/>
    <Group>{items.map(o=><Row key={o.id} title={o.name} icon={HardDrive} end={o.status} sub={join(o.parentName,o.device_class,flag(o.in)?'in':'out')} onClick={()=>pick(o)}/>)}</Group>
    {selected&&(selected.id!=null?<OsdInfo osd={selected} node={node} close={close} reload={q.reload}/>:
      <DeviceForm node={node} path={path} kind="osd" close={close} reload={q.reload}/>)}
  </Section>
}

function OsdInfo({osd:o,node,close,reload}:Close&{osd:Item,node:string}) {
  const {run}=useApp()
  const host=o.host||o.parentName||node
  const base=nodePath(host)+'/ceph'
  const path=base+'/osd/'+enc(o.id)
  const q=useQuery(path+'/metadata')
  const action=flag(o.in)?'out':'in'
  const done=()=>{close();reload()}
  return <Sheet title={o.name} onClose={close}>
    <div className="stack">
      <Facts data={{节点:host,状态:o.status,权重:o.reweight,CRUSH:o.crush_weight,设备类型:o.device_class,
        '已用 / 总容量':bytes(o.bytes_used)+' / '+bytes(o.total_space),放置组:o.pgs,提交延迟:o.commit_latency_ms!=null?o.commit_latency_ms+' ms':undefined}}/>
      <State {...q} retry={q.reload}/>
      <Group>{q.data?.devices?.map((d:Item)=><Row title={d.device} key={d.device} sub={join(d.physical_device,d.type)} end={bytes(d.size)}/>)}</Group>
      <div className="actions">
        {Object.entries(o.status==='up'?{restart:'重启',stop:'停止'}:{start:'启动'}).map(([op,title])=>
          op==='stop'?<CephGuard key={op} host={host} service="osd" id={o.id} action="stop" after={done}/>:
          <Button key={op} onClick={()=>void run({title:title+' '+o.name,detail:host+' · 可能影响集群可用性。',
            path:base+'/'+op,params:{service:'osd.'+o.id},danger:op!=='start',after:done})}>{title}</Button>)}
        {[false,true].map(deep=><Button key={+deep} onClick={()=>void run({title:(deep?'深度校验 ':'校验 ')+o.name,detail:deep?host+' · 深度校验期间读写性能可能下降。':host,danger:deep,
          path:path+'/scrub',params:{deep},after:done})}>{deep?'深度校验':'校验'}</Button>)}
        <Button onClick={()=>void run({title:o.name+' 标记为 '+action,detail:host+' · 可能触发数据重新分布。',path:nodePath(node)+'/ceph/osd/'+enc(o.id)+'/'+action,danger:true,after:done})}>
          标记为 {action}</Button>
      </div>
      {o.status==='down'&&<CephGuard host={host} service="osd" id={o.id} action="destroy" inUse={flag(o.in)} after={done}/>}
    </div>
  </Sheet>
}
