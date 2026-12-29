export const hashLengths={md5:32,sha1:40,sha224:56,sha256:64,sha384:96,sha512:128}
export function mediaName(content:string,name:string,format:string){
  const file=name.trim()
  if(!file||/[\x00-\x1f/\\"]/.test(file))return
  if(content==='iso'&&/\.(img|iso)$/i.test(file))return file
  if(content==='vztmpl'&&/\.tar\.(gz|xz|zst)$/i.test(file))return file
  if(content==='import'){
    if(/\.(ova|qcow2|vmdk|raw)$/i.test(file))return file
    if(/\.img$/i.test(file)&&['raw','qcow2','vmdk'].includes(format))return file+'.'+format
  }
}
export function ociParts(text:string){
  const value=text.trim()
  const split=value.lastIndexOf(':')>value.lastIndexOf('/')?value.lastIndexOf(':'):value.length
  const repo=value.slice(0,split),tag=value.slice(split+1)
  if(split<value.length&&!/^[\w][\w.-]{0,127}$/.test(tag))return
  const parts=repo.split('/')
  if(parts.length>1&&/[.:]/.test(parts[0])){
    const [host,port,...extra]=parts.shift()!.split(':')
    if(extra.length||port!=null&&(!/^\d+$/.test(port)||+port>65535||!+port))return
    if(!host.split('.').every(k=>/^[a-z\d]([a-z\d-]*[a-z\d])?$/i.test(k)))return
  }
  if(!parts.every(k=>/^[a-z0-9]+(?:(?:\.|__?|-+)[a-z0-9]+)*$/.test(k)))return
  return {repo,tag}
}
