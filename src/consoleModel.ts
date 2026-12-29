import {label} from './model.ts'
import type {Session} from './console/sessions.ts'
const ports=['serial0','serial1','serial2','serial3'] as const
export type SerialPort=typeof ports[number]
export type Viewer='html5'|'xtermjs'|'vv'|'monitor'|SerialPort
export const names:Record<Viewer,string>={
  html5:'noVNC',xtermjs:'终端',vv:'SPICE',monitor:'Monitor',
  serial0:'串口 0',serial1:'串口 1',serial2:'串口 2',serial3:'串口 3'
}
export const isSerial=(mode?:Viewer):mode is SerialPort=>!!mode&&mode.startsWith('serial')
export function serialPorts(config?:Record<string,unknown>){
  const available=ports.filter(k=>config?.[k]==='socket')
  const display=String(config?.vga??'').match(/(?:^|,)\s*(?:type=)?(serial[0-3])(?:,|$)/)?.[1]
  return available.sort((a,b)=>Number(b===display)-Number(a===display))
}
export function sessionName({page:{resource,cmd},mode}:Session){
  const name=label(resource)
  const action=cmd==='ceph_install'?'Ceph 安装':cmd==='upgrade'?'系统升级':
    mode==='xtermjs'&&resource.type==='qemu'?'串口':mode?names[mode]:'控制台'
  return [name,resource.name&&resource.vmid,action].filter(Boolean).join(' · ')
}
export function chooseViewer(preferred:string,vm:boolean,serial:boolean,spice:boolean):Viewer {
  if(preferred==='html5')return 'html5'
  if(preferred==='xtermjs'||(!preferred&&!vm))return serial?'xtermjs':spice?'vv':'html5'
  return spice?'vv':serial?'xtermjs':'html5'
}

export function viewerFile(config:Record<string,string|number>){
  if(!config.password||!config.host||config.type!=='spice')throw Error('服务器未返回完整的 SPICE 会话')
  return '[virt-viewer]\n'+Object.entries(config).map(([k,v])=>{
    if(/[=\n\r]/.test(k))throw Error('无效的连接字段')
    return k+'='+String(v).replace(/\r?\n/g,'\\n').replace(/\r/g,'')
  }).join('\n')+'\n'
}
export const modifiers:Record<string,[number,string]>={Ctrl:[0xffe3,'ControlLeft'],Alt:[0xffe9,'AltLeft'],Win:[0xffeb,'MetaLeft'],Shift:[0xffe1,'ShiftLeft']}
export const monospace={fontSize:14,lineHeight:1.2,letterSpacing:0,fontFamily:'monospace'}
export const modes={fit:'适应屏幕',clip:'原始尺寸',remote:'调整远端分辨率'}
