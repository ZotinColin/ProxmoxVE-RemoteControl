import {useState,type ReactNode} from 'react'
import {Database,HardDrive,Search,ShieldCheck,Trash2} from 'lucide-react'
import {api,bytes,enc,native,useApp,useQuery,type Params} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {flag,join,Records,yesNo,type Item} from './shared'
import {stringValue} from './params'
import {periods} from './prune'
import {backends,contentNames,parseProperties,splitList,storageKeys,storageParams,storagePath,type Values} from './storageModel'
import {ClusterSan} from './San'

type Panel={close:()=>void,after:()=>void}
export function StorageConfigs(){
  return <>
    <ClusterSan/>
    <Records title="集群存储" path="/storage" create="添加" search="搜索存储或后端"
      row={(s,select)=><Row icon={HardDrive} title={s.storage} sub={<>{join(backends[s.type]?.[0]??s.type,storagePath(s))}<br/>{join(flag(s.shared)?'共享':'本地',splitList(s.content).map(t=>contentNames[t]||t).join('、'),s.bwlimit&&'限速 '+stringValue(s.bwlimit))}</>}
        end={<Status value={flag(s.disable)?'disabled':'enabled'}/>} onClick={select}/>}
      details={(s,close,reload)=><StorageEditor id={s.storage} initial={s} close={close} after={reload}/>}/>
  </>
}
export function StorageEditor({id,initial,close,after}:Panel&{id?:string,initial?:Item}){
  const q=useQuery(id?'/storage/'+enc(id):'')
  const [term,search]=useState(''),[category,select]=useState(''),[chosen,choose]=useState('')
  const s=id?(Array.isArray(q.data)?initial:q.data):{}
  const type=s?.type||chosen
  const plugins=useQuery<Item[]>('/plugins/storage/plugin',{origin:'custom'})
  const plugin=plugins.data?.find(p=>p.type===type)
  const {resources,permissions:{can}}=useApp()
  const entries=[...Object.entries(backends).map(([k,[label,group]])=>({k,label,group})),...(plugins.data??[]).map(p=>({k:p.type,label:p['display-name']||p.type,group:'插件'}))]
  if(id&&!s)return <Sheet title={id} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  if(type&&(backends[type]||plugin))return <Form key={type} type={type} source={s} plugin={plugin} id={id} after={after} close={id?close:()=>choose('')} finish={close}/>
  if(id)return <Sheet title={id} onClose={close}><State loading={plugins.loading} error={plugins.error||(!plugins.loading?'服务器未提供此插件的属性定义':'')} retry={plugins.reload}/></Sheet>
  return <Sheet title="添加存储" onClose={close}><div className="stack">
    <input type="search" placeholder="查找类型，如 ZFS、PBS" aria-label="查找存储类型" value={term} onChange={e=>search(e.target.value)}/>
    <select aria-label="类别" value={category} onChange={e=>select(e.target.value)}><option value="">全部类别</option>{[...new Set(entries.map(v=>v.group))].map(k=><option key={k}>{k}</option>)}</select>
    {Array.from(new Set(entries.map(v=>v.group))).filter(k=>!category||k===category).map(k=>{
      const rows=entries.filter(x=>x.group===k&&[x.k,x.label,x.group].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
      return rows.length?<Section key={k} title={k}><Group>{rows.map(x=>{
        const reason=!can('/storage','Datastore.Allocate')?'需要 Datastore.Allocate 权限':!resources.some(n=>n.type==='node'&&n.status==='online')?'无在线节点':''
        return <Row key={x.k} icon={Database} title={x.label} sub={reason||x.k} onClick={reason?undefined:()=>choose(x.k)}/>
      })}</Group></Section>:null
    })}
    {plugins.error&&<small>未取得自定义插件 · {plugins.error}</small>}
  </div></Sheet>
}
const options=(v:string[])=>Object.fromEntries(v.map(k=>[k,k]))
const booleanKeys=['shared','disable','snapshot-as-volume-chain','managed-multipath','krbd','sparse','nowritecache','saferemove','skip-cert-verification']
const immutable=['path','server','share','export','datastore','portal','target','vgname','thinpool','base','subsysnqn','iscsiprovider']
const groups:Record<string,string[]>={
  dir:['path'],btrfs:['path'],lvm:['vgname'],lvmthin:['vgname','thinpool'],zfspool:['pool'],esxi:['server','port','username','password','skip-cert-verification'],
  nfs:['server','export'],cifs:['server','domain','username','password','share','subdir'],pbs:['server','port','fingerprint','username','password','datastore','namespace'],
  rbd:['pool','namespace','krbd'],cephfs:['fs-name','subdir'],iscsi:['portal','target','managed-multipath'],nvmeof:['subsysnqn','portals','fast-io-fail-tmo'],
  zfs:['portal','pool','target','iscsiprovider'],
}
function Form({type,source:s,plugin,id,close,finish,after}:Panel&{type:string,source:Item,plugin?:Item,id?:string,finish:()=>void}){
  const {run,resources}=useApp()
  const schema:Record<string,Item>=plugin?.schema||{}
  const required=splitList(backends[type]?.[2])
  const supported=splitList(plugin?.content?.supported||backends[type]?.[3])
  const [v,set]=useState<Values>(()=>{
    const values:Values={storage:id||'',content:String(plugin?.content?.default||supported[0]||''),...Object.fromEntries(Object.entries(s).map(([k,x])=>[k,stringValue(x)]))}
    for(const field in schema)if(schema[field].sensitive)delete values[field]
    delete values.password;delete values.keyring;delete values['encryption-key']
    if(!id&&type==='zfs')values.iscsiprovider='comstar'
    return values
  })
  const [err,warn]=useState(''),[key,saveKey]=useState(''),[unlock,allow]=useState(false)
  const [crypt,choose]=useState('keep'),[external,toggle]=useState(!!s.monhost)
  const [busy,wait]=useState(false),[hits,found]=useState<{key:string,records:Item[]}>()
  const nodes=resources.filter(r=>r.type==='node').map(r=>r.node)
  const [node,host]=useState(resources.find(n=>n.type==='node'&&n.status==='online')?.node||nodes[0])
  const base='/nodes/'+enc(node)
  const [portal,discover]=useState(''),[baseId,foundation]=useState('')
  const volumes=useQuery<Item[]>(baseId?base+'/storage/'+enc(baseId)+'/content':'')
  const stores=useQuery<Item[]>(!id&&type==='lvm'?base+'/storage':'')
  const update=(k:string,value:string,more:Values={})=>{warn('');set({...v,[k]:value,...more})}
  const is=(...k:string[])=>k.includes(type)
  const path='/storage'+(id?'/'+enc(id):'')
  const done=()=>{finish();after()}
  const active:string[]=[]
  const fixed=(k:string)=>!!id&&(plugin?!!schema[k]?.fixed:immutable.includes(k)||k==='pool'&&is('zfs','zfspool'))
  const needed=(k:string)=>!fixed(k)&&(plugin?!schema[k].optional&&!schema[k].sensitive&&!('default' in schema[k]):required.includes(k)||!id&&k==='password'&&is('pbs','esxi')||external&&k==='monhost')
  async function scan(k:string){
    found(undefined);wait(true);warn('')
    const kind=k==='vgname'?'lvm':k==='pool'?'zfs':type
    const fields:Record<string,string[]>={lvmthin:['vgname'],nfs:['server'],cifs:['server','domain','username','password'],pbs:['server','username','password','port','fingerprint'],iscsi:['portal']}
    const params:Params=Object.fromEntries((fields[kind]||[]).map(p=>[p==='vgname'?'vg':p,v[p]||undefined]))
    if(kind==='nvmeof')params.portal=portal
    try{
      const route=is('rbd','cephfs')?'/ceph/'+(is('rbd')?'pool':'fs'):'/scan/'+kind
      const records=await api<Item[]>(base+route,'GET',params)
      found({key:k,records})
    }catch(e){warn((e as Error).message)}finally{wait(false)}
  }
  const titles:Record<string,string>={vgname:'vg',thinpool:'lv',export:'path',datastore:'store',pool:is('rbd')?'pool_name':'pool','fs-name':'name'}
  const selectable=(k:string)=>!plugin&&(['vgname','thinpool','export','share','datastore','subsysnqn'].includes(k)||k==='pool'&&(is('zfspool')||is('rbd')&&!external)||k==='fs-name'&&!external||k==='target'&&is('iscsi'))
  const choice:Record<string,Record<string,string>>={
    iscsiprovider:options(['comstar','LIO','istgt','iet']),preallocation:options(['off','metadata','falloc','full']),
    'on-volume-remove':{'discard=1':'发送 discard'}
  }
  function field(k:string){
    const item=schema[k]||{}
    const name=storageKeys[k]||item.title||k
    if(fixed(k))return v[k]?<Facts key={k} data={{[name]:v[k]}}/>:null
    active.push(k)
    const choices=(item.enum?options(item.enum):item.type==='boolean'||booleanKeys.includes(k)?yesNo:choice[k]) as Record<string,string>|undefined
    const kind=item.sensitive||k==='password'?'password':item.type==='integer'||item.type==='number'||k==='port'||k==='fast-io-fail-tmo'?'number':'text'
    const hints:Values={'managed-multipath':'已有实例不会自动切换设备路径。请先核对单路径依赖。',portals:'多个 IPv4 或 [IPv6] 地址用逗号分隔，默认端口 4420。','fast-io-fail-tmo':'默认 120 秒。-1 会持续排队。',blocksize:'如 8k 或 16k',username:is('pbs')?'用户@域 或 用户@域!令牌':'',password:id?'留空保留原凭据':'','skip-cert-verification':'关闭验证有连接冒名服务器的风险。'}
    const props={value:v[k]||'',required:needed(k),onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>update(k,e.target.value)}
    return <div key={k}>
      <Field label={name+(needed(k)?' *':'')} hint={hints[k]||item.description}>
        {choices?<select {...props}><option value="">{needed(k)?'请选择':'默认'}</option>{Object.entries(choices).map(([x,l])=><option key={x} value={x}>{l}</option>)}</select>:
          k==='keyring'||item.multiline?<textarea {...props} rows={3}/>:<input {...props} type={kind} autoComplete={kind==='password'?'new-password':'off'} placeholder={String(item.default??(k==='port'?is('pbs')?8007:443:''))}/>}
      </Field>
      {selectable(k)&&<Button icon={Search} variant="plain" disabled={busy} onClick={()=>void scan(k)}>在 {node} 扫描</Button>}
    </div>
  }
  function multi(k:string,text:string,list:string[],names:Values={}){
    active.push(k)
    const current=splitList(v[k])
    return <section><h3>{text}</h3><div className="actions infra-actions">{[...new Set([...list,...current])].map(t=>
      <Button key={t} aria-pressed={current.includes(t)} variant={current.includes(t)?'primary':'soft'} onClick={()=>update(k,current.includes(t)?current.filter(x=>x!==t).join(','):t==='none'?t:[...current.filter(x=>x!=='none'),t].join(','))}>{names[t]||t}</Button>)}</div></section>
  }
  const connection=plugin?Object.keys(schema).filter(k=>!['storage','content','disable','nodes','type','digest','prune-backups'].includes(k)):groups[type]||[]
  const advanced:string[]=[]
  if(!plugin){
    if(is('dir','btrfs','lvm','esxi'))advanced.push('shared')
    if(is('dir','btrfs','nfs','cifs'))advanced.push('preallocation')
    if(is('lvm','dir','nfs','cifs'))advanced.push('snapshot-as-volume-chain')
    if(is('lvm'))advanced.push('saferemove','on-volume-remove')
    if(is('zfs','zfspool'))advanced.push('sparse','blocksize')
    if(is('zfs'))advanced.push('nowritecache',...(v.iscsiprovider==='LIO'?['lio_tpg']:v.iscsiprovider==='comstar'?['comstar_hg','comstar_tg']:[]))
    if(!is('pbs','esxi','btrfs'))advanced.push('bwlimit')
  }
  const retention=parseProperties(v['prune-backups'])
  const wantsBackup=splitList(v.content).includes('backup')&&(!plugin||!!schema['prune-backups'])
  if(wantsBackup)active.push('prune-backups')
  if(baseId)active.push('base')
  if(is('nfs'))active.push('options')
  function save(){
    if(supported.length&&!v.content){warn('请至少选择一种内容');return}
    const params=storageParams(type,v,s,active,!!id)
    if(is('pbs')&&crypt!=='keep'){
      if(crypt==='import'){
        try{if(!JSON.parse(v['encryption-key']).data)throw Error()}catch{warn('请导入有效的 PBS 密钥文件');return}
        params['encryption-key']=v['encryption-key']
      }else if(crypt==='autogen')params['encryption-key']='autogen'
      else params.delete=[params.delete,'encryption-key'].filter(Boolean).join(',')
    }
    const replace=!!s['encryption-key']&&crypt!=='keep'
    void run({title:(id?'修改 ':'添加 ')+v.storage,path,method:id?'PUT':'POST',params,
      detail:join(type,storagePath(v),v.nodes||'全部节点')+(replace?'\n旧备份仍需原密钥。请先核对离线副本。':''),
      danger:replace,verify:replace?id:undefined,result:data=>{
        const result=data?.config?.['encryption-key']
        if(result&&is('pbs'))saveKey(typeof result==='string'?result:JSON.stringify(result))
        else if(crypt==='autogen')saveKey('missing')
        else done()
      }})
  }
  const attempt=async(work:()=>Promise<unknown>)=>{try{await work()}catch(e){warn((e as Error).message)}}
  if(key)return <PrivateKey text={key} id={v.storage} close={done}/>
  const scanTarget=hits?.key
  return <Sheet title={id||plugin?.['display-name']||backends[type]?.[0]} onClose={close} footer={<>
    {id&&<Button icon={Trash2} variant="danger" onClick={()=>void run({path,method:'DELETE',title:'移除存储 '+id,detail:'依赖此存储的实例可能无法启动。',params:{digest:s.digest},verify:id,danger:true,after:done})}>移除</Button>}
    <Button variant="primary" type="submit" form="store-form">{id?'保存':'添加存储'}</Button>
  </>}>
    <form id="store-form" className="stack" onSubmit={e=>{e.preventDefault();save()}}>
      {id?<Facts data={{后端:backends[type]?.[0]||type,目标:storagePath(s),限速:stringValue(s.bwlimit)}}/>:
        <Field label="存储 ID"><input required pattern="[a-zA-Z][a-zA-Z0-9_.\-]*" autoCapitalize="none" value={v.storage} onChange={e=>update('storage',e.target.value)}/></Field>}
      {!plugin&&(!id||is('rbd','cephfs'))&&connection.some(selectable)&&<Field label="扫描节点"><select value={node} onChange={e=>host(e.target.value)}>{nodes.map(n=><option key={n}>{n}</option>)}</select></Field>}
      {is('rbd','cephfs')&&<>
        <label className="actions"><input type="checkbox" checked={external} disabled={!!id} onChange={e=>toggle(e.target.checked)}/>外部 Ceph 集群</label>
        {external&&['monhost','username','keyring'].map(field)}
      </>}
      {!id&&is('lvm')&&<>
        <Field label="卷组来源"><select value={baseId} onChange={e=>{foundation(e.target.value);update('base','')}}><option value="">现有卷组</option>
          {(stores.data??[]).filter(o=>['iscsi','nvmeof'].includes(o.type)).map(o=><option key={o.storage} value={o.storage}>{join(o.type,o.storage)}</option>)}</select></Field>
        {baseId&&<><State {...volumes} retry={volumes.reload}/><Field label="基础卷"><select required value={v.base||''} onChange={e=>update('base',e.target.value)}><option value="">请选择</option>
          {volumes.data?.map(o=><option key={o.volid} value={o.volid}>{join(o.volid,bytes(o.size))}</option>)}</select></Field></>}
      </>}
      {!id&&is('nvmeof')&&<Field label="发现地址"><input placeholder="10.0.0.20:8009" value={portal} onChange={e=>discover(e.target.value)}/></Field>}
      {connection.map(field)}
      {is('nfs')&&<Field label="NFS 版本"><select value={v.options?.match(/(?:^|,)vers=([^,]+)/)?.[1]||''} onChange={e=>update('options',[...(v.options||'').split(',').filter(x=>x&&!x.startsWith('vers=')),e.target.value?'vers='+e.target.value:''].filter(Boolean).join(','))}><option value="">自动</option>{['3','4','4.1','4.2'].map(x=><option key={x}>{x}</option>)}</select></Field>}
      {!!supported.length&&(is('iscsi','nvmeof')?<>{fieldContent()}</>:multi('content','内容',supported,contentNames))}
      {is('pbs')&&<Section title="客户端加密"><div className="stack">
        {s['encryption-key']&&<><Facts data={{当前密钥:s['encryption-key']}}/><label className="actions"><input type="checkbox" checked={unlock} onChange={e=>{allow(e.target.checked);choose('keep')}}/>允许替换或删除密钥</label></>}
        {(!s['encryption-key']||unlock)&&<Field label="密钥来源"><select value={crypt} onChange={e=>choose(e.target.value)}>
          <option value="keep">{s['encryption-key']?'保留密钥':'不加密'}</option><option value="autogen">生成新密钥</option><option value="import">导入密钥文件</option>{s['encryption-key']&&<option value="delete">移除密钥</option>}
        </select></Field>}
        {crypt==='import'&&<Button onClick={()=>void attempt(async()=>update('encryption-key',await native('readText',{limit:65536})))}>{v['encryption-key']?'重新选择密钥':'选择密钥文件'}</Button>}
        {crypt!=='keep'&&<small>请单独保管每一代密钥。丢失密钥将无法恢复对应备份。</small>}
      </div></Section>}
      {wantsBackup&&<Fold name="备份保留"><div className="retention">{Object.entries(periods).map(([k,t])=><Field key={k} label={t}><input type="number" min="1" placeholder="继承" value={retention['keep-'+k]||''} onChange={e=>{
        const next={...retention,['keep-'+k]:e.target.value};delete next['keep-all']
        update('prune-backups',Object.entries(next).filter(([,n])=>n).map(([name,n])=>name+'='+n).join(','))
      }}/></Field>)}</div></Fold>}
      <Fold name={v.nodes?'仅限 '+v.nodes:'全部节点'}>
        {multi('nodes','留空表示全部节点',nodes)}
        {v.nodes&&<Button onClick={()=>update('nodes','')}>恢复全部节点</Button>}
      </Fold>
      <Fold name="高级选项">{advanced.map(field)}{(!plugin||schema.disable)&&field('disable')}</Fold>
      <State error={err}/>
    </form>
    {hits&&scanTarget&&<Sheet title={'扫描结果 · '+node} onClose={()=>found(undefined)}>
      <State empty={!hits.records.length}/><Group>{hits.records.map((row,i)=>{
        const value=row[titles[scanTarget]||scanTarget]
        return <Row key={i} title={value} sub={join(row.comment,row.description,row.options,String(row.portals||''))} onClick={()=>{
          update(scanTarget,value,row.portals?{portals:String(row.portals)}:{});found(undefined)
        }}/>
      })}</Group>
    </Sheet>}
  </Sheet>
  function fieldContent(){
    active.push('content')
    return <Field label={type==='iscsi'?'LUN 用途':'命名空间用途'}><select value={v.content==='none'?'none':'images'} onChange={e=>update('content',e.target.value)}><option value="images">直接连接虚拟机</option><option value="none">仅作 LVM 基础卷</option></select></Field>
  }
}
function Fold({name,children}:{name:string,children:ReactNode}){
  return <details className="infra-editor-section"><summary>{name}</summary><div className="stack">{children}</div></details>
}
function PrivateKey({text,id,close}:{text:string,id:string,close:()=>void}){
  const [saved,confirm]=useState(false),[msg,notify]=useState('')
  const missing=text==='missing'
  async function perform(op:string){
    try{
      if(op==='copy')await navigator.clipboard.writeText(text)
      else await native(op,{text,filename:id+'.enc',mime:'application/json'})
      notify(op==='copy'?'已复制，请用后清空剪贴板':'请核对文件或打印结果')
    }catch(e){notify((e as Error).message)}
  }
  return <Sheet title="保存 PBS 密钥" onClose={()=>{if(saved||missing)close()}} footer={<Button disabled={!saved&&!missing} onClick={close}>完成</Button>}>
    {missing?<p role="alert">配置已提交，但服务器没有返回密钥。请在节点上核对并备份对应的客户端密钥，再启用备份任务。</p>:
    <div className="stack"><ShieldCheck/><p>保留离线副本。丢失密钥将无法恢复加密备份。</p>
      <Button variant="primary" onClick={()=>void perform('saveText')}>保存密钥文件</Button>
      <div className="actions"><Button onClick={()=>void perform('printKey')}>打印</Button><Button onClick={()=>void perform('copy')}>复制</Button></div>
      <details><summary>查看原文</summary><pre className="log">{text}</pre></details>
      <small role="status">{msg}</small><label className="actions"><input type="checkbox" checked={saved} onChange={e=>confirm(e.target.checked)}/>已安全保存密钥</label>
    </div>}
  </Sheet>
}
