import {isGuest,type Resource} from '../model.ts'

export type VolumeInfo={volid?:string,content?:string,vmid?:number|string,format?:string}
export function backupType(v:VolumeInfo){
  if(v.content!=='backup'&&!v.volid?.includes(':backup/')&&!v.format?.startsWith('pbs-'))return
  return v.format==='pbs-ct'||/vzdump-(lxc|openvz)-|backup\/ct\//.test(v.volid||'')?'lxc':'qemu'
}
export function volumeOwner(v:VolumeInfo,storage:Resource,inventory:Resource[]){
  // The content API may omit content and return only the volume identifier.
  const file=v.volid?.split(':').slice(1).join(':')||''
  const disk=!backupType(v)&&!['iso','vztmpl','snippets','import'].includes(v.content||'')
    && !/^(iso|vztmpl|snippets|import)\//.test(file)
    && (['images','rootdir'].includes(v.content||'')||!!v.vmid||/^(?:\d+\/|vm-|base-|subvol-)/.test(file))
  if(!disk)return
  const vmid=Number(v.vmid||file.match(/^(?:(?:vm|base|subvol)-)?(\d+)(?:-|\/)/)?.[1])
  const guest=inventory.find(g=>isGuest(g)&&Number(g.vmid)===vmid)
  const store=inventory.find(s=>s.type==='storage'&&s.id===storage.id)??storage
  const local=store.shared===false||store.shared===0||store.shared==='0'
  const blocked=!!guest&&(guest.node===storage.node||!local)
  return {vmid,guest,blocked}
}
