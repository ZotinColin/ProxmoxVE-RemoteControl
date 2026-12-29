import {Activity, Bell, Cable, Database, Disc3, Network, ShieldCheck, type LucideIcon} from 'lucide-react'

export const categories:Record<string,[string,LucideIcon]>={
  disks:['本地存储池',Disc3],ceph:['Ceph',Database],sdn:['软件定义网络',Network],mapping:['资源映射',Cable],
  auth:['认证与证书',ShieldCheck],notifications:['通知与匹配规则',Bell],metrics:['指标服务器',Activity],
}
