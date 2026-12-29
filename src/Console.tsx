import {useEffect,useState} from 'react'
import {api,isGuest,native,resourcePath,useApp,useQuery,type Resource} from './core'
import {Button,Group,Row,Sheet,State} from './ui'
import {chooseViewer,viewerFile,type Viewer} from './consoleModel'
import {Shell} from './console/Shell'
import {Monitor} from './console/Monitor'
import {Desktop} from './console/Desktop'
import {useFrame} from './Floating'
import './console.css'

const names:Record<Viewer,string>={html5:'noVNC',xtermjs:'终端',vv:'SPICE',monitor:'Monitor'}
type Props={resource:Resource,cmd?:'ceph_install'|'upgrade',opts?:string}
export default function Console({resource,cmd,opts}:Props){
  const {permissions:{can},demo,resources,profile,run,refresh}=useApp()
  const guest=isGuest(resource),vm=resource.type==='qemu'
  const live=resources.find(x=>x.id===resource.id)??resource
  const [host,locate]=useState(live.node)
  const r:Resource={...resource,node:host}
  const base=resourcePath(r)
  const [mode,switchTo]=useState<Viewer>(),[panel,show]=useState('')
  const {header,floating}=useFrame()
  const [switching,ask]=useState<Viewer>()
  const [attempt,retry]=useState(0),[finding,seek]=useState(false)
  const current=useQuery(guest?base+'/status/current':'',undefined,10000)
  const config=useQuery(r.type==='lxc'?base+'/config':'')
  const defaults=useQuery('/cluster/options')
  const status=current.data??live
  const serial=!vm||demo||!!status.serial,spice=!vm||!!status.spice
  const isRunning=!guest||status.status==='running'||status.status==='paused'
  const cap=guest?'/vms/'+r.vmid:base
  const allowed=can(cap,guest?'VM.Console':'Sys.Console')
  const canPower=guest&&can(cap,'VM.PowerMgmt')
  const options:Viewer[]=allowed?['html5']: []
  if(allowed&&serial)options.push('xtermjs')
  if(allowed&&spice&&!cmd)options.push('vv')
  if(vm&&(can(cap,'Sys.Audit')||can(cap,'Sys.Modify'))&&!r.template)options.push('monitor')
  const candidate=mode??(cmd?'xtermjs':demo&&vm?'html5':chooseViewer(defaults.data?.console,vm,serial,spice))
  const viewer=options.includes(candidate)?candidate:options[0]
  const loaded=(!guest||current.updated>0||!!current.error)&&(defaults.updated>0||!!defaults.error)
  const appContainer=config.data?.entrypoint&&config.data.entrypoint!=='/sbin/init'&&config.data.cmode==='console'
  const reconnect=()=>{retry(n=>n+1);current.reload()}
  useEffect(()=>{
    if(live.node!==host){locate(live.node);seek(false)}
  },[live.node])
  useEffect(()=>{
    if(!finding||!guest||demo)return
    let cancelled=false,interval=0,checks=0
    async function find(){
      const items=await api<Resource[]>('/cluster/resources','GET',{type:'vm'}).catch(()=>[])
      if(cancelled)return
      const found=items.find(item=>item.id===r.id)
      if(found&&found.status==='running'&&found.lock!=='migrate'&&(found.node!==host||!vm||checks>0)){
        locate(found.node);refresh();seek(false);reconnect();return
      }
      if(++checks>=10){seek(false);return}
      interval=window.setTimeout(find,2200)
    }
    void find()
    return ()=>{cancelled=true;clearTimeout(interval)}
  },[finding,guest,host,demo,r.id])
  function power(key:string,text:string){
    show('')
    void run({title:text+' · '+r.vmid,path:base+'/status/'+key,stay:true,danger:key!=='start'&&key!=='resume',
      detail:host+' · '+(r.name||r.vmid)+(['reset','stop'].includes(key)?'\n未保存的数据会丢失。':''),
      after:()=>{current.reload();if(['start','reset','resume'].includes(key))seek(true)}})
  }
  const commands=!isRunning?{start:'启动'}:{shutdown:'关机',stop:'强制停止',...(vm?{reset:'强制重置',...(['paused','suspended'].includes(status.qmpstatus)?{resume:'恢复'}:{suspend:'暂停'})}:{})}
  const [result,error]=useState(''),[saving,save]=useState(false)
  async function exportSpice(){
    save(true);error('')
    try{
      const data=await api(base+(guest?'/spiceproxy':'/spiceshell'),'POST',{proxy:new URL(profile.url).hostname})
      await native('saveText',{filename:'pve-spice.vv',mime:'application/x-virt-viewer',text:viewerFile(data)})
      error('连接文件已保存，请立即用兼容的 SPICE 客户端打开。')
    }catch(e){error((e as Error).message)}finally{save(false)}
  }
  const close=()=>show('')
  function changeViewer(m:Viewer){
    if(m===viewer){close();return}
    if(!demo&&(viewer==='xtermjs'||viewer==='html5')&&isRunning&&switching!==m){
      ask(m);show('switch');return
    }
    close();ask(undefined);switchTo(m);error('');seek(false)
  }
  const modeLabel=viewer==='xtermjs'&&vm?'串口':names[viewer]||'控制台'
  return <>
    {header((demo?'演示 · ':'')+modeLabel+(finding?' · 重新定位…':guest?' · '+host:''),()=>show('viewer'),canPower?()=>show('power'):undefined)}
    <div className="console">
    {panel==='viewer'&&<Sheet title="连接方式" onClose={close}><Group>
      {options.map(m=><Row key={m} title={names[m]} sub={{html5:'图形控制台',xtermjs:vm?'串口终端':'文本终端',vv:'导出 virt-viewer 连接文件',monitor:'QEMU 命令行'}[m]}
        end={m===viewer?'当前':null} onClick={()=>changeViewer(m)}/>)}
    </Group>{canPower&&floating&&<Row title="电源" onClick={()=>show('power')}/>}</Sheet>}
    {panel==='switch'&&switching&&<Sheet title={'切换到 '+names[switching]+'？'} onClose={()=>{ask(undefined);close()}} footer={<>
      <Button onClick={()=>{ask(undefined);close()}}>取消</Button><Button variant="primary" onClick={()=>changeViewer(switching)}>断开并切换</Button></>}>
      <p>{cmd?'切换会再次启动维护任务，请先确认之前的操作已经结束。':viewer==='xtermjs'?'当前终端会断开，前台进程可能结束。':'切换后将关闭当前图形连接。'}</p>
    </Sheet>}
    {panel==='restart'&&<Sheet title="重新启动维护任务？" onClose={close} footer={<>
      <Button onClick={close}>取消</Button><Button variant="danger" onClick={()=>{close();reconnect()}}>重新启动</Button></>}>
      <p>这会在 {host} 再次启动{cmd==='upgrade'?'系统升级':'Ceph 安装'}。请先核对上个任务的状态。</p>
    </Sheet>}
    {panel==='power'&&<Sheet title={'实例 '+r.vmid} onClose={close}><Group>
      {Object.entries(commands).map(([key,text])=><Row key={key} title={text} danger={key==='reset'||key==='stop'} onClick={()=>power(key,text)}/>)}
    </Group></Sheet>}
    {appContainer&&<small>应用容器使用自定义入口，控制台可能不提供登录提示。</small>}
    {!loaded?<State loading/>:!viewer?<State error="当前账户没有控制台权限"/>:
      !isRunning?<div className="state">{finding?'正在等待实例启动':'实例未运行'}{canPower&&!finding&&<Button onClick={()=>power('start','启动')}>启动并连接</Button>}</div>:
      viewer==='vv'?<div className="panel pad stack"><strong>SPICE · {host}</strong>
        <p>文件中包含短期访问凭据，请勿分享，用后删除。</p>
        <Button disabled={demo||saving} onClick={exportSpice}>{saving?'正在导出…':'保存 .vv 文件'}</Button>{result&&<small role="status">{result}</small>}</div>:
      viewer==='monitor'?<Monitor key={base} base={base}/>:
      viewer==='html5'?<Desktop key={base+attempt} base={base} node={!guest}
        clipboard={demo||!vm||status.clipboard==='vnc'} cmd={cmd} opts={opts} reconnect={cmd?()=>show('restart'):reconnect}
        locate={()=>{if(guest&&!finding)seek(true)}} finding={finding}/>:<Shell key={base+viewer+attempt} base={base} node={!guest}
        cmd={cmd} opts={opts} reconnect={reconnect}
        locate={()=>{if(guest&&!finding)seek(true)}} finding={finding}/>}
  </div></>
}
