import {ClusterLog} from '../Tasks'
import {useState} from 'react'
import {Folder} from 'lucide-react'
import {Cluster} from './Cluster'
import {isGuest,label,useApp,useQuery,type Resource} from '../core'
import {Button,Row,Section,Sheet,State} from '../ui'
import {Access,PathACL} from './Access'
import {Firewall} from './Firewall'
import {Backups,HighAvailability,Replication} from './Jobs'
import {StorageConfigs} from './Storage'
import {choice,Editor,join,names,Records,Selector,text,yesNo,type Item} from './shared'
import './infra.css'

export {Firewall}

const sections={overview:'概况',access:'权限',backup:'备份',storage:'存储',ha:'高可用',replication:'复制',pools:'资源池',firewall:'防火墙',log:'日志'}
export function Datacenter({initial}:{initial?:string}){
  const {back,refresh,permissions:{can,any}}=useApp()
  const audit=can('/','Sys.Audit')
  const visible=Object.fromEntries(Object.entries(sections).filter(([k])=>audit||k==='access'||k==='storage'&&any('/storage','Datastore.Allocate')))
  const [selection,show]=useState(initial??'overview')
  const tab=initial||(selection in visible?selection:'access')
  if(initial?.startsWith('pools/'))return <Pool p={{poolid:initial.slice(6)}} close={back} reload={refresh}/>
  return <div className="stack">
    {!initial&&<Selector labels={visible} value={tab} onChange={show}/>}
    {tab==='overview'&&<Cluster/>}
    {tab==='access'&&<Access/>}
    {tab==='backup'&&<Backups/>}
    {tab==='storage'&&<StorageConfigs/>}
    {tab==='ha'&&<HighAvailability/>}
    {tab==='replication'&&<Replication/>}
    {tab==='pools'&&<Pools/>}
    {tab==='firewall'&&<Firewall/>}
    {tab==='log'&&<ClusterLog/>}
  </div>
}
function Pools(){
  return <Records title="资源池" path="/pools" create="创建"
    row={(p,select)=><Row title={p.poolid} sub={p.comment} icon={Folder} onClick={select}/>}
    details={(p,close,reload)=><Pool p={p} close={close} reload={reload}/>}/>
}
function Pool({p,close,reload}:{p:Item,close:()=>void,reload:()=>void}){
  const {run,resources}=useApp()
  const [view,show]=useState('config')
  const poolid=p.poolid
  const q=useQuery<Item[]>(poolid?'/pools':'',{poolid})
  const pools=useQuery<Item[]>(poolid?'':'/pools')
  const networks=useQuery<Item[]>(poolid?'/cluster/sdn/vnets':'',{running:1})
  const members:Resource[]=q.data?.[0]?.members||[]
  const guests=Object.fromEntries(resources.filter(g=>isGuest(g)&&g.pool!==poolid).map(g=>[String(g.vmid),join(g.vmid,label(g),g.node,g.pool,g.status)]))
  const stores=names([...new Set(resources.filter(g=>g.storage&&!members.some(m=>m.storage===g.storage)).map(r=>r.storage!))])
  const vnets=Object.fromEntries((networks.data||[]).map(n=>['vnet/'+n.zone+'/'+n.vnet,join(n.zone,n.vnet)]))
  function remove(r:Resource){
    void run({title:'从资源池移除 '+(r.vmid??r.storage??r.network),detail:poolid,path:'/pools',method:'PUT',
      params:{poolid,delete:1,vms:r.vmid,storage:r.storage,network:r.network},danger:true,after:q.reload})
  }
  if(view==='acl')return <Sheet title={poolid+' · 权限'} onClose={()=>show('config')}><PathACL path={'/pool/'+poolid}/></Sheet>
  if(poolid&&!q.data)return <Sheet title={poolid} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  return <Editor title={poolid||'创建资源池'} source={{...p,...q.data?.[0]}} onClose={close} after={reload}
    fields={[
      {...choice('parent','父资源池',names((pools.data||[]).map(x=>x.poolid))),when:()=>!poolid},
      {...text('poolid','资源池 ID',undefined,true),when:()=>!poolid},
      {key:'comment',label:'备注',clear:'empty'},
      {key:'vms',label:'添加实例',choices:guests,multi:true,section:'实例',when:()=>!!poolid},
      {...choice('allow-move','允许从原资源池移入',yesNo),when:v=>!!poolid&&!!v.vms},
      {key:'storage',label:'添加存储',section:'存储',choices:stores,multi:true,when:()=>!!poolid},
      {...choice('network','VNet',vnets),section:'网络',when:()=>!!poolid},
      {...choice('propagate','包括全部 VLAN',yesNo),when:v=>!!v.network},
      {key:'tag',label:'VLAN 标记',kind:'number',min:1,when:v=>!!v.network&&v.propagate!=='1'}
    ]}
    transform={(params,v)=>{
      if(v.parent)params.poolid=v.parent+'/'+v.poolid
      if(v.network)params.network=v.network+(v.propagate==='1'?'/*':v.tag?'/'+v.tag:'')
      delete params.parent;delete params.propagate;delete params.tag
      return params
    }}
    request={{title:'保存资源池',path:'/pools',params:{poolid},method:poolid?'PUT':'POST'}}
    remove={poolid?{title:'删除资源池 '+poolid,path:'/pools',method:'DELETE',params:{poolid}}:undefined}>
    {poolid&&<Section title="成员" action={<Button onClick={()=>show('acl')}>权限</Button>}>
      <State {...q} empty={!members.length} retry={q.reload}/>
      {members.map(r=><Row title={r.network||r.id} key={r.id} sub={r.node}
        end={(r.vmid||r.storage||r.network)&&<Button variant="plain" onClick={()=>remove(r)}>移除</Button>}/>)}
    </Section>}
  </Editor>
}
