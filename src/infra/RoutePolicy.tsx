import {useState} from 'react'
import {enc,useApp,useQuery,type Params} from '../core'
import {Button,Facts,Row,Sheet,State} from '../ui'
import {choice,Editor,join,names,Records,text,type Input,type Item} from './shared'
import {Pending} from './SDN'
import {pack,Rows,unpack} from './Rows'
import {property} from './property'

const prefix='/cluster/sdn/prefix-lists',routes='/cluster/sdn/route-maps/entries'
const actions:Item={permit:'允许',deny:'拒绝'}
const action={...choice('action','动作',actions,'permit'),required:true}
const number=(key:string,label:string,min:number,max?:number):Input=>({key,label,kind:'number',min,max,clear:'delete'})
export function RoutePolicy({kind}:{kind:string}){
  if(kind==='route')return <Records title="路由映射" path={routes} params={{pending:1}} create="添加"
    row={(r,open)=><Row title={join(r['route-map-id'],'#'+r.order)} sub={join(actions[r.action],r.call&&'调用 '+r.call,r.state)} onClick={open}/>}
    details={(item,close,reload)=><RouteEntry {...{item,close,reload}}/>}/>
  return <Records title="前缀列表" path={prefix} params={{pending:1}} create="创建"
    row={(r,open)=><Row title={r.id} sub={r.state} onClick={open}/>}
    details={(item,close,reload)=><PrefixList {...{item,close,reload}}/>}/>
}
type Props={item:Item,close:()=>void,reload:()=>void}
function PrefixList({item,close,reload}:Props){
  const {run}=useApp()
  if(!item.id)return <Editor title="创建前缀列表" fields={[text('id','名称',undefined,true)]} onClose={close} after={reload}
    request={{path:prefix,title:'创建前缀列表'}}/>
  const path=prefix+'/'+enc(item.id)
  const entries=path+'/entries'
  if(item.state==='deleted')return <Sheet title={item.id} onClose={close}><Pending item={item}/></Sheet>
  return <Sheet title={item.id} onClose={close} footer={
    <Button variant="danger" onClick={()=>void run({title:'删除前缀列表 '+item.id,path,method:'DELETE',danger:true,after:()=>{close();reload()}})}>删除列表</Button>}>
    <Records path={entries} create="添加" title="匹配顺序"
      row={(r,open)=><Row title={join('#'+r.seq,r.prefix)} sub={join(actions[r.action],r.ge!=null?'长度 ≥ '+r.ge:'',r.le!=null?'长度 ≤ '+r.le:'')} onClick={open}/>}
      details={(r,hide,refresh)=>{
        const target=entries+(r.seq?'/'+enc(r.seq):'')
        return <Editor title={r.seq?'编辑 #'+r.seq:'添加前缀'} fields={[
          {...number('seq','序号',1),placeholder:'自动分配'},action,text('prefix','地址前缀','10.0.0.0/8',true),
          number('ge','最短前缀长度',0,128),number('le','最长前缀长度',0,128)]}
          validate={v=>v.ge&&v.le&&+v.ge>+v.le?'最短长度不能超过最长长度':undefined}
          transform={p=>({...p,delete:p.delete?String(p.delete).split(','):undefined})}
          source={r} onClose={hide} after={()=>{refresh();reload()}}
          request={{path:target,method:r.seq?'PUT':'POST',title:'保存前缀',params:{digest:r.digest}}}
          remove={r.seq?{title:'删除前缀 '+r.prefix,path:target,method:'DELETE'}:undefined}/>
      }}/>
  </Sheet>
}
const controls={match:['route-type','vni','ip-address-prefix-list','ip6-address-prefix-list','ip-next-hop-prefix-list','ip6-next-hop-prefix-list','ip-next-hop-address','ip6-next-hop-address','metric','local-preference','peer','tag'],
  set:['ip-next-hop-peer-address','ip-next-hop','ip-next-hop-unchanged','ip6-next-hop-peer-address','ip6-next-hop-prefer-global','ip6-next-hop','local-preference','tag','weight','metric','src']}
const needsValue=(row:Item)=>!['ip-next-hop-peer-address','ip-next-hop-unchanged','ip6-next-hop-peer-address','ip6-next-hop-prefer-global'].includes(row.key)
function RouteEntry({item,close,reload}:Props){
  const id=item['route-map-id']
  const path=id?routes+'/'+enc(id)+'/entry/'+enc(item.order):routes
  const q=useQuery(id&&item.state!=='deleted'?path:'')
  if(id&&!q.data)return <Sheet title={id} onClose={close}>{item.state==='deleted'?<Pending item={item}/>:<State {...q} retry={q.reload}/>}</Sheet>
  return <RouteForm {...{path,close,reload}} item={{...item,...q.data}}/>
}
function RouteForm({item,close,reload,path}:Props&{path:string}){
  const id=item['route-map-id']
  const prefixes=useQuery<Item[]>(prefix),maps=useQuery<Item[]>('/cluster/sdn/route-maps')
  const [match,matchUpdate]=useState<Item[]>(()=>unpack(item.match))
  const [assign,setUpdate]=useState<Item[]>(()=>unpack(item.set))
  const exit=property(item['exit-action'])
  const jump=(v:Item)=>v.exit==='on-match-goto'||v.exit==='continue'
  const rows=(kind:'match'|'set')=><Rows title={kind==='match'?'匹配条件':'设置属性'}
    rows={kind==='match'?match:assign} set={kind==='match'?matchUpdate:setUpdate} fields={[
      {...choice('key','字段',names(controls[kind])),required:true},
      {...text('value','值',undefined,true),when:needsValue,suggestions:r=>r.key?.endsWith('prefix-list')?(prefixes.data||[]).map(p=>p.id):[]} ]}/>
  function transform(p:Params,v:Item){
    const remove=String(p.delete||'').split(',').filter(Boolean)
    for(const [k,items] of [['match',match],['set',assign]] as const){
      if(items.length)p[k]=pack(items.map(row=>needsValue(row)?row:{key:row.key}))
      else if(item[k]?.length)remove.push(k)
    }
    if(v.exit)p['exit-action']='key='+v.exit+(jump(v)?',value='+v.go:'')
    else if(item['exit-action'])remove.push('exit-action')
    delete p.exit;delete p.go
    p.delete=remove.length?remove:undefined
    return p
  }
  return <Editor title={id?join(id,'#'+item.order):'添加路由映射'} fields={[
    {...text('route-map-id','名称',undefined,true),when:()=>!id,suggestions:maps.data?.map(m=>m.id)},
    {...number('order','顺序',0,65535),when:()=>!id,required:true},action,
    {...text('call','调用其他映射'),clear:'delete',suggestions:maps.data?.map(m=>m.id).filter(v=>v!==id)},
    choice('exit','退出策略',{'on-match-goto':'匹配时跳到指定条目','on-match-next':'匹配时继续下一条',continue:'继续到指定条目'}),
    {...number('go','目标序号',0,65535),when:jump,required:true}]}
    source={{...item,exit:exit.key,go:exit.value}} onClose={close} after={reload} transform={transform}
    renderField={k=>k==='action'?<>{rows('match')}{rows('set')}</>:null}
    request={{title:'保存路由映射',path,method:id?'PUT':'POST',params:{digest:item.digest}}}
    remove={id?{title:'删除 '+id+' #'+item.order,path,method:'DELETE'}:undefined}>
    {id&&<Facts data={{映射:id,顺序:item.order}}/>}
    <Pending item={item}/>
  </Editor>
}
