import {useState} from 'react'
import {enc, useApp, useQuery} from './core'
import {Button, Field, Row, State} from './ui'
import {choice, Editor, join, names, Records, Selector, text, yesNo, type Input, type Item} from './infra/shared'
import {Disks} from './Disks'
import {Ceph} from './Ceph'
import {SDNActions, SDNObjects, SDNStatus, NetworkPermissions,SDNObject} from './infra/SDN'
import {Networks,NetworkForm,Leases,Bridges} from './infra/Networks'
import {Fabrics} from './infra/Fabrics'
import {RoutePolicy} from './infra/RoutePolicy'
import {AccessExtras} from './AccessExtras'
import {Mappings} from './infra/Mappings'
import {Notifications} from './infra/Notifications'
import {decode64,encode64} from './infra/property'

export function Extensions({category,initial}:{category:string,initial?:string}){
  const {resources}=useApp()
  const nodes=resources.filter(r=>r.type==='node')
  const [selected,choose]=useState('')
  const node=selected||nodes.find(n=>n.status==='online')?.node||nodes[0]?.node
  const Part=({disks:Disks,ceph:Ceph,auth:AccessExtras} as Record<string,typeof Disks>)[category]
  if(Part)return <div className="stack">
    {node&&<Field label="节点"><select value={node} onChange={e=>choose(e.target.value)}>{nodes.map(n=><option key={n.node}>{n.node}</option>)}</select></Field>}
    {node||category==='auth'||category==='ceph'?<Part key={node} node={node||''}/>:<State empty/>}
  </div>
  if(category==='metrics')return <MetricsServers/>
  if(category==='mapping')return <Mappings/>
  if(category==='notifications')return <Notifications/>
  return <SDN initial={initial}/>
}

const disable=choice('disable','禁用',yesNo)
const secret=(key:string,label:string,required=false):Input=>({key,label,kind:'password',required})
const typed=(types:string[])=>({...choice('type','类型',names(types),types[0]),required:true})
const port:Input={key:'port',label:'端口',kind:'number',min:1}
const server=text('server','服务器',undefined,true)
const sdnTabs:Record<string,Record<string,string>>={
  network:{zones:'区域',vnets:'VNet',subnets:'子网',controllers:'控制器',permissions:'权限'},
  addr:{leases:'地址分配',ipams:'IPAM',dns:'DNS'},
  routes:{fabric:'Fabric',prefix:'前缀列表',route:'路由映射'},
  status:{state:'运行状态',bridges:'网桥',ip:'IP-VRF',mac:'MAC-VRF'}
}
function SDN({initial}:{initial?:string}){
  const {back,refresh}=useApp()
  const [group,change]=useState('network'),[type,select]=useState('zones')
  const [revision,reload]=useState(0)
  if(initial){
    if(initial.startsWith('zone/'))return <SDNObject kind="zones" item={{zone:initial.slice(5)}} close={back} reload={refresh}/>
    return <NetworkForm kind="vnets" path="/cluster/sdn/vnets" item={{vnet:initial.replace(/^vnet\//,'')}} close={back} reload={refresh}/>
  }
  return <div className="stack">
    <Selector labels={{network:'网络',addr:'地址',routes:'路由',status:'运行'}} value={group} onChange={v=>{change(v);select(Object.keys(sdnTabs[v])[0])}}/>
    <Field label="管理对象"><select value={type} onChange={e=>select(e.target.value)}>
      {Object.entries(sdnTabs[group]).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select></Field>
    <div className="stack" key={type+revision}>
      {type==='permissions'?<NetworkPermissions/>:type==='state'?<SDNStatus/>:type==='zones'||type==='controllers'||type==='dns'?
        <SDNObjects kind={type}/>:type==='leases'?<Leases/>:group==='status'?<Bridges kind={type}/>:
        type==='fabric'?<Fabrics/>:group==='routes'?<RoutePolicy kind={type}/>:<Networks kind={type}/>}
    </div>
    {group!=='status'&&type!=='permissions'&&type!=='leases'&&<SDNActions after={()=>reload(n=>n+1)}/>}
  </div>
}
function MetricsServers(){
  const path='/cluster/metrics/server'
  return <Records title="指标服务器" path={path} create="添加" row={(i,select)=><Row title={i.id} sub={join(i.type,i.server+':'+i.port)} onClick={select}/>}
    details={(i,close,reload)=><MetricsEditor path={path} item={i} close={close} reload={reload}/>}/>
}
function MetricsEditor({path,item,close,reload}:{path:string,item:Item,close:()=>void,reload:()=>void}){
  const create=!item.id, full=path+'/'+enc(item.id||'')
  const q=useQuery(create?'':full)
  if(!create&&!q.data)return <div><State {...q} retry={q.reload}/><Button onClick={close}>取消</Button></div>
  const source={...q.data}
  const json=['otel-headers','otel-resource-attributes']
  for(const key of json)if(source[key]){
    try{source[key]=decode64(source[key])}
    catch{return <div><State error="无法读取 OpenTelemetry 高级配置"/><Button onClick={close}>返回</Button></div>}
  }
  const type=(v:Item)=>item.type||v.type
  const graphite=(v:Item)=>type(v)==='graphite'
  const influx=(v:Item)=>type(v)==='influxdb'
  const otel=(v:Item)=>type(v)==='opentelemetry'
  const http=(v:Item)=>influx(v)&&['http','https'].includes(v.influxdbproto)
  const num=(key:string,label:string,min:number,max?:number):Input=>({key,label,kind:'number',min,max,clear:'delete'})
  return <Editor title={item.id||'添加指标服务器'} source={source} onClose={close} after={reload}
    fields={[...(create?[text('id','名称',undefined,true),typed(['influxdb','graphite','opentelemetry'])]:[]),server,{...port,required:true,max:65535},disable,
      {...choice('proto','Graphite 协议',names(['udp','tcp']),'udp'),when:graphite},
      {...text('path','指标前缀','proxmox.cluster'),when:graphite,clear:'delete'},
      {...choice('influxdbproto','InfluxDB 协议',names(['udp','http','https']),'udp'),when:influx},
      {...num('mtu','UDP MTU',512,65536),when:v=>graphite(v)&&v.proto!=='tcp'||influx(v)&&!http(v)},
      {...num('timeout','超时（秒）',0),when:v=>graphite(v)&&v.proto==='tcp'||http(v)},
      ...[text('organization','组织'),text('bucket','存储桶'),text('api-path-prefix','API 路径前缀')].map(f=>({...f,when:http,clear:'delete' as const})),
      {...secret('token','令牌'),when:http},
      {...choice('verify-certificate','验证证书',yesNo,'1'),when:v=>http(v)&&v.influxdbproto==='https'},
      {...num('max-body-size','批量请求上限（字节）',1),when:http},
      {...choice('otel-protocol','协议',names(['https','http']),'https'),when:otel},
      {...text('otel-path','OTLP 路径','/v1/metrics'),when:otel,clear:'delete'},
      {...num('otel-timeout','超时（秒）',1,10),when:otel},
      {...choice('otel-verify-ssl','验证 TLS 证书',yesNo,'1'),when:v=>otel(v)&&v['otel-protocol']!=='http'},
      {...num('otel-max-body-size','请求体上限（字节）',1024),when:otel},
      {...choice('otel-compression','压缩',{gzip:'Gzip',none:'不压缩'}),when:otel},
      {key:json[0],label:'HTTP 请求头（JSON）',section:'高级配置',kind:'textarea',when:otel,clear:'empty'},
      {key:json[1],label:'资源属性（JSON）',kind:'textarea',when:otel,clear:'empty'}]}
    validate={v=>{
      if(otel(v))for(const key of json)if(v[key].trim()){
        try{const obj=JSON.parse(v[key]);if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error()}
        catch{return (key===json[0]?'HTTP 请求头':'资源属性')+'必须是 JSON 对象'}
      }
    }}
    request={{title:'保存指标服务器',path:create?path:full,method:create?'POST':'PUT',params:{digest:source.digest}}}
    pathFor={v=>create?path+'/'+enc(v.id):full}
    transform={params=>{delete params.id;for(const key of json)if(params[key])params[key]=encode64(String(params[key]));return params}}
    remove={create?undefined:{title:'删除指标服务器',detail:item.id,method:'DELETE',path:full}}/>
}
