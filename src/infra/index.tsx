import {useState} from 'react'
import {Folder,Server,Settings} from 'lucide-react'
import {timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Group,Row,Section,State,Status} from '../ui'
import {Access} from './Access'
import {Firewall} from './Firewall'
import {Backups,HighAvailability,Replication} from './Jobs'
import {StorageConfigs} from './Storage'
import {choice,Editor,flag,join,Records,Selector,text,type Item} from './shared'
import './infra.css'

export {NodeDetail} from './NodeDetail'
export {StorageDetail} from './Storage'
export {Firewall}

const sections={overview:'概况',access:'权限',backup:'备份',storage:'存储',ha:'高可用',replication:'复制',pools:'资源池',firewall:'防火墙',log:'日志'}
export function Datacenter({initial}:{initial?:string}){
  const [tab,show]=useState(initial??'overview')
  return <div className="stack">
    {!initial&&<Selector labels={sections} value={tab} onChange={show}/>}
    {tab==='overview'&&<Cluster/>}
    {tab==='access'&&<Access/>}
    {tab==='backup'&&<Backups/>}
    {tab==='storage'&&<StorageConfigs/>}
    {tab==='ha'&&<HighAvailability/>}
    {tab==='replication'&&<Replication/>}
    {tab==='pools'&&<Pools/>}
    {tab==='firewall'&&<Firewall/>}
    {tab==='log'&&<Records title="集群日志" path="/cluster/log" params={{max:200}} search="搜索集群日志"
      row={v=><Row title={v.msg} sub={join(timestamp(v.time),v.node,v.uid)}/>}/>}
  </div>
}
function Cluster(){
  const {resources,open}=useApp()
  const [settings,edit]=useState(false)
  const q=useQuery<Item[]>('/cluster/status')
  const cluster=q.data?.find(r=>r.type==='cluster')
  const nodes=q.data?.filter(r=>r.type==='node')??[]
  const options=useQuery('/cluster/options')
  const config=options.data
  return <>
    <State {...q} retry={q.reload}/>
    {cluster&&<Facts data={{集群:cluster.name,仲裁:flag(cluster.quorate)?'正常':'不足',在线节点:nodes.filter(r=>flag(r.online)).length+' / '+cluster.nodes,配置版本:cluster.version}}/>}
    <Section title="节点"><Group>
      {nodes.map(n=>{
        const r=resources.find(r=>r.type==='node'&&r.node===n.name)
        return <Row key={n.name} icon={Server} title={n.name} sub={join(n.ip,flag(n.local)?'当前节点':'')} end={<Status value={flag(n.online)?'online':'offline'}/>}
          onClick={r?()=>open({kind:'node',resource:r}):undefined}/>
      })}
      <State empty={!q.loading&&!nodes.length}/>
    </Group></Section>
    <Section title="数据中心选项" action={<Button variant="plain" icon={Settings} onClick={()=>edit(true)} disabled={!config}>编辑</Button>}>
      <State {...options} retry={options.reload}/>
      {config&&<Facts data={{备注:config.description,控制台:config.console??'默认',键盘:config.keyboard??'默认',发件人:config.email_from,并发任务上限:config.max_workers}}/>}
    </Section>
    {settings&&<Editor title="数据中心选项" onClose={()=>edit(false)} after={options.reload} source={config}
      fields={[{key:'description',kind:'textarea',label:'备注',clear:'delete'},
        {...choice('console','默认控制台',{html5:'noVNC',xtermjs:'xterm.js',vv:'SPICE'}),clear:'delete'},
        {...text('keyboard','键盘布局','en-us'),clear:'delete'},
        {...text('email_from','发件人地址'),kind:'email',clear:'delete'},
        {...text('max_workers','最大并发任务数'),kind:'number',min:1,clear:'delete'},
        {...text('mac_prefix','MAC 地址前缀','BC:24:11'),clear:'delete'},
        {...text('http_proxy','HTTP 代理','http://proxy:3128'),clear:'delete'}]}
      request={{title:'修改数据中心选项',path:'/cluster/options',method:'PUT'}}/>}
  </>
}
function Pools(){
  return <Records title="资源池" path="/pools" create="创建"
    row={(p,select)=><Row title={p.poolid} sub={p.comment} icon={Folder} onClick={select}/>}
    details={(p,close,reload)=><Pool p={p} close={close} reload={reload}/>}/>
}
function Pool({p,close,reload}:{p:Item,close:()=>void,reload:()=>void}){
  const poolid=p.poolid
  const q=useQuery<Item[]>(poolid?'/pools':'',{poolid})
  const members=q.data?.[0]?.members
  const {run}=useApp()
  function remove(r:Resource){
    void run({title:'从资源池移除 '+(r.vmid??r.storage),detail:poolid,path:'/pools',method:'PUT',
      params:{poolid,delete:1,vms:r.vmid,storage:r.storage},danger:true,after:q.reload})
  }
  return <Editor title={poolid||'创建资源池'} source={p} onClose={close} after={reload}
    fields={[{...text('poolid','资源池 ID',undefined,true),when:()=>!poolid},
      {key:'comment',label:'备注',clear:'empty'},
      {...text('vms','添加实例 ID','100,101'),when:()=>!!poolid},
      {...text('storage','添加存储','local,local-lvm'),when:()=>!!poolid}]}
    request={{title:'保存资源池',path:'/pools',params:{poolid},method:poolid?'PUT':'POST'}}
    remove={poolid?{title:'删除资源池 '+poolid,path:'/pools',method:'DELETE',params:{poolid}}:undefined}>
    {poolid&&<Section title="成员">
      <State {...q} empty={!members?.length} retry={q.reload}/>
      {members?.map((r:Resource)=><Row title={r.id} key={r.id} sub={r.node}
        end={(r.vmid||r.storage)&&<Button variant="plain" onClick={()=>remove(r)}>移除</Button>}/>)}
    </Section>}
  </Editor>
}
