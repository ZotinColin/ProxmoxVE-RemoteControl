import type {Resource} from '../model.ts'

type Check=(path:string,privilege:string)=>boolean
type Rights={can:Check,any:Check}
type Config=Record<string,string|number>

export function guestRights(r:Resource,c:Config,rights:Rights,root:boolean) {
  const path='/vms/'+r.vmid
  const node='/nodes/'+r.node
  const {can,any}=rights
  const grant=(name:string)=>can(path,'VM.Config.'+name)
  const physical=can(node,'Sys.Console')||any('/mapping','Mapping.Use')
  const options=grant('Options'),hardware=grant('HWType')
  const power=can(path,'VM.PowerMgmt')
  const cloud=grant('Cloudinit')
  function edit(key:string) {
    if(key==='system')return options||hardware||power
    if(key==='startup')return options&&can(node,'Sys.Modify')
    if(key==='features')return root||!!Number(c.unprivileged)&&can(path,'VM.Allocate')
    if(/^dev\d*$/.test(key))return root
    if(key==='freeze')return power
    if(/^(serial|hostpci|usb)\d*$/.test(key))return key.startsWith('serial')?can(node,'Sys.Console'):physical
    if(/^virtiofs\d*$/.test(key))return hardware||any('/mapping/dir','Mapping.Use')
    if(/^(memory|balloon|shares|allow-ksm|swap)$/.test(key))return grant('Memory')
    if(/^(cores|cpu|sockets|numa|vcpus|cpulimit|cpuunits|affinity)$/.test(key))return grant('CPU')
    if(/^net\d+$/.test(key))return grant('Network')
    if(/^(ide|sata|scsi|virtio)\d+$/.test(key)){
      if(String(c[key]).includes('cloudinit'))return cloud&&grant('CDROM')
      if(String(c[key]).includes('media=cdrom'))return grant('CDROM')
      return grant('Disk')
    }
    if(/^(boot|efidisk0|tpmstate0|rootfs|mp\d+|unused\d+)$/.test(key))return grant('Disk')
    if(/^(hotplug|tablet|acpi|kvm|machine|vga|audio0|rng0|smbios1|amd-sev|intel-tdx)$/.test(key))return hardware
    if(/^(ciuser|cipassword|ciupgrade|sshkeys|ipconfig\d+)$/.test(key))return cloud
    if(key==='nameserver'||key==='searchdomain')return r.type==='qemu'?cloud:grant('Network')
    return options
  }
  return {grant,edit,physical,cloud,root,hardware,options}
}
