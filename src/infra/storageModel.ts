import {stringValue} from './params.ts'
import type {Params} from '../model.ts'
export const backends:Record<string,[string,string,string,string]>={
  dir:['目录','本地','path','images rootdir iso vztmpl backup snippets import'],
  btrfs:['Btrfs','本地','path','images rootdir iso vztmpl backup snippets import'],
  lvm:['LVM','本地','vgname','images rootdir'],
  lvmthin:['LVM-Thin','本地','vgname thinpool','images rootdir'],
  zfspool:['ZFS','本地','pool','images rootdir'],
  nfs:['NFS','文件共享','server export','images rootdir iso vztmpl backup snippets import'],
  cifs:['SMB / CIFS','文件共享','server share','images rootdir iso vztmpl backup snippets import'],
  pbs:['Proxmox Backup Server','备份与导入','server datastore username','backup'],
  esxi:['VMware ESXi','备份与导入','server username','import'],
  rbd:['RBD','Ceph','pool','images rootdir'],
  cephfs:['CephFS','Ceph','fs-name','iso vztmpl backup snippets'],
  iscsi:['iSCSI','块存储','portal target','images none'],
  nvmeof:['NVMe/TCP','块存储','portals subsysnqn','images none'],
  zfs:['ZFS over iSCSI','块存储','portal pool target iscsiprovider','images'],
}
export const contentNames:Record<string,string>={images:'虚拟机磁盘',rootdir:'容器卷',iso:'ISO 镜像',vztmpl:'容器模板',backup:'备份',snippets:'片段',import:'导入',none:'仅作基础卷','vm-vol':'VM 卷','vm-state':'VM 状态','ct-vol':'CT 卷'}
export const splitList=(v:unknown)=>String(v??'').split(/[,;\s]+/).filter(Boolean)
export const storageKeys:Record<string,string>={
  path:'目录路径',vgname:'卷组',thinpool:'精简池',pool:'存储池',server:'服务器',export:'导出路径',share:'共享名',domain:'域',
  datastore:'数据存储',username:'用户名',password:'密码',port:'端口',fingerprint:'证书指纹',namespace:'命名空间',
  'skip-cert-verification':'跳过证书验证','fs-name':'文件系统',monhost:'监视器地址',keyring:'客户端密钥环',krbd:'内核 RBD 客户端',
  portal:'Portal',target:'目标 IQN',portals:'连接地址',subsysnqn:'子系统 NQN',iscsiprovider:'目标提供方',lio_tpg:'目标端口组',
  comstar_hg:'主机组',comstar_tg:'目标组',subdir:'子目录',options:'挂载选项',preallocation:'预分配',shared:'共享',
  'snapshot-as-volume-chain':'使用卷链快照',saferemove:'移除时擦除卷',sparse:'精简分配',blocksize:'块大小',
  nowritecache:'禁用写缓存','managed-multipath':'托管多路径','fast-io-fail-tmo':'路径失败超时（秒）',base:'基础卷',
  'on-volume-remove':'移除时发送 discard',disable:'禁用',nodes:'限制节点',content:'内容',bwlimit:'带宽限制'
}
export type Values=Record<string,string>
type RecordData=Record<string,any>
export function storageParams(type:string,v:Values,source:RecordData,keys:string[],edit:boolean){
  const result:Params=edit?{digest:source.digest}:{type,storage:v.storage.trim()}
  const deleted:string[]=[]
  for(const k of new Set(keys)){
    if(['type','storage','digest','delete'].includes(k))continue
    const next=['keyring','password','encryption-key'].includes(k)?v[k]:v[k]?.trim()
    const prev=stringValue(source[k])
    if(edit&&next===prev)continue
    if(next)result[k]=next
    else if(edit&&prev&&!['password','keyring','encryption-key'].includes(k))deleted.push(k)
  }
  if(deleted.length)result.delete=deleted.join(',')
  return result
}
export const storagePath=(s:RecordData)=>[s.server||s.portal||s.monhost,s.export||s.share||s.datastore||s.pool||s.vgname||s['fs-name']||s.target||s.subsysnqn||s.path,s.thinpool||s.namespace].filter(Boolean).join(' · ')
export function parseProperties(value:unknown){
  return Object.fromEntries(stringValue(value).split(',').filter(t=>t.includes('=')).map(t=>t.split('=')))
}
