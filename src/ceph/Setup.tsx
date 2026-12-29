import {useId,useState} from 'react'
import {Settings2} from 'lucide-react'
import {api,enc,useApp,useQuery} from '../core'
import {Button,Field,Group,Row,Sheet,State} from '../ui'
import {flag,join,type Item} from '../infra/shared'
import {nodePath,submit} from '../guest/fields'
import {cephPath,clusterPath,latestVersion,recommendedMinimum,setupStage} from './model'

type SetupProps={node:string,stage:'install'|'configure',reload:()=>void}
export function Setup({node,stage,reload}:SetupProps){
  const [visible,show]=useState(false)
  const title=stage==='install'?'安装 Ceph':'初始化 Ceph'
  return <>
    <Group><Row icon={Settings2} title={title} sub={node+' · '+(stage==='install'?'尚未安装软件':'尚未初始化集群')} onClick={()=>show(true)}/></Group>
    <Button onClick={reload}>重新检测安装与配置状态</Button>
    {visible&&<Sheet title={title} onClose={()=>show(false)}>
      {stage==='install'?<Install node={node}/>:<Configure node={node} reload={reload} close={()=>show(false)}/>}
    </Sheet>}
  </>
}

const repository:Record<string,string>={enterprise:'企业订阅','no-subscription':'免订阅',test:'测试',manual:'手动配置'}
const hints:Record<string,string>={enterprise:'需要有效订阅。','no-subscription':'适合非生产环境。',test:'仅供测试。',manual:'使用节点上已配置的软件源。'}
function Install({node}:{node:string}){
  const {resources,open,demo,profile}=useApp()
  const root=profile.user==='root@pam'&&!profile.token
  const host=resources.find(r=>r.type==='node'&&r.node===node)
  const releases=useQuery<Item[]>(cephPath(node)+'/releases')
  const metadata=useQuery<Item>(clusterPath+'/metadata',{scope:'versions'})
  const newest=latestVersion(metadata.data,node)
  const choices=(releases.data||[]).filter(r=>flag(r.available))
  const [selected,choose]=useState('')
  const [repo,set]=useState('enterprise')
  const current=choices.find(r=>r.release===selected)||choices.find(r=>parseInt(r.version)===parseInt(newest))||choices.find(r=>flag(r['is-default']))||choices[0]
  const preview=flag(current?.unsupported)
  const source=preview&&repo==='enterprise'?'no-subscription':repo
  return <div className="stack">
    <State {...releases} retry={releases.reload} empty={!choices.length}/>
    <small>{newest?'集群已安装的最高版本 · '+newest:'未检测到集群版本'}</small>
    {current&&<>
      <Field label="安装版本"><select value={current.release} onChange={e=>choose(e.target.value)}>
        {choices.map(r=><option key={r.release} value={r.release}>{join(r.release,r.version)}</option>)}
      </select></Field>
      {preview&&<small className="danger-text">技术预览版，暂不提供企业软件源。</small>}
      <Field label="软件源" hint={hints[source]}><select value={source} onChange={e=>set(e.target.value)}>
        {Object.entries(repository).filter(([k])=>!preview||k!=='enterprise').map(([k,label])=><option key={k} value={k}>{label}</option>)}
      </select></Field>
      <Button variant="primary" disabled={!root||!host||demo||metadata.loading} onClick={()=>host&&open({kind:'console',resource:host,
        cmd:'ceph_install',opts:['--version',current.release,'--repository',source].join('\0')})}>在 {node} 打开安装终端</Button>
      <small>{root?'按终端提示完成安装后，返回重新检测。':'安装终端需要 root@pam 会话。'}</small>
    </>}
  </div>
}

export function ReplicaFields({size=3,minimum=2,initializing=false,creating=false}:{size?:number,minimum?:number,initializing?:boolean,creating?:boolean}){
  const [copies,set]=useState(String(size))
  const [min,change]=useState(String(minimum))
  const lower=initializing||creating&&Number(minimum)!==1?2:1
  return <>
    <div className="guest-pair">
      <Field label="副本数"><input type="number" required inputMode="numeric" name="size" min={2} max={7} value={copies}
        onChange={e=>{const s=e.target.value;set(s);if(+s>=2&&+s<=7)change(String(recommendedMinimum(+s,initializing)))}}/></Field>
      <Field label="最小副本数"><input type="number" required inputMode="numeric" name="min_size" min={lower} max={initializing?Math.min(+copies,4):+copies} value={min} onChange={e=>change(e.target.value)}/></Field>
    </div>
    {(+min===1||+min<+copies/2)&&<small className="danger-text">最小副本数偏低，故障时仍接受写入可能导致数据丢失。</small>}
  </>
}

function Configure({node,reload,close}:{node:string,reload:()=>void,close:()=>void}){
  const {run}=useApp()
  const id=useId()
  const network=useQuery<Item[]>(nodePath(node)+'/network',{type:'include_sdn'})
  const base=cephPath(node)
  const create=()=>void run({title:'创建首个监视器',detail:'MON · '+node,path:base+'/mon/'+enc(node),after:()=>{close();reload()}})
  const [initialized,mark]=useState(false)
  if(initialized)return <div className="stack"><p>已初始化集群。首个监视器将部署到 {node}。</p><Button onClick={create}>创建监视器</Button></div>
  return <form className="stack" onSubmit={submit(async v=>{
    const ok=await run({title:'初始化 Ceph',path:base+'/init',danger:true,detail:join(node,v.network,v['cluster-network'],v.size+' 副本','最少 '+v.min_size),
      params:{network:v.network,'cluster-network':v['cluster-network']||undefined,size:v.size,min_size:v.min_size},
      preflight:async()=>{
        try{await api(base+'/status')}catch(e){if(setupStage((e as Error).message)==='configure')return;throw e}
        throw new Error('集群已初始化，请重新检测。')
      }})
    if(ok){mark(true);create()}
  })}>
    <datalist id={id}>{network.data?.flatMap(n=>[n.cidr,n.cidr6].filter(Boolean).map(c=><option key={n.iface+c} value={c}>{n.iface}</option>))}</datalist>
    <Field label="公共网络" hint="可选节点地址或输入 IP/CIDR"><input required name="network" list={id} placeholder="10.0.0.0/24" autoCapitalize="none"/></Field>
    <Field label="集群网络"><input name="cluster-network" list={id} placeholder="沿用公共网络" autoCapitalize="none"/></Field>
    <ReplicaFields initializing/>
    <small>初始化后将在 {node} 确认创建首个 MON。</small>
    <Button type="submit" variant="primary">初始化集群</Button>
  </form>
}
