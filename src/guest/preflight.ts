import {bytes, type Params, type Resource} from '../model.ts'

type Flag = boolean | number
type Disallowed = {
  unavailable_storages?:string[]
  'unavailable-resources'?:string[]
  'blocking-ha-resources'?:{sid:string,cause:string}[]
  'guest-identity-unsupported'?:{version:string,'required-version':string}
}
type Disk = {volid:string, size?:number, cdrom?:Flag, is_vmstate?:Flag, is_unused?:Flag}
export type MigrationCaps = {'has-dbus-vmstate'?:Flag}
export type Preconditions = MigrationCaps & {
  running:Flag
  allowed_nodes?:string[]
  'allowed-nodes'?:string[]
  not_allowed_nodes?:Record<string,Disallowed>
  'not-allowed-nodes'?:Record<string,Disallowed>
  'dependent-ha-resources'?:string[]
  local_disks?:Disk[]
  local_resources?:string[]
  'mapped-resource-info'?:Record<string,{'live-migration'?:Flag}>
  'mapped-resources'?:string[]
}
export type MigrationOptions = {target:string,root:boolean,check:boolean,force:boolean,conntrack:boolean,storage:string}

export function acceptsDisks(content:string|undefined,disks:Disk[]) {
  const types=content?.split(',')||[]
  return types.includes('images')||disks.every(d=>types.includes(d.is_vmstate?'vm-state':'vm-vol'))
}

export function migrationPlan(r:Resource,stats:Preconditions,caps:MigrationCaps|undefined,options:MigrationOptions) {
  const {target,check,force,conntrack,storage,root}=options
  const errors:string[]=[], warnings:string[]=[]
  const vm=r.type==='qemu', running=!!stats.running
  const params:Params={target}
  const deny=(stats.not_allowed_nodes??stats['not-allowed-nodes'])?.[target]
  const allowed=stats.allowed_nodes??stats['allowed-nodes']
  if(stats.running==null) errors.push('未能确认实例运行状态。')
  if(running) {
    params[vm?'online':'restart']=true
    if(!vm) warnings.push('容器将停机，再到目标节点重启。')
  }
  const identity=deny?.['guest-identity-unsupported']
  if(identity) errors.push('目标节点为 PVE '+identity.version+'，保留实例身份需要 '+identity['required-version']+' 或更高版本。')
  for(const {cause,sid} of deny?.['blocking-ha-resources']||[]) {
    errors.push('HA 资源 '+sid+(cause==='resource-affinity'?' 与此实例有反亲和规则。':' 的节点规则不允许使用此目标。'))
  }
  for(const sid of stats['dependent-ha-resources']||[]) warnings.push('HA 正亲和规则会将 '+sid+' 一起迁移。')
  for(const key of deny?.['unavailable-resources']||[]) errors.push('目标节点缺少资源映射 '+key+'。')
  const disks:Disk[]=[]
  for(const disk of stats.local_disks||[]) {
    if(disk.cdrom) {
      if(!disk.volid.includes('vm-'+r.vmid+'-cloudinit')) errors.push('请先弹出本地光盘 '+disk.volid+'。')
    } else disks.push(disk)
  }
  const chooseStorage=vm&&running&&disks.length>0
  const missing=deny?.unavailable_storages||[]
  if(missing.length && !(chooseStorage&&storage)) {
    errors.push('目标节点缺少存储 '+missing.join('、')+'。'+(chooseStorage?'请选择可用的目标存储。':'请选择其他节点。'))
  }
  if(!missing.length&&!errors.length&&(deny||allowed&&!allowed.includes(target))) errors.push('服务器不允许迁移到此节点。')
  if(disks.length) {
    params['with-local-disks']=true
    if(chooseStorage&&storage)params.targetstorage=storage
    warnings.push('复制本地磁盘可能耗时较长。')
  }
  const mapped=stats['mapped-resource-info']||{}
  const keys=new Set([...Object.keys(mapped),...stats['mapped-resources']||[]])
  const local=(stats.local_resources||[]).filter(k=>!keys.has(k))
  const canForce=vm&&!running&&root&&!!local.length
  if(local.length) {
    if(canForce&&force) {
      params.force=true
      warnings.push('已跳过本地设备检查。目标节点缺少 '+local.join('、')+' 时迁移或启动会失败。')
    } else errors.push('存在本地设备 '+local.join('、')+'，请先移除或配置资源映射。')
  }
  if(running) for(const key of keys) {
    if(mapped[key]?.['live-migration'])warnings.push('映射设备 '+key+' 的在线迁移仍为实验功能。')
    else errors.push('映射设备 '+key+' 不支持在线迁移。')
  }
  const canTrack=vm&&running&&!!stats['has-dbus-vmstate']&&!!caps?.['has-dbus-vmstate']
  if(vm&&running) {
    if(canTrack&&conntrack)params['with-conntrack-state']=true
    else warnings.push((canTrack?'未启用连接跟踪迁移。':(!stats['has-dbus-vmstate']?'源':'目标')+'节点未报告连接跟踪迁移支持。')+'现有连接可能中断。')
  }
  if(!check) {
    params['skip-config-check']=true
    warnings.push('目标节点可能丢弃无法解析的配置。')
  }
  const mode=!running?'离线迁移':vm?'在线迁移':'重启迁移'
  const volumes=disks.map(d=>(d.is_unused?'未挂载 · ':'')+d.volid+(d.size?' · '+bytes(d.size):''))
  return {params,mode,errors,warnings,volumes,disks,canForce,canTrack,chooseStorage}
}

export type Snapshot = {name:string,description?:string,parent?:string,snaptime?:number,vmstate?:Flag,running?:Flag,snapstate?:string}
export function snapshotTree(items:Snapshot[]) {
  const tree:{item:Snapshot,depth:number}[]=[]
  const children=new Map<string,Snapshot[]>()
  const names=new Set(items.map(item=>item.name))
  for(const item of items) {
    const key=item.parent&&names.has(item.parent)?item.parent:''
    if(!children.has(key))children.set(key,[])
    children.get(key)!.push(item)
  }
  function visit(parent:string,depth:number) {
    for(const item of children.get(parent)||[]) {
      tree.push({item,depth})
      visit(item.name,depth+1)
    }
  }
  visit('',0)
  return tree
}

export const agentEnabled=(agent?:string|number)=>/(^|,)(enabled=)?(1|yes|true|on)(,|$)/i.test(String(agent))
export function ensureStopped(status:{status?:string,lock?:string},config:{protection?:string|number,digest?:string|number},digest?:string|number) {
  if(status.status!=='stopped'||status.lock)throw new Error('请确认实例已停止且未锁定。')
  if(Number(config.protection))throw new Error('实例已启用删除保护。')
  if(digest&&config.digest!==digest)throw new Error('实例配置已变化，请重新核对后再删除。')
}
