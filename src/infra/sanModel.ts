type Row=Record<string,any>
export function users(lun:Row){
  return ['storage','guest','process'].flatMap(k=>[lun['used-by-'+k]].flat().filter(Boolean)).join(', ')
}
export function baseVolume(volumes:Row[],type:string,wwid:string){
  const suffix=(type==='nvmeof'?':nvme-':'.dm-uuid-mpath-')+wwid
  return volumes.find(v=>v.volid.endsWith(suffix))?.volid
}
export function sameLun(previous:Row,rows:Row[],wipe=false){
  const live=rows.find(r=>r.wwid===previous.wwid&&r['by-id']===previous['by-id'])
  return live&&live.size===previous.size&&!users(live)&&(wipe?!!live['by-id']:live.usage==='unused')&&
    live.multipath===previous.multipath&&live['paths-active']===previous['paths-active']
}
