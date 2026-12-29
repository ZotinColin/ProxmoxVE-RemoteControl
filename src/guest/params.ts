import type {Params} from '../model.ts'
type Fields = Record<string,string>

export function netParams(vm:boolean, f:Fields, index=0) {
  const nic=vm?f.model:'name=eth'+index
  const options=[nic,'bridge='+f.bridge,'firewall='+(f.firewall?1:0)]
  if(f.tag) options.push('tag='+f.tag)
  if(!vm) {
    options.push('ip='+(f.ip||'dhcp'))
    if(f.gw) options.push('gw='+f.gw)
  }
  return options.join(',')
}

export function createParams(vm:boolean,f:Fields):Params {
  const disk=f.storage+':'+f.size
  const common={vmid:f.vmid,cores:f.cores,memory:f.memory,start:!!f.start,onboot:!!f.onboot,net0:netParams(vm,f)}
  if(!vm) return {
    ...common,hostname:f.name,ostemplate:f.media,rootfs:disk,swap:f.swap,password:f.password,
    unprivileged:!!f.unprivileged,features:f.nesting?'nesting=1':undefined,'ssh-public-keys':f.keys.trim()||undefined
  }
  const id=f.bus+'0'
  return {
    ...common,name:f.name,cpu:f.cpu,agent:!!f.agent,ostype:f.ostype,[id]:disk,
    ...(f.bus==='scsi'?{scsihw:'virtio-scsi-single'}:{}),
    ...(f.ostype==='win11'?{machine:'q35',bios:'ovmf',efidisk0:f.storage+':1,efitype=4m,pre-enrolled-keys=1',tpmstate0:f.storage+':1,version=v2.0'}:{}),
    ...(f.media?{ide2:f.media+',media=cdrom',boot:'order='+id+';ide2;net0'}:{boot:'order='+id+';net0'})
  }
}

export function restoreParams(vm:boolean,volume:string,f:Fields):Params {
  return {
    vmid:f.vmid,storage:f.storage,unique:!!f.unique,start:!!f.start,
    ...(vm?{archive:volume}:{ostemplate:volume,restore:true})
  }
}

// Form inputs are strings. Only explicit changes belong in PVE's configuration update.
export function configDiff(before:Record<string,number|string>, values:Fields):Params {
  const changed:Params={}
  const unset:string[]=[]
  for(const [key,raw] of Object.entries(values)) {
    const value=key==='cipassword'?raw:raw.trim()
    if(key==='cipassword'&&!value)continue
    const encoded=key==='sshkeys'?encodeURIComponent(value):value
    if(encoded===String(before[key]??''))continue
    if(!value) unset.push(key)
    else changed[key]=encoded
  }
  if(unset.length)changed.delete=unset.join(',')
  return changed
}

export function freeSlot(config:Record<string,unknown>,prefix:string) {
  const max:Record<string,number>={ide:4,sata:6,scsi:31,virtio:16,mp:256,net:32}
  for(let i=0;i<max[prefix];i++)if(!(prefix+i in config))return prefix+i
  return ''
}

// Preserve PVE model/MAC syntax and options outside the fields managed by the editor.
export function editNetwork(raw:string,fields:Fields) {
  const updates={...fields,firewall:fields.firewall||'0',link_down:fields.link_down||'0'}
  const keep=raw.split(',').filter(option=>!Object.hasOwn(updates,option.split('=')[0]))
  for(const [name,value] of Object.entries(updates)) {
    if(value)keep.push(name+'='+value)
  }
  return keep.join(',')
}
