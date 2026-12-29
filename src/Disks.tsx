import {useState, type ReactNode} from 'react'
import {
  Activity, Database, FileText, Folder, HardDrive, Layers, Plus, RefreshCw, Server, Settings2, ShieldCheck, Trash2
} from 'lucide-react'
import {bytes, enc, percent, useApp, useQuery, type Params} from './core'
import {Button, Facts, Field, Group, Row, Section, Sheet, State, Status} from './ui'
import {choice, Editor, flag, join, Log, names, Records, Selector, text, yesNo, type Input, type Item} from './infra/shared'


const poolTypes:Record<string,string>={zfs:'ZFS',lvm:'LVM',lvmthin:'LVM-Thin',directory:'目录'}
const raidLevels:Record<string,string>={single:'单盘',mirror:'镜像',raid10:'RAID 10',raidz:'RAIDZ',raidz2:'RAIDZ2',raidz3:'RAIDZ3',draid:'dRAID',draid2:'dRAID2',draid3:'dRAID3'}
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
  const [wipe,erase]=useState(false)
  const result=zfs.data
  const directory=kind==='directory'
  return <Sheet title={name} onClose={close}>
    <div className="stack">
      {kind==='zfs' && <>
        <Facts data={{状态:p.health,容量:bytes(p.size),已用:bytes(p.alloc),空闲:bytes(p.free),碎片率:p.frag,重复数据删除:p.dedup}}/>
        <State {...zfs} retry={zfs.reload}/>
        {result && <>
          <Facts data={{上次扫描:result.scan,错误:result.errors,...result.status&&{详情:result.status},...result.action&&{建议:result.action}}}/>
          <ZfsTree rows={result.children}/>
        </>}
      </>}
      {kind==='lvm' && <>
        <Facts data={{卷组:p.name,逻辑卷:p.lvcount,已分配:percent((p.size-p.free)/p.size),容量:bytes(p.size),空闲:bytes(p.free)}}/>
        <Section title="物理卷"><Group>{p.children?.map((pv:Item)=>
          <Row key={pv.name} icon={HardDrive} title={pv.name} sub={join(bytes(pv.size),percent((pv.size-pv.free)/pv.size))} end={'空闲 '+bytes(pv.free)}/>)}</Group></Section>
      </>}
      {kind==='lvmthin' && <><Facts data={{卷组:p.vg,精简池:p.lv,已用:bytes(p.used)+' / '+bytes(p.lv_size),元数据:bytes(p.metadata_used)+' / '+bytes(p.metadata_size)}}/>
        <Usage title="数据" value={p.used/p.lv_size}/><Usage title="元数据" value={p.metadata_used/p.metadata_size}/>
      </>}
      {directory && <Facts data={{挂载路径:p.path,设备:p.device,文件系统:p.type,选项:p.options,挂载单元:p.unitfile}}/>}
      <Remove name={kind==='lvmthin'?p.vg+'/'+name:name} node={node} path={target} title={directory?'卸载目录':'删除 '+poolTypes[kind]}
        detail={directory?'将卸载文件系统并移除挂载单元。':'存储池及其中的数据将永久删除，请先迁移使用中的卷。'}
        params={{'cleanup-config':cleanup,'cleanup-disks':wipe,'volume-group':kind==='lvmthin'?p.vg:undefined}} after={()=>{close();reload()}}>
        <label className="actions"><input type="checkbox" checked={cleanup} onChange={e=>toggle(e.target.checked)}/>同时清理关联存储配置</label>
        <label className="actions"><input type="checkbox" checked={wipe} onChange={e=>erase(e.target.checked)}/>清理设备上的磁盘标签及残留数据</label>
      </Remove>
    </div>
  </Sheet>
}

function Usage({title,value}:{title:string,value:number}){
  return <div className="between"><span>{title}</span><progress max={1} value={Number.isFinite(value)?value:0}/>{percent(value)}</div>
}
function ZfsTree({rows=[]}:{rows:Item[]}){
  return <div className="stack">{rows.map((v,i)=>{
    const text=join(v.name,v.state,v.msg,v.read!=null?'读 / 写 / 校验错误 '+[v.read,v.write,v.cksum].join(' / '):null)
    return v.children?.length?<details key={i} open><summary>{text}</summary><div style={{paddingLeft:14}}><ZfsTree rows={v.children}/></div></details>:<span key={i}>{text}</span>
  })}</div>
}

function DeviceForm({node,path,kind,close,reload}:Close&{node:string,path:string,kind:string}) {
  const {run}=useApp()
  const query=useQuery<Item[]>(nodePath(node)+'/disks/list',{type:'unused',skipsmart:1,'include-partitions':1})
  const devices=(query.data||[]).flatMap(d=>d.partitions?.length?d.partitions:[d]).filter(d=>(!d.used||d.used==='unused')&&!flag(d.mounted))
  const [selected,select]=useState<string[]>([])
  const [raid,level]=useState('single')
  const zfs=kind==='zfs',draid=raid.startsWith('draid')
  const [data,setData]=useState(1),[spares,setSpares]=useState(0)
  const [name,rename]=useState('')
  const reserved=zfs&&(/^(mirror|raidz|draid|spare)/.test(name)||name==='log')
  const title='创建 '+poolTypes[kind]
  const min:Record<string,number>={single:1,mirror:2,raid10:4,raidz:3,raidz2:4,raidz3:5,draid:data+spares+1,draid2:data+spares+2,draid3:data+spares+3}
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
      const params:Params={name:form.get('name')?.toString(),add_storage:form.has('add_storage')}
      if(zfs)Object.assign(params,{devices:selected.join(','),'draid-config':draid?'data='+data+',spares='+spares:undefined,raidlevel:raid,ashift:form.get('ashift'),compression:form.get('compression')})
      else Object.assign(params,{device:selected[0],filesystem:form.get('filesystem')||undefined})
      void run({title:join(title,params.name),detail:join(node,zfs?raidLevels[raid]:'',selected.join(', '))+'\n将写入所选设备，原有数据可能永久丢失。',
        path,params,danger:true,after:()=>{close();reload()}})
    }}>
      <Field label="名称" hint={reserved?'ZFS 保留名称，请更换':undefined}><input required name="name" value={name} onChange={e=>rename(e.target.value)} maxLength={zfs?128:undefined} autoCapitalize="none" pattern="[a-zA-Z][a-zA-Z0-9_.\-]*"/></Field>
      {kind==='directory'&&<Field label="文件系统"><select name="filesystem"><option>ext4</option><option>xfs</option></select></Field>}
      {zfs&&<>
        <Field label="RAID 级别" hint={multi?'至少 '+min[raid]+' 块磁盘'+(raid==='raid10'?'，数量为偶数':''):undefined}>
          <select value={raid} onChange={e=>changeRaid(e.target.value)}>{Object.entries(raidLevels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
        </Field>
        {draid&&<>
          <Field label="每组数据设备数量"><input type="number" min={1} required value={data||''} onChange={e=>setData(+e.target.value)}/></Field>
          <Field label="分布式热备数量"><input type="number" min={0} required value={spares} onChange={e=>setSpares(+e.target.value)}/></Field>
        </>}
        <small className="danger-text">不建议在硬件 RAID 上创建 ZFS。请使用直通模式，让 ZFS 直接管理物理磁盘。</small>
        <Field label="压缩"><select name="compression">{['on','off','lz4','zstd','gzip','lzjb','zle'].map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="扇区大小指数 (ashift)"><input name="ashift" type="number" required min={9} max={16} defaultValue={12}/></Field>
      </>}
      <Section title="未使用的磁盘和分区">
        <State {...query} retry={query.reload} empty={!devices.length}/>
        {devices.map(d=><label className="row" key={d.devpath}>
          <input type={multi?'checkbox':'radio'} name="devices" checked={selected.includes(d.devpath)}
            onChange={e=>select(!multi?[d.devpath]:e.target.checked?[...selected,d.devpath]:selected.filter(s=>s!==d.devpath))}/>
          <span className="row-copy">{join(d.devpath,bytes(d.size))}<small>{join(d.model,d.serial)}</small></span>
        </label>)}
      </Section>
      {multi&&selected.length>1&&<Section title="设备顺序"><Group>{selected.map((device,index)=><Row key={device} title={device}
        end={<select aria-label={device+' 顺序'} value={index} onChange={e=>{
          const next=selected.slice()
          next.splice(index,1)
          next.splice(+e.target.value,0,device)
          select(next)
        }}>{selected.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select>}/>)}</Group></Section>}
      <label className="actions"><input type="checkbox" name="add_storage" defaultChecked/>同时添加到 PVE 存储</label>
      <Button type="submit" variant="primary" disabled={!enough||reserved}>{title}</Button>
    </form>
  </Sheet>
}
