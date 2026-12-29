import type {Params} from '../model.ts'

type RecordValue=Record<string,unknown>
export function stringValue(value:unknown):string {
  if(value==null)return ''
  if(typeof value==='boolean')return String(+value)
  // PVE returns parsed property strings (e.g. prune-backups) on reads.
  if(typeof value==='object'&&!Array.isArray(value))return Object.entries(value)
    .filter(([,n])=>n!=null).map(([key,n])=>key+'='+stringValue(n)).join(',')
  return String(value)
}

type FieldValue={
  key:string,kind?:string,fixed?:boolean,required?:boolean,clear?:'delete'|'empty'
}
export function editorParams(fields:FieldValue[],source:RecordValue,initial:Record<string,string>,values:Record<string,string>,update:boolean){
  const params:Params={}, deleted:string[]=[]
  for(const f of fields){
    const raw=values[f.key]??''
    const value=f.kind==='password'?raw:raw.trim()
    if(update&&!f.fixed&&initial[f.key]===raw&&!f.required) continue
    if(value)params[f.key]=value
    else if(source[f.key]!=null){
      if(f.clear==='delete')deleted.push(f.key)
      if(f.clear==='empty')params[f.key]=''
    }
  }
  if(deleted.length)params.delete=deleted.join(',')
  return params
}

// A scheduled job includes scheduling and display properties that vzdump rejects.
const backupOptions=[
  'all','bwlimit','compress','dumpdir','exclude','exclude-path','fleecing','ionice','lockwait',
  'mailnotification','mailto','mode','notes-template','notification-mode','pbs-change-detection-mode',
  'performance','pigz','pool','protected','prune-backups','quiet','remove','script','stdexcludes',
  'stop','stopwait','storage','tmpdir','vmid','zstd'
]
export function backupNowParams(job:RecordValue):Params{
  const result:Params={}
  for(const key of backupOptions){
    const value=job[key]
    if(value==null||value==='')continue
    if(key==='exclude-path'&&Array.isArray(value))result[key]=value.map(stringValue)
    else result[key]=stringValue(value)
  }
  return result
}
