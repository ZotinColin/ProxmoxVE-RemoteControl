import {useState} from 'react'
import {Copy,Database,Layers,RefreshCw,Trash2} from 'lucide-react'
import {api,bytes,enc,timestamp,useApp,useQuery} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Tabs} from '../ui'
import {choice,Editor,join,Records,Selector,text,type Item} from './shared'
import {splitList} from './storageModel'
import {baseVolume,sameLun,users} from './sanModel'

const filter=(s:string)=>(row:Item)=>JSON.stringify(row).toLowerCase().includes(s.trim().toLowerCase())
const paths=(r:Item)=>r['paths-total']==null?'':r['paths-active']+' / '+r['paths-total']+' 条路径'
const info=(r:Item)=>join(r.vendor,r.model,bytes(r.size),r.multipath,paths(r),users(r)||r.usage)
const format=(v:any)=>typeof v==='object'?JSON.stringify(v):v
function CopyText({text,name}:{text:string,name:string}){
  const {toast}=useApp()
  if(!text)return null
  return <Button icon={Copy} onClick={()=>void navigator.clipboard.writeText(text).then(()=>toast('已复制'),()=>toast('无法访问剪贴板'))}>{name}</Button>
}
type Panel={close:()=>void,after:()=>void}
function MapEditor({wwid,edit,close,after}:{wwid:string,edit?:boolean}&Panel){
  const base='/cluster/multipath/wwid'
  const path=edit?base+'/'+enc(wwid):base
  const q=useQuery(edit?path:'')
  const {resources}=useApp()
  const nodes=resources.filter(r=>r.type==='node').map(n=>n.node)
  if(edit&&!q.data)return <Sheet title="多路径" onClose={close}><State {...q} retry={q.reload}/></Sheet>
  return <Editor title={edit?'编辑多路径':'启用多路径'} onClose={close} after={after} source={q.data||{wwid}}
    fields={[
      {...text('wwid','WWID',undefined,true),when:()=>!edit},
      {...text('alias','设备别名'),clear:'delete'},
      {key:'nodes',label:'限制节点',choices:Object.fromEntries(nodes.map(n=>[n,n])),multi:true,clear:'delete'},
      {key:'paths-expected',label:'预期路径数',kind:'number',min:1,clear:'delete',hint:'活动路径不足时报告降级。'},
      {...choice('no-path-retry','全部路径中断时',{fail:'立即失败',queue:'持续排队'}),hint:'长时间排队可能导致进程阻塞。立即失败可能导致客户机 I/O 错误。',clear:'delete'}
    ]} request={{title:'保存多路径设置',detail:wwid,method:edit?'PUT':'POST',path,params:{digest:q.data?.digest}}}
    remove={edit?{title:'移除多路径条目',path,method:'DELETE',params:{digest:q.data?.digest},verify:wwid}:undefined}>
    {edit&&<small>{wwid}</small>}
  </Editor>
}
function Overrides({close}:Pick<Panel,'close'>){
  const path='/cluster/multipath/overrides'
  const q=useQuery(path)
  if(!q.data)return <Sheet title="集群多路径配置" onClose={close}><State {...q} retry={q.reload}/></Sheet>
  return <Editor title="集群多路径配置" source={q.data} onClose={close} after={q.reload}
    fields={[{key:'overrides',label:'覆盖配置',kind:'textarea',clear:'empty'}]}
    request={{path,method:'PUT',params:{digest:q.data.digest},title:'应用到整个集群',danger:true,detail:'错误的多路径配置可能中断共享存储访问。'}}/>
}
export function NodeSan({node}:{node:string}){
  const [show,toggle]=useState(false)
  return <><Button icon={Layers} onClick={()=>toggle(true)}>SAN 与多路径</Button>
    {show&&<Sheet title={node+' · SAN'} onClose={()=>toggle(false)}><NodeView node={node}/></Sheet>}</>
}
function NodeView({node}:{node:string}){
  const [tab,select]=useState('luns'),[term,search]=useState('')
  const {run}=useApp()
  const base='/nodes/'+enc(node)+'/san/'
  const iscsi=tab==='iscsi',luns=tab==='luns'
  const id=useQuery(luns?'':base+tab+'/status')
  const path=base+(luns?'luns':iscsi?'iscsi/target':'nvmeof/controller')
  const q=useQuery<Item[]>(path,undefined,15000)
  const [selected,choose]=useState<Item>()
  const rows=q.data?.filter(filter(term))||[]
  const identity=id.data?.[iscsi?'initiator-name':'host-nqn']
  return <div className="stack">
    <Tabs value={tab} onChange={s=>{select(s);search('')}} items={[{value:'luns',label:'LUN'},{value:'iscsi',label:'iSCSI'},{value:'nvmeof',label:'NVMe'}]}/>
    {!luns&&<><State {...id} retry={id.reload}/>{identity&&<><small>{identity}</small><CopyText text={identity} name={iscsi?'复制 Initiator':'复制 Host NQN'}/></>}</>}
    <input type="search" aria-label="搜索 SAN" placeholder="WWID、设备、目标或地址" value={term} onChange={e=>search(e.target.value)}/>
    <State {...q} empty={!rows.length} retry={q.reload}/>
    <Group>{rows.map((v,i)=>luns?<Row key={i} title={v.name||v.wwid} sub={join(v.transport,v.devpath,info(v))} onClick={()=>choose(v)}/>:
      <Row key={i} title={v.target||v.controller} sub={join(v.portal,v.state,v.subsysnqn,v['used-by-storage'])} onClick={()=>choose(v)}/>)}</Group>
    {selected&&(luns?<Lun node={node} row={selected} close={()=>choose(undefined)} after={q.reload}/>:
      <Sheet title={selected.target||selected.controller} onClose={()=>choose(undefined)}><div className="stack">
        <Facts data={{地址:selected.portal,状态:selected.state,内核状态:selected['kernel-state'],会话:selected['session-id'],传输:selected.transport,子系统:selected.subsysnqn,命名空间:selected.namespaces,存储:format(selected['used-by-storage'])}}/>
        {iscsi?<Group>{selected.devices?.map((d:Item)=><Row key={d.devpath} title={d.devpath} sub={'LUN '+d.lun}/>)}</Group>:
          <Button variant="danger" onClick={()=>void run({title:'断开 '+selected.controller,path:path+'/'+enc(selected.controller),method:'DELETE',danger:true,
            detail:join(node,selected.subsysnqn,selected.portal,'正在使用的设备可能中断 I/O'),params:{portal:selected.portal,subsysnqn:selected.subsysnqn},
            verify:selected.controller,after:()=>{choose(undefined);q.reload()}})}>断开控制器</Button>}
      </div></Sheet>)}
  </div>
}
function Lun({node,row:r,close,after}:{node:string,row:Item}&Panel){
  const {run}=useApp()
  const [map,add]=useState(false),[ok,confirm]=useState(false)
  const base='/nodes/'+enc(node)
  const name=r.name||r.wwid
  if(map)return <MapEditor wwid={r.wwid} close={()=>add(false)} after={()=>{close();after()}}/>
  return <Sheet title={name} onClose={close}><div className="stack">
    <Facts data={{WWID:r.wwid,LUN:r['iscsi-lun'],NSID:r['nvme-nsid'],传输:r.transport,目标:r['iscsi-target']||r['nvme-subsystem'],型号:join(r.vendor,r.model),设备:r.devpath,稳定路径:r['by-id'],使用者:users(r)||r.usage,容量:bytes(r.size),卷组:r.vgname,多路径:join(r.multipath,paths(r)),状态:r.state}}/>
    <Paths list={r['path-list']}/>
    {r.wwid&&!['native','storage','manual'].includes(r.multipath)&&<Button onClick={()=>add(true)}>启用多路径</Button>}
    {r['by-id']&&!users(r)&&<>
      <label className="actions"><input type="checkbox" checked={ok} onChange={e=>confirm(e.target.checked)}/>已确认其他主机和插件均未使用此设备</label>
      <Button variant="danger" disabled={!ok} icon={Trash2} onClick={()=>void run({title:'擦除共享设备',danger:true,verify:name,method:'PUT',path:base+'/disks/wipedisk',params:{disk:r['by-id']},
        detail:join(node,name,bytes(r.size),r.usage)+'\n所有主机上的此卷数据都将丢失。',
        preflight:async()=>{if(!sameLun(r,await api(base+'/san/luns'),true))throw Error('设备或使用情况已改变，请重新检查。')},
        after:()=>{close();after()}})}>擦除设备</Button>
    </>}
  </div></Sheet>
}
function Paths({list}:{list?:Item[]}){
  return list?.length?<Section title="底层路径"><Group>{list.map((p,i)=><Row key={i} title={p.device||p.address} sub={join(p.state,p['ana-state'],p['checker-state'],p.address,p['host-wwpn'],p['target-wwpn'])}/>)}</Group></Section>:null
}
export function ClusterSan(){
  const [open,toggle]=useState(false)
  return <><Button icon={Layers} onClick={()=>toggle(true)}>SAN 与共享 LVM</Button>
    {open&&<Sheet title="存储区域网络" onClose={()=>toggle(false)}><ClusterView/></Sheet>}</>
}
function ClusterView(){
  const [tab,select]=useState('luns'),[query,filterBy]=useState(''),[panel,show]=useState('')
  const [wwid,choose]=useState(''),[node,host]=useState('')
  const q=useQuery('/cluster/san/status',undefined,15000)
  const status=q.data||{}
  const nodes=Object.entries<Item>(status.nodes||{})
  const rows:Item[]=(status.luns||[]).filter(filter(query))
  const lun=status.luns?.find((l:Item)=>l.wwid===wwid)
  const pathsOnNode=useQuery<Item[]>(node?'/nodes/'+enc(node)+'/san/luns':'')
  const copy=(k:string)=>nodes.map(([n,r])=>r[k]?n+'\t'+r[k]:'').filter(Boolean).join('\n')
  return <div className="stack">
    <Selector value={tab} onChange={select} labels={{luns:'设备',nodes:'节点',config:'多路径'}}/>
    <Button variant="primary" icon={Database} onClick={()=>show('wizard')}>创建共享 LVM</Button>
    {tab!=='config'&&<State loading={!q.data&&q.loading} error={q.error} retry={q.reload}/>}
    {tab==='luns'&&<>
      <input type="search" placeholder="WWID、存储或状态" aria-label="搜索 LUN" value={query} onChange={e=>filterBy(e.target.value)}/>
      <Group>{rows.map(v=><Row key={v.wwid} title={v.name||v.wwid} sub={join(v.state,bytes(v.size),format(v['used-by-storage']))} onClick={()=>{choose(v.wwid);host('')}}/>)}</Group>
      {lun&&<Sheet title={lun.name||lun.wwid} onClose={()=>{choose('');host('')}}><div className="stack">
        <small>{lun.wwid}</small>
        <Group>{Object.entries<Item>(lun.nodes||{}).map(([n,r])=><Row key={n} title={n} sub={join(r.state,paths(r))} onClick={()=>host(n)}/>)}</Group>
        {node&&<><State {...pathsOnNode} retry={pathsOnNode.reload}/><strong>{node}</strong><Paths list={pathsOnNode.data?.find(x=>x.wwid===wwid)?.['path-list']}/></>}
      </div></Sheet>}
    </>}
    {tab==='nodes'&&<>
      <div className="actions infra-actions"><CopyText name="复制 Initiator 列表" text={copy('iscsi-initiator-name')}/><CopyText name="复制 Host NQN" text={copy('nvme-host-nqn')}/></div>
      {nodes.map(([n,r])=><Section key={n} title={n}><Facts data={{状态:r.state,应用错误:r['apply-error'],消息:r.error,其他映射:format(r['other-maps']),报告时间:timestamp(r.time),Initiator:r['iscsi-initiator-name'],NQN:r['nvme-host-nqn']}}/></Section>)}
    </>}
    {tab==='config'&&<>
      <Records title="WWID" path="/cluster/multipath/wwid" create="添加" search="搜索别名或 WWID"
        row={(v,choose)=><Row title={v.alias||v.wwid} sub={join(v.nodes,v['no-path-retry'],v['paths-expected'])} onClick={choose}/>}
        details={(v,close,after)=><MapEditor wwid={v.wwid||''} edit={!!v.wwid} close={close} after={after}/>}/>
      <Button onClick={()=>show('config')}>集群多路径覆盖配置</Button>
    </>}
    {panel==='config'&&<Overrides close={()=>show('')}/>}
    {panel==='wizard'&&<SharedLvm close={()=>show('')} after={q.reload}/>}
  </div>
}
function SharedLvm({close,after}:Panel){
  const {resources,run,permissions:{can}}=useApp()
  const nodes=resources.filter(r=>r.type==='node'&&r.status==='online').map(n=>n.node)
  const [node,host]=useState(nodes[0]),[protocol,select]=useState('iscsi'),[source,choose]=useState('')
  const [storage,name]=useState(''),[vg,group]=useState(''),[scope,restrict]=useState<string[]>([])
  const [volume,pick]=useState<Item>(),[snapshot,chain]=useState(false),[mapped,map]=useState('')
  const [newSource,create]=useState(false),[portal,address]=useState(''),[target,setTarget]=useState(''),[portals,setPortals]=useState('')
  const [baseId,identify]=useState(''),[scan,lookup]=useState('')
  const [task,track]=useState(''),[confirm,agree]=useState(false),[review,preview]=useState(false)
  const nvme=protocol==='nvmeof',fc=protocol==='fc'
  const blocked=!can('/storage','Datastore.Allocate')?'需要 Datastore.Allocate 权限':
    !can('/storage','Datastore.Audit')&&!can('/storage','Datastore.AllocateSpace')?'需要 Datastore.Audit 或 Datastore.AllocateSpace 权限':
    fc&&!can('/','Sys.Modify')?'光纤通道需要集群 Sys.Modify 权限':''
  const root='/nodes/'+enc(node)
  const configs=useQuery<Item[]>('/storage')
  const available=(configs.data||[]).filter(c=>c.type===protocol&&(!c.nodes||splitList(c.nodes).includes(node)))
  const origin=available.find(x=>x.storage===source)
  const content=origin?root+'/storage/'+enc(source)+'/content':''
  const discovery=useQuery<Item[]>(scan?root+'/scan/'+protocol:'',{portal:scan})
  const bases=useQuery<Item[]>(content,{content:'images'})
  const luns=useQuery<Item[]>(fc||origin?root+'/san/luns':'')
  const rows=(luns.data||[]).filter(r=>fc?r.transport==='fc':origin&&
    (baseVolume(bases.data||[],protocol,r.wwid)||(nvme?r['nvme-subsystem']===origin.subsysnqn:r['iscsi-target']===origin.target)))
  const base=volume&&baseVolume(bases.data||[],protocol,volume.wwid)
  const vgname=vg.trim()||storage.trim()
  const taskState=useQuery(task?root+'/tasks/'+enc(task)+'/status':'',undefined,task?3000:0)
  const done=taskState.data?.status==='stopped'&&taskState.data?.exitstatus==='OK'
  const ready=volume&&(fc?['manual','storage','unmanaged'].includes(volume.multipath)&&volume['by-id']:base)
  const scopeText=scope.join(',')||origin?.nodes
  const reviewText=volume?join(node,volume.name||volume.wwid,info(volume),vgname,scopeText||'全部节点',snapshot?'卷链快照':'普通卷'):''
  function reset(){
    pick(undefined);preview(false);agree(false);choose('');restrict([]);lookup('');create(false);setTarget('');setPortals('')
  }
  function addBase(){
    void run({title:'建立独立基础存储 '+baseId,detail:join(node,target,portal,'中途退出向导时会保留此配置。'),path:'/storage',
      params:{storage:baseId,type:protocol,content:'none',...(nvme?{subsysnqn:target,portals}:{portal,target,'managed-multipath':1})},
      after:()=>{configs.reload();create(false);choose(baseId)}})
  }
  async function check(){
    if(!volume||!sameLun(volume,await api(root+'/san/luns')))throw Error('设备状态已变化，请重新选卷。')
    const vgs=await api<Item[]>(root+'/scan/lvm')
    if(vgs.some(x=>x.vg===vgname))throw Error('已有同名卷组，请核对卷组名。')
    if(!fc&&baseVolume(await api(content,'GET',{content:'images'}),protocol,volume.wwid)!==base)throw Error('基础卷已变化，请重新选择。')
  }
  function save(){
    if(!volume)return
    if(fc&&!task){
      void run({title:'初始化光纤通道卷组',path:root+'/disks/lvm',stay:true,params:{name:vgname,device:volume['by-id'],add_storage:0},
        detail:reviewText+'\n将在设备上写入卷组信息。',danger:true,verify:volume.wwid,preflight:check,result:track})
      return
    }
    void run({title:'创建共享 LVM '+storage,path:'/storage',detail:reviewText,danger:!fc,verify:!fc?volume.wwid:undefined,
      params:{storage:storage.trim(),type:'lvm',shared:1,content:'images,rootdir',vgname,nodes:scopeText||undefined,base:fc?undefined:base,'snapshot-as-volume-chain':snapshot},
      preflight:fc?undefined:check,after:()=>{close();after()}})
  }
  const validName=(v:string)=>/^[a-z][a-z0-9._-]*$/i.test(v)
  return <Sheet title="创建共享 LVM" onClose={close} footer={review?<><Button disabled={!!task} onClick={()=>preview(false)}>返回</Button>
    <Button variant="primary" disabled={!confirm||!!task&&!done} onClick={save}>{fc&&!task?'初始化卷组':'创建存储'}</Button></>:<Button variant="primary" disabled={!!blocked||!ready||!validName(storage)||!validName(vgname)||storage===source} onClick={()=>preview(true)}>核对配置</Button>}>
    <div className="stack">
      {review&&volume?<>
        <Facts data={{存储:storage,卷组:vgname,初始化节点:node,可用节点:scopeText||'全部节点',基础卷:fc?volume['by-id']:base,WWID:volume.wwid,设备:info(volume),快照:snapshot?'卷链快照':'关闭'}}/>
        <Paths list={volume['path-list']}/>
        <label className="actions"><input type="checkbox" checked={confirm} onChange={e=>agree(e.target.checked)}/>已核对路径并确认卷上没有需要保留的数据</label>
        {task&&<><State {...taskState} retry={taskState.reload}/><p>{done?'卷组已初始化，请继续注册共享存储。':taskState.data?.exitstatus||'等待卷组创建完成…'}</p>
          <small>退出前请检查节点任务。若卷组已创建但注册失败，可从「添加存储 → LVM」选用已有卷组。</small></>}
      </>:<>
        <Tabs value={protocol} onChange={p=>{reset();select(p)}} items={[{value:'iscsi',label:'iSCSI'},{value:'fc',label:'光纤通道'},{value:'nvmeof',label:'NVMe/TCP'}]}/>
        <State error={blocked}/>
        <Field label="初始化节点"><select value={node} onChange={e=>{reset();host(e.target.value)}}>{nodes.map(n=><option key={n}>{n}</option>)}</select></Field>
        <Field label="存储 ID"><input autoCapitalize="none" value={storage} onChange={e=>name(e.target.value)}/></Field>
        <Field label="卷组名称"><input placeholder={storage} value={vg} onChange={e=>group(e.target.value)}/></Field>
        {!fc&&<>
          <Field label="基础存储"><select value={newSource?'*':source} onChange={e=>{reset();if(e.target.value==='*')create(true);else choose(e.target.value)}}>
            <option value="">请选择</option>{available.map(r=><option key={r.storage}>{r.storage}</option>)}<option value="*">建立新连接</option></select></Field>
          <State {...configs} retry={configs.reload}/>
          {newSource&&<>
            <Field label="连接 ID"><input value={baseId} placeholder="san-base" onChange={e=>identify(e.target.value)}/></Field>
            <Field label="发现地址"><input value={portal} onChange={e=>{address(e.target.value);lookup('');setTarget('')}}/></Field>
            <Button disabled={!portal} onClick={()=>scan===portal?discovery.reload():lookup(portal)}>发现目标</Button>
            <State {...discovery} retry={discovery.reload}/>
            <Group>{discovery.data?.map((d,i)=><Row key={i} title={d.target||d.subsysnqn} sub={String(d.portals||d.portal||'')} onClick={()=>{setTarget(d.target||d.subsysnqn);setPortals(String(d.portals||''))}}/>)}</Group>
            <Field label={nvme?'子系统 NQN':'目标 IQN'}><input value={target} onChange={e=>setTarget(e.target.value)}/></Field>
            {nvme&&<Field label="连接地址"><input value={portals} onChange={e=>setPortals(e.target.value)}/></Field>}
            <Button disabled={!!blocked||!validName(baseId)||baseId===storage||!target||!(nvme?portals:portal)} onClick={addBase}>建立基础连接</Button>
          </>}
        </>}
        {(fc||origin)&&<>
          <details className="infra-editor-section"><summary>{scopeText||'全部节点'}</summary>
            {nodes.filter(n=>!origin?.nodes||splitList(origin.nodes).includes(n)).map(n=><label key={n} className="actions"><input type="checkbox" checked={scope.includes(n)} onChange={e=>restrict(e.target.checked?[...scope,n]:scope.filter(x=>x!==n))}/>{n}</label>)}
          </details>
          <Section title="选择卷" action={<Button icon={RefreshCw} aria-label="重新扫描" onClick={()=>{bases.reload();luns.reload();pick(undefined)}}/>}>
            <State {...luns} empty={!rows.length} retry={luns.reload}/><State {...bases} retry={bases.reload}/>
            <Group>{rows.map(r=><Row key={r.wwid} title={r.name||r.wwid} sub={info(r)} end={users(r)||r.usage!=='unused'?'占用':r.wwid===volume?.wwid?'已选':''} onClick={users(r)||r.usage!=='unused'?undefined:()=>pick(r)}/>)}</Group>
          </Section>
          {volume&&!ready&&(fc?<Button onClick={()=>map(volume.wwid)}>配置多路径</Button>:<small>尚未发现对应的多路径基础卷，请检查路径并重新扫描。</small>)}
          <label className="actions"><input type="checkbox" checked={snapshot} onChange={e=>chain(e.target.checked)}/>使用卷链快照</label>
        </>}
        {mapped&&<MapEditor wwid={mapped} close={()=>map('')} after={()=>{pick(undefined);luns.reload()}}/>}
      </>}
    </div>
  </Sheet>
}
