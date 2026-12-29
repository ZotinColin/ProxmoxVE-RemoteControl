import type {Params} from '../model.ts'
import {propString,props,type Values} from './editorParams.ts'

export type ImportMetadata={
  type:string
  source:string
  'create-args':Params
  disks?:Record<string,string|{volid:string,size?:number}>
  net?:Record<string,Values>
  warnings?:{type:string,key?:string,value?:string,message?:string}[]
}

const warnings:Values={
  'cdrom-image-ignored':'不会复制光驱介质。需要时请重新挂载 ISO。',
  'efi-state-lost':'EFI 状态无法保留，可能需要重新设置启动顺序。',
  'guest-is-running':'源实例仍在运行。请先关机，避免数据不一致或导入失败。',
  'nvme-unsupported':'不支持直接导入 NVMe，将以 SCSI 连接。',
  'ovmf-with-lsi-unsupported':'OVMF 不包含 LSI 驱动，将更换 SCSI 控制器。',
  'serial-port-socket-only':'串口将改用套接字。',
  'ova-needs-extracting':'工作存储需有额外空间临时解压 OVA 磁盘。'
}
export function importWarnings(m:ImportMetadata){
  return (m.warnings||[]).map(w=>[warnings[w.type]||w.message||w.type,w.key,w.value].filter(Boolean).join(' · '))
}
export function importLayout(m:ImportMetadata,prepare:boolean,windows:boolean){
  const disks=Object.keys(m.disks||{})
  const cd=Object.keys(m['create-args']).filter(key=>String(m['create-args'][key]).includes('media=cdrom'))
  const used=new Set([...Object.keys(m['create-args']),...disks])
  const find=(bus:string,limit:number)=>Array.from({length:limit},(_,i)=>bus+i).find(key=>!used.has(key))
  if(!cd.length&&windows){
    const drive=find('ide',4)||find('sata',6)
    if(drive){cd.push(drive);used.add(drive)}
  }
  const mapping:Values={}
  for(const key of disks){
    const target=prepare&&key.startsWith('scsi')?find('sata',6):undefined
    mapping[key]=target||key
    used.add(mapping[key])
  }
  return {cd,mapping}
}

export function importParams(m:ImportMetadata,v:Values,layout:ReturnType<typeof importLayout>){
  const out:Params={...m['create-args']}
  for(const field of ['name','ostype','memory','sockets','cores','pool','vmid','cpu','scsihw','import-working-storage']){
    if(field in v)out[field]=v[field]||undefined
  }
  if(v.live)out['live-restore']=1
  const boot=props(out.boot)
  const skipped=new Set<string>()
  for(const [key,to] of Object.entries(layout.mapping)){
    delete out[key]
    if(!v[key+'.enabled']){skipped.add(key);continue}
    const disk=m.disks![key]
    const storage=v[key+'.storage']||v.storage
    const format=v[key+'.storage']?v[key+'.format']:v.format
    const source=typeof disk==='string'?disk:disk.volid
    const origin:Values=key==='efidisk0'?{efitype:'4m'}:{'import-from':source}
    out[to]=propString({file:storage+':0',format,...origin},'file')
  }
  for(const [key,nic] of Object.entries(m.net||{})){
    delete out[key]
    if(!v[key+'.enabled']){skipped.add(key);continue}
    const n={...nic,bridge:v[key+'.bridge']||v.bridge,model:v[key+'.model']||nic.model}
    if(v.unique)delete (n as Values).macaddr
    out[key]=propString(n)
  }
  for(const key of layout.cd){
    if(v[key+'.mode']==='skip'){delete out[key];skipped.add(key)}
    else out[key]=(v[key+'.iso']||'none')+',media=cdrom'
  }
  if(boot.order){
    boot.order=boot.order.split(';').filter(key=>!skipped.has(key)).map(key=>layout.mapping[key]||key).join(';')
    out.boot=propString(boot)||undefined
  }
  for(const key of Object.keys(out))if(out[key]==='__default__'||out[key]==null)delete out[key]
  return out
}
