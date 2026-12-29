import {useState} from 'react'
import {Database,Plus,RefreshCw,Trash2} from 'lucide-react'
import {bytes,enc,percent,useApp,useQuery,type Params} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State} from '../ui'
import {join,type Item} from '../infra/shared'
import {Choice,Fold,Num} from '../guest/FormParts'
import {Check,submit} from '../guest/fields'
import {ReplicaFields} from './Setup'
import {cephPath,type Events} from './model'

const poolType:Record<string,string>={replicated:'复制池',erasure:'纠删码池'}
export function Pools({node}:{node:string}){
  const [selected,set]=useState<Item>()
  const q=useQuery<Item[]>(cephPath(node)+'/pool')
  const total=q.data?.reduce((n,p)=>n+Number(p.bytes_used||0),0)
  return <Section title="存储池" action={<div className="actions">
    <Button icon={Plus} variant="plain" onClick={()=>set({})}>创建</Button>
    <Button icon={RefreshCw} variant="plain" aria-label="刷新存储池" onClick={q.reload}/>
  </div>}>
    <State {...q} retry={q.reload} empty={!q.data?.length}/>
    {!!q.data?.length&&<Group>
      {q.data.map(p=><Row key={p.pool_name} title={'#'+p.pool+' · '+p.pool_name} icon={Database}
        sub={join(poolType[p.type]||p.type,Object.keys(p.application_metadata||{}).join('、'),p.pg_num+' PG')}
        end={<>{bytes(p.bytes_used)}<small>{percent(p.percent_used)}</small></>} onClick={()=>set(p)}/>)}
      <Row title="合计用量" end={bytes(total)}/>
    </Group>}
    {selected&&<Pool node={node} pool={selected} close={()=>set(undefined)} reload={q.reload}/>}
  </Section>
}

function Pool({node,pool:p,close,reload}:Events&{node:string,pool:Item}){
  const {run}=useApp()
  const name=p.pool_name,ec=p.type==='erasure'
  const base=cephPath(node)
  const path=base+'/pool'+(name?'/'+enc(name):'')
  const q=useQuery<Item>(name?path+'/status':base+'/cfg/value',name?undefined:{'config-keys':'global:osd-pool-default-size;global:osd-pool-default-min-size'})
  const rules=useQuery<Item[]>(ec?'':base+'/rules')
  const ruleNames=(rules.data||[]).map(d=>d.name).sort()
  const [cleanup,setCleanup]=useState(true)
  const [app,choose]=useState('rbd')
  const source=q.data||{}
  const size=source.size??source.global?.['osd-pool-default-size']??3
  const minimum=source.min_size??source.global?.['osd-pool-default-min-size']??2
  const done=()=>{close();reload()}
  return <Sheet title={name||'创建 Ceph 存储池'} onClose={close}>
    <div className="stack">
      <State loading={q.loading||rules.loading} error={q.error||rules.error} retry={()=>{q.reload();rules.reload()}}/>
      {name&&<Facts data={{'编号 / 类型':join(p.pool,poolType[p.type]||p.type),应用:source.application_list||Object.keys(p.application_metadata||{}).join('、'),
        'CRUSH 规则':join(p.crush_rule_name,'#'+p.crush_rule),'最优 PG 数':p.pg_num_final||'需启用 pg_autoscaler 模块',用量:join(bytes(p.bytes_used),percent(p.percent_used))}}/>}
      {q.data&&!q.loading&&<form className="stack" onSubmit={submit(v=>{
        const params:Params={}
        for(const [key,value] of Object.entries(v))if(value)params[key]=value
        if(v.target_size)params.target_size=Math.round(Number(v.target_size)*1073741824).toString()
        if(name&&!v.target_size_ratio&&source.target_size_ratio)params.target_size_ratio=0
        void run({title:name?'修改存储池 '+name:'创建存储池 '+v.name,path,method:name?'PUT':'POST',params,
          detail:[node,...Object.entries(params).map(([k,v])=>k+' · '+v),'降低副本数可能使数据失去冗余保护。'].join('\n'),
          danger:!!name||Number(v.min_size)<2,after:done})
      })}>
        {!name&&<>
          <Field label="名称"><input name="name" required pattern="[a-zA-Z0-9_.\-]+" autoCapitalize="none"/></Field>
          <Choice label="应用" name="application" choices={['rbd','cephfs','rgw']} onChange={choose}/>
          {app==='rbd'&&<Check name="add_storages">同时添加到 PVE 存储</Check>}
        </>}
        {ec?<small>纠删码池的副本数和 CRUSH 规则不可修改。</small>:<>
          <ReplicaFields size={size} minimum={minimum} creating={!name}/>
          <Choice key={ruleNames.join()} label="CRUSH 规则" name="crush_rule" choices={ruleNames} required initial={source.crush_rule||p.crush_rule_name||ruleNames[0]}/>
        </>}
        <div className="guest-pair">
          <Num label="PG 数" name="pg_num" min={1} max={32768} required initial={source.pg_num??128}/>
          <Num label="最小 PG 数" name="pg_num_min" max={32768} initial={source.pg_num_min}/>
        </div>
        <Choice label="自动调整 PG" name="pg_autoscale_mode" choices={{on:'开启',off:'关闭',warn:'仅提醒'}} initial={source.pg_autoscale_mode||'warn'}/>
        <Fold title="容量规划">
          <Num name="target_size_ratio" label="目标比例" initial={source.target_size_ratio} step={0.001} hint="多池按比例分配时优先于目标容量"/>
          <Num name="target_size" label="目标容量 (GiB)" initial={source.target_size==null?undefined:Number(source.target_size)/1073741824} step="any"/>
        </Fold>
        <Button type="submit" variant="primary">{name?'保存修改':'创建'}</Button>
      </form>}
      {name&&<Fold title="销毁存储池">
        <label className="guest-check"><input type="checkbox" checked={cleanup} onChange={e=>setCleanup(e.target.checked)}/>清理关联的 PVE 存储</label>
        <Button icon={Trash2} variant="danger" onClick={()=>void run({title:'销毁存储池 '+name,verify:name,delay:5,danger:true,path,method:'DELETE',
          detail:node+' · 该池中的全部对象将永久丢失。'+(cleanup?'同时清理关联的 PVE 存储。':''),params:{remove_storages:cleanup},after:done})}>销毁存储池</Button>
      </Fold>}
    </div>
  </Sheet>
}
