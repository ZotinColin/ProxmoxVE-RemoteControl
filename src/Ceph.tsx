import {useState} from 'react'
import {FileText,Folder,RefreshCw,Server,Trash2} from 'lucide-react'
import {api,enc,useApp,useQuery,type Params} from './core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State} from './ui'
import {choice,Editor,flag,join,Log,Records,Selector,text,yesNo,type Item} from './infra/shared'
import {CephGuard} from './infra/CephGuard'
import {nodePath} from './guest/fields'
import {CephStatus} from './ceph/Status'
import {Osds} from './ceph/Osds'
import {Pools} from './ceph/Pools'
import {Rolling} from './ceph/Rolling'
import {CephLog} from './ceph/Log'
import {cephPath,clusterPath,daemonLabels,latestVersion,localVersion,versionLabel,type Events} from './ceph/model'
import './ceph/ceph.css'

const cephTabs={status:'概览',osd:'OSD',pool:'存储池',fs:'CephFS',...daemonLabels,flags:'标记',cfg:'配置',log:'日志'}

export function Ceph({node}:{node:string}) {
  const [tab,select]=useState('status')
  const base=cephPath(node)
  const path=base+'/'+tab
  const mds=useQuery<Item[]>(tab==='fs'?base+'/mds':'',undefined,30000)
  const canCreate=tab!=='fs'||(!mds.error&&mds.data?.some(m=>m.state==='up:standby'))
  const versions=useQuery<Item>(daemonLabels[tab]?clusterPath+'/metadata':'',{scope:'versions'},30000)
  if(!node)return <div className="stack"><CephStatus node="" base={clusterPath}/></div>
  return <div className="stack">
    <Selector labels={cephTabs} value={tab} onChange={select}/>
    <div key={path} className="stack">
      {tab==='status'&&<CephStatus node={node} base={base}/>}
      {tab==='osd'&&<Osds node={node}/>}
      {tab==='pool'&&<Pools node={node}/>}
      {tab==='fs'&&!canCreate&&(mds.error||mds.loading?<State {...mds} retry={mds.reload}/>:
        <Row title="创建 CephFS 需要待机 MDS" sub="查看元数据服务" onClick={()=>select('mds')}/>)}
      {(tab==='fs'||daemonLabels[tab])&&<Records path={path} title={daemonLabels[tab]||'CephFS'} create={canCreate?'创建':undefined}
        action={reload=>tab!=='fs'&&<Rolling kind={tab} node={node} reload={reload}/>}
        row={(d,open)=><Row icon={tab==='fs'?Folder:Server} title={d.name} end={d.state}
          sub={tab==='fs'?join(d.data_pool,d.metadata_pool):join(d.host,d.addr,tab==='mon'?(flag(d.quorum)?'仲裁中':'未参与仲裁'):'',
            versionLabel(versions.data,d.host,d.ceph_version_short),d.fs_name)} onClick={open}/>}
        details={(item,close,reload)=><Service node={node} kind={tab} item={item} meta={versions.data} close={close} reload={reload}/>}/>}
      {tab==='flags'&&<Flags/>}
      {tab==='cfg'&&<CephConfig base={base}/>}
      {tab==='log'&&<CephLog path={path}/>}
    </div>
  </div>
}

function Service({node,kind,item:d,meta,close,reload}:Events&{node:string,kind:string,item:Item,meta?:Item}) {
  const {run}=useApp()
  const fs=kind==='fs'
  const [name,set]=useState(fs?'cephfs':node)
  const [logs,showLogs]=useState(false)
  const host=d.host||node
  const label=daemonLabels[kind]||'CephFS'
  const base=cephPath(host)
  const target=base+'/'+kind+'/'+enc(d.name||name)
  const done=()=>{close();reload()}
  if(!d.name)return <Editor title={'创建 '+label+' · '+host} onClose={close} after={reload} submit="创建"
    fields={fs?[{key:'pg_num',label:'放置组数',kind:'number',initial:'128',min:8,max:32768,required:true},choice('add-storage','同时添加 PVE 存储',yesNo,'1')]:
      kind==='mon'?[text('mon-address','监视器 IP 地址')]:kind==='mds'?[choice('hotstandby','热备',yesNo,'0')]:[]}
    validate={()=>{
      if(kind==='mds'&&!/^[a-zA-Z]([-a-zA-Z0-9]*[a-zA-Z0-9])?$/.test(name))return 'MDS ID 须以字母开头，使用字母、数字或连字符，末尾不能是连字符。'
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name))return '名称格式不正确'
    }}
    request={{path:target,title:'创建 '+label,detail:join(node,name),preflight:fs?async()=>{
      const list=await api<Item[]>(base+'/mds')
      if(!list.some(m=>m.state==='up:standby'))throw new Error('没有待机 MDS，请先创建元数据服务。')
    }:undefined}}>
    <Field label="名称"><input value={name} required autoCapitalize="none" onChange={e=>set(e.target.value)}/></Field>
  </Editor>
  return <Sheet title={d.name} onClose={close}>
    <div className="stack">
      {fs?<Facts data={{数据池:d.data_pools||d.data_pool,元数据池:d.metadata_pool}}/>:<>
        <Facts data={{主机:d.host,地址:d.addr,状态:d.state,运行版本:d.ceph_version_short||d.ceph_version,节点版本:localVersion(meta,d.host),集群最新:latestVersion(meta),
          ...(kind==='mon'?{参与仲裁:flag(d.quorum)}:{}),...(kind==='mds'?{文件系统:d.fs_name}:{})}}/>
        {!d.host?<p>无法确定服务所在节点。</p>:<>
          <Button onClick={()=>showLogs(true)}>查看系统日志</Button>
          {logs&&<Sheet title={d.name+' 日志'} onClose={()=>showLogs(false)}><Log path={nodePath(host)+'/syslog'} service={'ceph-'+kind+'@'+d.name} ranged/></Sheet>}
          <div className="actions">{Object.entries({start:'启动',restart:'重启',stop:'停止'}).map(([op,title])=>
            op==='stop'&&(kind==='mon'||kind==='mds')?<CephGuard key={op} host={host} service={kind} id={d.name} action="stop" after={done}/>:
            <Button key={op} onClick={()=>void run({title:title+' '+kind+'.'+d.name,detail:host+' · 可能影响集群可用性。',
              path:base+'/'+op,params:{service:kind+'.'+d.name},danger:op!=='start',after:done})}>{title}</Button>)}</div>
        </>}
      </>}
      {(fs||d.host)&&(kind==='mon'?<CephGuard host={host} service={kind} id={d.name} action="destroy" after={done}/>:
        <Button variant="danger" icon={Trash2} onClick={()=>void run({title:'删除 '+label+' '+d.name,path:target,method:'DELETE',verify:d.name,danger:true,
          detail:fs?'删除文件系统将导致数据不可访问。':host+' · 将删除该服务实例，可能影响集群可用性。',after:done})}>删除{label}</Button>)}
    </div>
  </Sheet>
}

function Flags(){
  const {run}=useApp()
  const path=clusterPath+'/flags'
  const q=useQuery<Item[]>(path)
  const [overrides,edit]=useState<Record<string,boolean>>({})
  const changes=(q.data||[]).filter(f=>f.name in overrides&&flag(f.value)!==overrides[f.name])
  const apply=()=>{
    const params:Params=Object.fromEntries(changes.map(f=>[f.name,overrides[f.name]]))
    void run({title:'修改集群标记',detail:changes.map(f=>join(f.name,overrides[f.name]?'启用':'取消',f.description)).join('\n'),
      danger:true,path,method:'PUT',params,after:()=>{edit({});q.reload()}})
  }
  return <Section title="集群标记" action={<Button variant="plain" icon={RefreshCw} onClick={q.reload}>刷新</Button>}>
    <div className="stack">
      <State {...q} retry={q.reload} empty={!q.data?.length}/>
      <Group>{q.data?.map(f=><label key={f.name} className="row">
        <span className="row-copy">{f.name}<small>{f.description}</small></span>
        <input type="checkbox" checked={overrides[f.name]??flag(f.value)} onChange={e=>edit({...overrides,[f.name]:e.target.checked})}/>
      </label>)}</Group>
      {!!changes.length&&<div className="actions"><Button onClick={()=>edit({})}>重置</Button>
        <Button variant="danger" onClick={apply}>应用 {changes.length} 项更改</Button></div>}
    </div>
  </Section>
}

function CephConfig({base}:{base:string}) {
  const [src,set]=useState('cfg/raw')
  const q=useQuery<string>(src==='db'?'':base+'/'+src)
  return <>
    <Selector value={src} onChange={set} labels={{'cfg/raw':'ceph.conf',db:'配置数据库',crush:'CRUSH'}}/>
    {src==='db'?<Records title="配置项" path={base+'/cfg/db'} search="搜索参数"
      row={d=><Row icon={FileText} title={d.name} sub={join(d.section,d.mask,d.level,flag(d.can_update_at_runtime)?'支持运行时更新':'需重启')} end={d.value}/>}/>:<>
      <State {...q} retry={q.reload} empty={!q.data}/>
      {typeof q.data==='string'&&<pre className="infra-log panel pad">{q.data}</pre>}
    </>}
  </>
}
