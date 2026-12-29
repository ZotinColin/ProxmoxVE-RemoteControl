import {useState,type ReactNode} from 'react'
import Markdown from 'markdown-to-jsx'
import {Clock3, Globe, MapPin, Notebook, PlugZap, ShieldCheck} from 'lucide-react'
import {resourcePath,useApp,useQuery,type Resource} from '../core'
import {Button,Field,Group,Row,Section,Sheet,State} from '../ui'
import {Editor,join,text,type Input,type Item} from './shared'
import {coordinates,properties,validIp} from './nodeConfig'
import {Certificates,Subscription} from '../AccessExtras'

const zones=['UTC',...Intl.supportedValuesOf('timeZone')]
const localTime=(value:number)=>value?new Date(value*1000).toLocaleString('zh-CN',{timeZone:'UTC',hour12:false}):''
const Link=({href,children}:{href?:string,children?:ReactNode})=><span style={{color:'var(--brand)',userSelect:'text'}}>{children}{href&&href!==children?' ('+href+')':''}</span>
export function NodeNotes({value}:{value:string}){
  return <div className="panel pad" style={{overflow:'auto',overflowWrap:'anywhere',userSelect:'text'}}>
    <Markdown options={{disableParsingRawHTML:true,overrides:{img:({alt}:{alt?:string})=><span>{alt}</span>,a:Link}}}>{value}</Markdown>
  </div>
}

export function Settings({r}:{r:Resource}){
  const base=resourcePath(r)
  const {run}=useApp()
  const [page,select]=useState('')
  const close=()=>select('')
  const dns=useQuery(base+'/dns')
  const time=useQuery(base+'/time',undefined,30000)
  const config=useQuery(base+'/config')
  const edit=page==='dns'?dns:page==='time'?time:config
  const options:Record<string,{title:string,fields:Input[]}>={
    dns:{title:'DNS 服务器',fields:[text('search','搜索域','home.arpa',true),text('dns1','首选 DNS'),text('dns2','备用 DNS'),text('dns3','其他 DNS')].map(f=>({...f,fixed:true}))},
    time:{title:'时区',fields:[{...text('timezone','搜索时区','Asia/Shanghai',true),suggestions:zones}]},
    config:{title:'节点选项',fields:[
      {...text('startall-onboot-delay','开机启动延迟（秒）','0–300'),min:0,kind:'number',clear:'delete'},
      {...text('wakeonlan','网络唤醒 MAC 地址','00:11:22:33:44:55'),clear:'delete'},
      {...text('ballooning-target','气球驱动内存目标（%）','默认 80'),min:0,kind:'number',clear:'delete'}
    ]},
    notes:{title:'节点备注',fields:[{key:'description',label:'Markdown',kind:'textarea',clear:'delete'}]}
  }
  function validate(v:Record<string,string>){
    if(page==='dns'&&[v.dns1,v.dns2,v.dns3].some(x=>x&&!validIp(x.trim())))return '请填写有效的 IPv4 或 IPv6 地址'
    if(page==='time'){try{new Intl.DateTimeFormat('zh-CN',{timeZone:v.timezone})}catch{return '请检查时区名称'}}
    if(page==='config'){
      if(+v['startall-onboot-delay']>300)return '启动延迟最多 300 秒'
      if(+v['ballooning-target']>100)return '内存目标应为 0–100%'
      if(v.wakeonlan&&!/^([a-f\d]{2}:){5}[a-f\d]{2}$/i.test(v.wakeonlan))return '请检查 MAC 地址'
    }
  }
  const location=properties(config.data?.location)
  const wake=properties(config.data?.wakeonlan,'mac')
  return <>
    <Group>
      <Row icon={Globe} title="DNS 服务器" sub={dns.error||join(dns.data?.search,dns.data?.dns1,dns.data?.dns2,dns.data?.dns3)} onClick={()=>select('dns')}/>
      <Row icon={Globe} title="主机名映射" sub="/etc/hosts" onClick={()=>select('hosts')}/>
      <Row icon={Clock3} title="时间与时区" sub={time.error||join(time.data?.timezone,localTime(time.data?.localtime))} onClick={()=>select('time')}/>
      <Row icon={PlugZap} title="节点选项" sub={config.error||'启动延迟、网络唤醒与内存目标'} onClick={()=>select('config')}/>
      <Row icon={MapPin} title="位置" sub={join(location.name,location.latitude,location.longitude)||'沿用数据中心位置'} onClick={()=>select('location')}/>
      <Row icon={ShieldCheck} title="证书与自动签发" onClick={()=>select('cert')}/>
      <Row icon={ShieldCheck} title="订阅与系统报告" onClick={()=>select('sub')}/>
      <Row icon={Notebook} title="编辑备注" onClick={()=>select('notes')}/>
    </Group>
    {config.data?.description&&<NodeNotes value={config.data.description}/>}
    <Section title="HA 节点维护"><Group>
      {['enable','disable'].map(v=>{
        const title=(v==='enable'?'进入':'退出')+'维护模式'
        return <Row key={v} title={title} onClick={()=>void run({path:base+'/maintenance',method:'PUT',params:{'maintenance-mode':v},danger:true,title,detail:r.node+' · 可能触发高可用资源迁移。'})}/>
      })}
    </Group></Section>
    {page==='cert'&&<Sheet title="证书与自动签发" onClose={close}><div className="stack"><Certificates node={r.node} base={base}/></div></Sheet>}
    {page==='sub'&&<Sheet title="订阅与系统报告" onClose={close}><Subscription node={r.node} path={base+'/subscription'}/></Sheet>}
    {page==='hosts'&&<Hosts path={base+'/hosts'} close={close}/>}
    {page==='location'&&<Sheet title="节点位置" onClose={close}>{config.data?
      <Location source={config.data} path={base+'/config'} done={()=>{config.reload();close()}}/>:<State {...config} retry={config.reload}/>}</Sheet>}
    {options[page]&&(edit.data?<Editor title={options[page].title} source={page==='config'?{...edit.data,wakeonlan:wake.mac}:edit.data} onClose={close}
      transform={params=>{
        if(page==='config'&&params.wakeonlan){
          const rest=Object.entries(wake).filter(([k])=>k!=='mac').map(([k,v])=>k+'='+v)
          params.wakeonlan=[params.wakeonlan,...rest].join(',')
        }
        return params
      }} after={edit.reload}
      validate={validate} renderField={(key,v)=>key==='description'&&v.description?<NodeNotes value={v.description}/>:null}
      fields={options[page].fields} request={{path:base+'/'+(page==='notes'?'config':page),method:'PUT',title:'修改'+options[page].title,detail:r.node,params:{digest:edit.data.digest}}}/>:
      <Sheet title={options[page].title} onClose={close}><State {...edit} retry={edit.reload}/></Sheet>)}
  </>
}

function Hosts({path,close}:{path:string,close:()=>void}){
  const {run}=useApp()
  const q=useQuery(path)
  const [value,set]=useState<string>()
  const original=q.data?.data??''
  return <Sheet title="/etc/hosts" onClose={close} footer={<>
    <Button disabled={value==null} onClick={()=>set(undefined)}>撤销</Button>
    <Button variant="primary" disabled={!value?.trim()||value===original} onClick={()=>void run({title:'保存主机名映射',path,
      params:{data:value,digest:q.data.digest},danger:true,detail:'主机名解析错误可能导致节点无法加入集群。',after:close})}>保存</Button>
  </>}>
    <State {...q} retry={q.reload}/>
    {q.data&&<textarea spellCheck={false} aria-label="主机名映射" rows={15} style={{fontFamily:'monospace'}} value={value??original} onChange={e=>set(e.target.value)}/>}
  </Sheet>
}

function Location({source,path,done}:{source:Item,path:string,done:()=>void}){
  const {run}=useApp()
  const loc=properties(source.location)
  const [lat,setLat]=useState(String(loc.latitude??'')),[lng,setLng]=useState(String(loc.longitude??''))
  const [name,setName]=useState(String(loc.name??''))
  const [inherit,reset]=useState(!source.location),[error,fail]=useState('')
  return <form className="stack" onSubmit={e=>{
    e.preventDefault()
    const location='latitude='+lat+',longitude='+lng+(name.trim()?',name='+name.trim():'')
    void run({title:'更新节点位置',path,method:'PUT',params:{digest:source.digest,...inherit?{delete:'location'}:{location}},after:done})
  }}>
    <label className="actions"><input type="checkbox" checked={inherit} onChange={e=>reset(e.target.checked)}/>沿用数据中心位置</label>
    {!inherit&&<>
      <Field label="位置名称"><input value={name} pattern="[^,]+" onChange={e=>setName(e.target.value)}/></Field>
      <Field label="粘贴地图链接或坐标" hint={error||'OpenStreetMap、Google Maps 或 纬度,经度'}>
        <input placeholder="22.32, 114.17" onChange={e=>{
          const pair=coordinates(e.target.value)
          fail(pair||!e.target.value?'':'未识别坐标，请手动填写')
          if(pair){setLat(pair[0]);setLng(pair[1])}
        }}/>
      </Field>
      <Field label="纬度"><input type="number" step="any" required min={-90} max={90} value={lat} onChange={e=>setLat(e.target.value)}/></Field>
      <Field label="经度"><input type="number" step="any" required min={-180} max={180} value={lng} onChange={e=>setLng(e.target.value)}/></Field>
    </>}
    <Button variant="primary" type="submit" disabled={inherit&&!source.location}>保存位置</Button>
  </form>
}
