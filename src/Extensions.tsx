import {useState} from 'react'
import {Activity, Bell, Cable, Database, Disc3, Network, ShieldCheck, type LucideIcon} from 'lucide-react'
import {enc, useApp, useQuery, type Params} from './core'
import {Button, Field, Row, State} from './ui'
import {choice, Editor, join, names, note, Records, Selector, text, yesNo, type Input, type Item} from './infra/shared'
import {Disks, Ceph} from './Disks'
import {AccessExtras} from './AccessExtras'

export const categories:Record<string,[string,LucideIcon]>={
  disks:['本地存储池',Disc3],ceph:['Ceph',Database],sdn:['软件定义网络',Network],mapping:['资源映射',Cable],
  auth:['认证与证书',ShieldCheck],notifications:['通知与匹配规则',Bell],metrics:['指标服务器',Activity],
}
export function Extensions({category}:{category:string}){
  const {resources}=useApp()
  const nodes=resources.filter(r=>r.type==='node')
  const [selected,choose]=useState('')
  const node=selected||nodes.find(n=>n.status==='online')?.node||nodes[0]?.node
  const Part=({disks:Disks,ceph:Ceph,auth:AccessExtras} as Record<string,typeof Disks>)[category]
  if(Part)return <div className="stack">
    <Field label="节点"><select value={node} onChange={e=>choose(e.target.value)}>{nodes.map(n=><option key={n.node}>{n.node}</option>)}</select></Field>
    {node?<Part key={node} node={node}/>:<State empty/>}
  </div>
  if(category==='metrics')return <MetricsServers/>
  if(category==='mapping')return <Mappings/>
  if(category==='notifications')return <Notifications/>
  return <SDN/>
}

const disable=choice('disable','禁用',yesNo)
const secret=(key:string,label:string,required=false):Input=>({key,label,kind:'password',required})
const multi=(key:string,label:string,placeholder?:string,required=false):Input=>({key,label,placeholder,required,kind:'textarea',hint:'每行一条',clear:'delete'})
const typed=(types:string[])=>({...choice('type','类型',names(types),types[0]),required:true})
const port:Input={key:'port',label:'端口',kind:'number',min:1}
const server=text('server','服务器',undefined,true)
const keyOptions=['target','map','mailto','mailto-user','match-severity','match-field','match-calendar']
function Collection({path,title,id,fields,sub,extra,params}:{
  path:string,title:string,id:string,fields:(create:boolean)=>Input[],sub:(i:Item)=>string,
  extra?:(item:Item)=>React.ReactNode,params?:Params
}){
  return <Records title={title} path={path} create="添加" params={params}
    row={(i,select)=><Row title={i[id]} sub={sub(i)} end={i.disable?'已禁用':undefined} onClick={select}/>}
    details={(item,close,reload)=>{
      const create=!item[id], name=item[id], full=create?path:path+'/'+enc(name)
      const target=create?'添加'+title:name
      const source={...item}
      for(const key of keyOptions)if(Array.isArray(source[key]))source[key]=source[key].join('\n')
      return <Editor title={target} onClose={close} after={reload} source={source}
        fields={[...(create?[text(id,'名称',undefined,true)]:[]),...fields(create)]}
        request={{path:full,method:create?'POST':'PUT',title:(create?'添加':'保存')+title,detail:name,params:!create&&item.digest?{digest:item.digest}:{}}}
        remove={create?undefined:{path:full,method:'DELETE',title:'删除'+title,detail:name}}
        transform={values=>{
          for(const key of keyOptions)if(values[key])values[key]=String(values[key]).split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
          return values
        }}>{!create&&extra?.(item)}</Editor>
    }}/>
}
function Mappings(){
  const [type,select]=useState('pci')
  const examples:Record<string,string>={pci:'node=pve-01,path=0000:01:00.0,id=8086:125c,iommugroup=12',usb:'node=pve-01,id=1234:5678',dir:'node=pve-01,path=/mnt/data'}
  return <div className="stack">
    <Selector labels={{pci:'PCI 设备',usb:'USB 设备',dir:'目录'}} value={type} onChange={select}/>
    <Collection key={type} path={'/cluster/mapping/'+type} title="资源映射" id="id"
      sub={i=>i.description||join(...(i.map??[]))}
      fields={()=>[multi('map','映射',examples[type],true),text('description','描述'),...(type==='pci'?[choice('mdev','支持介质设备',yesNo)]:[])]}/>
  </div>
}
function Notifications(){
  const {run}=useApp()
  const [type,select]=useState('smtp')
  const all:Record<string,string>={smtp:'SMTP',sendmail:'Sendmail',gotify:'Gotify',webhook:'Webhook',matchers:'匹配规则'}
  const match=type==='matchers'
  return <div className="stack">
    <Selector labels={all} value={type} onChange={select}/>
    <Collection title={all[type]} key={type} path={'/cluster/notifications/'+(match?type:'endpoints/'+type)} id="name"
      sub={i=>join(i.server||i.url||i.target?.join('、'),i.comment)}
      extra={i=>!match&&<Button onClick={()=>void run({title:'发送测试通知',detail:i.name,path:'/cluster/notifications/targets/'+enc(i.name)+'/test'})}>发送测试通知</Button>}
      fields={create=>{
        let fields:Input[]=[]
        if(type==='smtp')fields=[server,port,choice('mode','传输方式',names(['tls','starttls','insecure'])),text('username','用户名'),secret('password','密码')]
        if(type==='sendmail'||type==='smtp')fields.push(text('from-address','发件人邮箱',undefined,type==='smtp'),text('author','发件人名称'),multi('mailto','收件人邮箱'),multi('mailto-user','收件人用户 ID','admin@pve'))
        if(type==='gotify')fields=[server,secret('token','令牌',create)]
        if(type==='webhook')fields=[text('url','URL',undefined,true),{...choice('method','方法',{post:'POST',get:'GET',put:'PUT'},'post'),required:true},{key:'body',label:'请求体（Base64）',kind:'textarea'}]
        if(match)fields=[multi('target','目标名称'),choice('mode','匹配方式',{all:'全部满足',any:'任一满足'}),multi('match-severity','严重级别','warning'),multi('match-field','字段','exact:type=vzdump'),multi('match-calendar','时间条件','08:00-22:00')]
        return [...fields,note,disable]
      }}/>
  </div>
}
function SDN(){
  const {run}=useApp()
  const [type,select]=useState('zones'),[net,setNet]=useState('')
  const vnets=useQuery<Item[]>(type==='subnets'?'/cluster/sdn/vnets':'',{pending:1})
  const vnet=net||vnets.data?.[0]?.vnet
  const subnets=type==='subnets'
  const labels:Record<string,string>={zones:'区域',vnets:'VNet',subnets:'子网',controllers:'控制器',ipams:'IPAM'}
  const ids:Record<string,string>={zones:'zone',vnets:'vnet',subnets:'subnet',controllers:'controller',ipams:'ipam'}
  const path='/cluster/sdn/'+(subnets?'vnets/'+enc(vnet)+'/subnets':type)
  return <div className="stack">
    <Selector labels={labels} value={type} onChange={select}/>
    {subnets&&<><Field label="VNet"><select value={vnet||''} onChange={e=>setNet(e.target.value)}>{vnets.data?.map(i=><option key={i.vnet}>{i.vnet}</option>)}</select></Field>
      <State {...vnets} empty={!vnets.data?.length} retry={vnets.reload}/></>}
    {(!subnets||vnet)&&<Collection key={path} path={path} title={labels[type]} id={ids[type]} params={type==='ipams'?undefined:{pending:1}}
      sub={i=>join(i.type,i.bridge,i.zone,i.alias,i.gateway,i.state)}
      fields={create=>{
        const types=(options:string[])=>create?[typed(options)]:[]
        switch(type){
          case 'zones':return [...types(['simple','vlan','qinq','vxlan','evpn','faucet']),text('bridge','网桥','vmbr0'),text('nodes','限制节点'),text('mtu','MTU'),text('tag','VLAN 标记'),text('peers','对端'),text('controller','控制器'),text('ipam','IPAM'),choice('dhcp','DHCP',{dnsmasq:'dnsmasq'})]
          case 'vnets':return [text('zone','区域',undefined,true),text('alias','别名'),text('tag','网络标记'),choice('vlanaware','感知 VLAN',yesNo),choice('isolate-ports','端口隔离',yesNo)]
          case 'subnets':return [...types(['subnet']),text('gateway','网关'),choice('snat','SNAT',yesNo),text('dhcp-dns-server','DNS 服务器')]
          case 'controllers':return [...types(['bgp','evpn','isis','faucet']),text('asn','自治系统号'),text('peers','对端'),text('node','节点'),text('loopback','环回地址')]
          default:return [...types(['pve','phpipam','netbox']),text('url','URL'),text('section','分区'),text('fingerprint','证书指纹'),secret('token','令牌')]
        }
      }}/>}
    <Button onClick={()=>void run({title:'应用 SDN 配置',detail:'集群将应用所有待生效的网络变更，连接可能中断。',method:'PUT',path:'/cluster/sdn',danger:true})}>应用待生效配置</Button>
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
  return <Editor title={item.id||'添加指标服务器'} source={q.data} onClose={close} after={reload}
    fields={[...(create?[text('id','名称',undefined,true),typed(['influxdb','graphite','opentelemetry'])]:[]),server,{...port,required:true},
      {...choice('proto','Graphite 协议',names(['udp','tcp'])),when:v=>(item.type||v.type)==='graphite'},
      ...[choice('influxdbproto','协议',names(['udp','http','https'])),text('organization','组织'),text('bucket','存储桶'),secret('token','令牌')].map(f=>({...f,when:(v:Item)=>(item.type||v.type)==='influxdb'})),
      {...text('otel-path','OTLP 路径'),when:v=>(item.type||v.type)==='opentelemetry'},disable]}
    request={{title:'保存指标服务器',path:create?path:full,method:create?'POST':'PUT'}}
    pathFor={v=>create?path+'/'+enc(v.id):full}
    transform={params=>{delete params.id;return params}}
    remove={create?undefined:{title:'删除指标服务器',detail:item.id,method:'DELETE',path:full}}/>
}
