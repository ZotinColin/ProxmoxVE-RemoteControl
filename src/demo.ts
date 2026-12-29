import {type Params, type Resource, type Profile} from './model.ts'

export const demoProfile:Profile={id:'demo',name:'HomeLab',user:'admin@pve',url:'https://pve-01.example:8006',token:false,remember:false}
const GiB=1024**3
const hosts=['pve-01','pve-02','pve-03']
const nodes:Resource[]=hosts.map((node,i)=>({
  id:'node/'+node,type:'node',node,status:'online',cpu:[.187,.264,.12][i],maxcpu:16,mem:[13.8,17,7][i]*GiB,maxmem:32*GiB,
  disk:[58,41,29][i]*GiB,maxdisk:96*GiB,uptime:[1630011,594210,754211][i]
}))
const guests:Resource[]=['OpenWrt','Debian-12','Home-Assistant','Windows-11','Ubuntu-Server','Jellyfin','AdGuard-Home','Alpine-Base'].map((name,i)=>{
  const type=[2,5,6,7].includes(i)?'lxc':'qemu', vmid=100+i, off=[3,7].includes(i)
  return {name,type,vmid,uid:'demo-'+vmid,pool:i<4?'home':'home/media',id:type+'/'+vmid,node:hosts[Math.floor(i/3)],status:off?'stopped':'running',cpu:off?0:[.012,.056,.031,0,.041,.118,.014][i],
    maxcpu:4,maxdisk:48*GiB,mem:off?0:(.4+.27*i)*GiB,maxmem:4*GiB,disk:6*GiB,uptime:off?0:1526100-68120*i,template:i===7?1:0,tags:['router','linux','iot','desktop','linux','media','dns','base'][i]}
})
const stores=hosts.flatMap((node,i)=>['local','local-lvm'].map((storage,n)=>({
  node,storage,type:'storage',id:'storage/'+node+'/'+storage,status:'available',shared:0,plugintype:n?'lvmthin':'dir',content:n?'images,rootdir':'backup,iso,vztmpl,import',
  disk:GiB*(n?138+i*88:42+i*6),maxdisk:GiB*(n?450:96)
})))
export const sampleResources:Resource[]=[...nodes,...guests,...stores]
const now=Math.floor(Date.now()/1000)
const tasks=['vzdump','qmstart','vncproxy','vzstart','qmshutdown','vzdump','qmsnapshot'].map((type,i)=>{
  const node=hosts[i%3],starttime=now-[56,586,3511,4570,6224,9000,11500][i]
  return {type,node,id:String(guests[i].vmid),upid:'UPID:'+node+':0000A12'+i+':03362E4A:658C8F26:'+type+':'+guests[i].vmid+':admin@pve:',user:'admin@pve',starttime,endtime:i?starttime+17:undefined,status:!i?undefined:i===5?'storage not available':'OK'}
})
const network=[{iface:'vmbr0',type:'bridge',active:1,autostart:1,method:'static',cidr:'192.168.1.10/24',address:'192.168.1.10',netmask:'255.255.255.0',gateway:'192.168.1.1',bridge_ports:'eno1'},{iface:'eno1',type:'eth',active:1,method:'manual'}]
function series(r:Resource,period:string){
  const step=({hour:60,day:1440,week:10080,month:43200,year:525600}[period]||60)
  return Array.from({length:61},(_,j)=>{
    const i=j+hosts.indexOf(r.node)*8
    const f= .49+Math.sin(i*.58)*.19+Math.cos(i*1.27)*.1+Math.sin(i*.23)*.08+(i%15===0?.49:i%11===1?.23:0)
    return {time:now-(60-j)*step,cpu:j<60?(r.cpu??0)*1.36*f:r.cpu,maxmem:r.maxmem,memtotal:r.maxmem,memavailable:r.maxmem-r.mem,iowait:.012*f,loadavg:1.8*f,pressurecpusome:f*.015,pressureiosome:f*.003,pressureiofull:f*.001,pressurememorysome:f*.01,pressurememoryfull:f*.005,memused:r.mem*(.85+f*.23),mem:r.mem*(.85+f*.23),rootused:r.disk,netin:139167*f,netout:360123*f,diskread:51808*f,diskwrite:85301*f,total:r.maxdisk,used:r.disk*(.97+j*.0005)}
  })
}
export async function demoRequest(path:string,method:string,p:Params):Promise<any>{
  if (method!=='GET')throw Error('演示集群仅供查看，未提交任何更改')
  const [,scope,host,kind,id,...rest]=path.split('/').map(decodeURIComponent)
  const node=nodes.find(r=>r.node===host)??nodes[0]
  const networks=hosts.map(node=>({node,type:'network',network:'lab','network-type':'simple',id:'network/'+node+'/lab',status:'available'}))
  if(path==='/cluster/resources')return p.type==='network'?networks:p.type?sampleResources:[...sampleResources,...networks]
  const wwid='3600140507c127dcd72a4140a8b000001'
  const sampleLun={wwid,name:'home-shared',state:'ok',size:1024*GiB,transport:'fc',multipath:'manual',usage:'unused',
    'paths-active':2,'paths-total':2,model:'SAN',devpath:'/dev/dm-4','by-id':'/dev/disk/by-id/dm-uuid-mpath-'+wwid,
    'path-list':[{device:'sdb',state:'active','checker-state':'ready'},{device:'sdc',state:'active','checker-state':'ready'}]}
  if(kind==='san'&&id==='luns')return [sampleLun]
  if(path==='/cluster/san/status')return {nodes:Object.fromEntries(hosts.map(n=>[n,{time:now,state:'ok','iscsi-initiator-name':'iqn.2026-01.home:'+n,'nvme-host-nqn':'nqn.2026-01.home:'+n}])),
    luns:[{...sampleLun,nodes:Object.fromEntries(hosts.map(n=>[n,sampleLun]))}]}
  if(path==='/cluster/multipath/wwid')return [{wwid,alias:sampleLun.name,'paths-expected':2}]
  if(path==='/cluster/multipath/wwid/'+wwid)return {wwid,alias:sampleLun.name,'paths-expected':2}
  if(path==='/cluster/config/join')return {preferred_node:'pve-01',nodelist:hosts.map((name,i)=>({name,nodeid:i+1,quorum_votes:1,pve_addr:'192.168.1.'+(10+i),pve_fp:'DEMO',ring0_addr:'10.0.0.'+(10+i)})),totem:{cluster_name:'HomeLab',interface:{'0':{linknumber:0}}}}
  if(path==='/cluster/sdn/ipams/pve/status')return [{zone:'lab',vnet:'vnet01',subnet:'10.0.0.0/24',vmid:100,ip:'10.0.0.7',mac:'BC:24:11:33:22:44'}]
  if(kind==='aplinfo')return [{template:'debian-13-standard_13.0-1_amd64.tar.zst',version:'13.0-1',headline:'Debian 13',architecture:'amd64',size:128*1024**2,description:'Debian 13 Trixie'}]
  if(kind==='scan'&&id==='lvm')return [{vg:'pve'}]
  if(kind==='scan'&&id==='lvmthin')return [{lv:'data'}]
  if(kind==='scan'&&id==='zfs')return [{pool:'tank'}]
  if(kind==='query-oci-repo-tags')return ['latest','stable','edge']
  if(path==='/cluster/nextid')return 108
  if(path==='/version')return {version:'9.1.0',release:'9.1'}
  if(path==='/cluster/status')return [{type:'cluster',id:'cluster',name:'HomeLab',nodes:3,quorate:1,version:5},...nodes.map((r,i)=>({type:'node',id:r.id,name:r.node,ip:'192.168.1.'+(10+i),online:1,nodeid:i+1}))]
  if(path==='/cluster/tasks')return tasks
  if(path==='/cluster/log')return tasks.slice(1).map(t=>({node:t.node,uid:t.user,time:t.starttime,msg:t.type+' '+t.id+' · '+t.status,pri:6}))
  if(path==='/cluster/backup')return [{id:'nightly',schedule:'02:00',mode:'snapshot',compress:'zstd',all:1,storage:'local',enabled:1}]
  if(path==='/access/users')return [{userid:'root@pam',enable:1},{userid:'admin@pve',enable:1,firstname:'HomeLab'}]
  if(path==='/access/roles')return [{roleid:'Administrator'},{roleid:'PVEAuditor'}]
  if(path==='/access/groups')return [{groupid:'ops',comment:'运维'}]
  if(path==='/storage')return stores.slice(0,2).map(r=>({...r,type:r.plugintype,path:r.storage==='local'?'/var/lib/vz':undefined}))
  if(path.endsWith('/firewall/options'))return {enable:1,policy_in:'DROP',policy_out:'ACCEPT'}
  if(path.endsWith('/firewall/rules'))return [{pos:0,type:'in',action:'ACCEPT',enable:1,proto:'tcp',dport:'8006',source:'192.168.1.0/24',comment:'Web UI'}]
  if(path==='/access/domains/pam'||path==='/access/domains/pve')return {type:path.split('/').pop()}
  if(path==='/access/domains')return [{type:'pam',realm:'pam',comment:'Linux PAM'},{type:'pve',realm:'pve',comment:'Proxmox VE'}]
  if(path==='/cluster/sdn/dry-run')return {'interfaces-diff':'@@ vmbr0 @@\n- mtu 1500\n+ mtu 1450','frr-diff':''}
  if(path==='/cluster/sdn/zones')return [{zone:'lab',type:'simple',nodes:'pve-01'}]
  if(path==='/cluster/sdn/vnets')return [{zone:'lab',vnet:'vnet01',alias:'HomeLab'}]
  if(path==='/cluster/replication')return [{id:'101-0',type:'local',target:'pve-02',guest:101,schedule:'*/15'}]
  if(path==='/cluster/ha/resources')return [{sid:'vm:100',state:'started'}]
  if(path==='/pools')return [{poolid:'home',comment:'家庭服务'}]
  if(scope!=='nodes')return []
  if(kind==='tasks'){
    if(!id)return tasks.filter(t=>t.node===host&&(!p.vmid||+p.vmid===+t.id)&&(!p.typefilter||p.typefilter===t.type)&&(!p.userfilter||t.user.includes(String(p.userfilter)))&&(!p.since||+p.since<=t.starttime)&&(!p.until||+p.until>=t.starttime))
    const task=tasks.find(t=>t.upid===id)!
    if(rest[0]==='status')return {...task,status:task.endtime?'stopped':'running',exitstatus:task.status}
    if(p.start)return []
    return ['Starting '+task.type+' · '+task.id,task.status?'TASK '+task.status:'Transferred 1.4 GiB / 4.0 GiB'].map((t,n)=>({t,n:n+1}))
  }
  if(kind==='status')return {...node,memory:{used:node.mem,total:node.maxmem},swap:{total:2*GiB,used:0},rootfs:{used:node.disk,total:node.maxdisk},cpuinfo:{model:'AMD Ryzen 7 7735U',cpus:16,cores:8,sockets:1},loadavg:[.62,.73,.58],kversion:'Linux 6.14.11-4-pve',pveversion:'pve-manager/9.1.0'}
  if(kind==='network'&&p.__includeChanges)return {data:network,changes:'@@ vmbr1 @@\n- bridge-ports none\n+ bridge-ports enp2s0'}
  if(kind==='network')return network
  if(kind==='hardware'&&id==='pci')return [{id:'0000:02:00.0',device_name:'Ethernet Controller',vendor_name:'Intel',iommugroup:12,vendor:'0x8086',device:'0x125c',class:'0x020000'}]
  if(kind==='hardware'&&id==='usb')return [{busnum:1,usbpath:'3',vendid:'0781',prodid:'5583',product:'USB Drive',class:0}]
  if(kind==='services')return ['pveproxy','pvedaemon','corosync','pvestatd','sshd'].map(service=>({service,name:service,state:'running',desc:service+' service'}))
  if(kind==='disks'&&id==='zfs')return [{name:'tank',size:1000*GiB,free:600*GiB,alloc:400*GiB,health:'ONLINE'}]
  if(kind==='disks'&&id==='lvm')return {children:[{name:'pve',free:12*GiB,size:512*GiB}]}
  if(kind==='ceph'&&id==='status')return {health:{status:'HEALTH_OK'},pgmap:{num_pgs:32,bytes_used:100*GiB,bytes_total:512*GiB},osdmap:{num_osds:3,num_up_osds:3,num_in_osds:3}}
  if(kind==='disks'&&id==='list')return [{devpath:'/dev/nvme0n1',type:'nvme',size:512*GiB,model:'NVMe SSD',health:'PASSED',wearout:97,used:'LVM'}]
  if(kind==='syslog')return [{n:1,t:'pveproxy[2381]: starting server'},{n:2,t:'pvestatd[1065]: status update time (0.312 seconds)'}]
  if(kind==='dns')return {search:'lan',dns1:'192.168.1.1'}
  if(kind==='storage'){
    const list=stores.filter(s=>s.node===host).map(s=>({...s,active:1,enabled:1,type:s.plugintype,total:s.maxdisk,used:s.disk,avail:s.maxdisk-s.disk}))
    if(!id)return list
    if(rest[0]==='status')return list.find(s=>s.storage===id)
    if(rest[0]==='prunebackups')return ['protected','keep','remove'].map((mark,i)=>({mark,ctime:now-86400*(i+1),volid:id+':backup/vzdump-qemu-100-'+i+'.vma.zst'}))
    if(rest[0]==='content'&&rest[1])return {protected:0,notes:'夜间备份'}
    if(rest[0]==='content')return (id==='local'?[
      {content:'import',volid:'local:import/disk.qcow2',format:'qcow2',size:12*GiB},
      {content:'iso',volid:'local:iso/debian-12-amd64.iso',format:'iso',size:636*1024**2},
      {content:'vztmpl',volid:'local:vztmpl/debian-12-standard_12.7-1_amd64.tar.zst',format:'tzst',size:128*1024**2},
      {content:'backup',volid:'local:backup/vzdump-qemu-100-2026_06_11-02_00_00.vma.zst',vmid:100,format:'vma.zst',size:4*GiB,ctime:now-86400}
    ]:[{content:'images',volid:'local-lvm:vm-100-disk-0',format:'raw',size:48*GiB,vmid:100}]).filter(v=>(!p.content||p.content===v.content)&&(!p.vmid||+p.vmid===v.vmid))
  }
  const r=sampleResources.find(v=>v.node===host&&(v.vmid===Number(id)||v.storage===id))??node
  if(path.endsWith('/rrddata'))return series(kind==='rrddata'?node:r,String(p.timeframe))
  if(rest[0]==='status')return {...r,cpus:r.maxcpu,netin:1.3*GiB,netout:.6*GiB}
  if(rest[0]==='config')return {cores:4,memory:4096,onboot:1,description:'HomeLab · '+r.name,tags:r.tags,...(kind==='qemu'?{name:r.name,sockets:1,cpu:'host',ostype:'l26',scsi0:'local-lvm:vm-'+id+'-disk-0,size=48G',net0:'virtio=BC:24:11:33:22:44,bridge=vmbr0',agent:1,boot:'order=scsi0;net0'}:{hostname:r.name,swap:512,ostype:'debian',unprivileged:1,rootfs:'local-lvm:vm-'+id+'-disk-0,size=48G',net0:'name=eth0,bridge=vmbr0,ip=dhcp,type=veth'})}
  if(rest[0]==='feature')return {hasFeature:1}
  if(rest[0]==='migrate')return {running:r.status==='running',local_disks:[],local_resources:[]}
  if(rest[0]==='snapshot'&&rest[2]==='config')return {cores:4,memory:4096}
  if(rest[0]==='snapshot')return [{name:'stable',snaptime:now-120000,description:'更新前'},{name:'current',parent:'stable'}]
  if(rest[0]==='agent')return {result:[{name:'eth0','ip-addresses':[{'ip-address':'192.168.1.'+id,prefix:24,'ip-address-type':'ipv4'}]}]}
  if(rest[0]==='interfaces')return [{name:'eth0',inet:'192.168.1.'+id+'/24'}]
  return []
}
