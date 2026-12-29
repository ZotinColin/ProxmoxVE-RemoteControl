export type Service = {
  service:string,name?:string,desc?:string,state:string,'unit-state'?:string,'active-state'?:string
}
export function serviceControls(s:Service){
  const essential=['pveproxy','pvedaemon','pve-cluster'].includes(s.service.replace(/\.service$/,''))
  const running=s.state==='running'
  const unit=s['unit-state']
  const unavailable=unit==='not-found'?'未安装':unit==='masked'||unit==='masked-runtime'?'已屏蔽':
    unit==='unknown'||s.state==='unknown'?'状态未知':''
  const changing=['activating','deactivating','reloading','refreshing'].includes(s['active-state']??'')
  return {
    start:!running&&!unavailable&&!changing,
    reload:running&&!changing,
    stop:running&&!essential&&!changing,
    essential,unavailable
  }
}

export function wearout(value:unknown){
  if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return '—'
  const remaining=Number(value)
  return Number.isFinite(remaining)?(+(100-remaining).toFixed(2))+'%':'—'
}

export function networkDiff(text:string){
  const lines=text.trimEnd().split(/\r?\n/)
  return lines.map(line=>{
    const head=line.startsWith('--- ')||line.startsWith('+++ ')||line.startsWith('@@')
    const change=head?'context':line.startsWith('+')?'add':line.startsWith('-')?'remove':'context'
    return {line,change}
  })
}

// PVE may nest partitions or return them as separate records with a parent path.
export function diskTree(records:Record<string,any>[]){
  const disks=records.filter(d=>!d.parent)
  return disks.map(d=>{
    const partitions=new Map<string,Record<string,any>>()
    for(const item of d.partitions??[])partitions.set(item.devpath,item)
    for(const item of records)if(item.parent===d.devpath)partitions.set(item.devpath,item)
    return {...d,partitions:[...partitions.values()]} as Record<string,any>
  })
}

type JournalRecord = {
  ty?:string,c?:string,h?:string,t?:number,id?:string,pid?:number,p?:number,
  msg?:string,ids?:string[],names?:string[]
}
export const priorities=['紧急','警报','严重','错误','警告','通知','信息','调试']
export function journalEntries(entries:(JournalRecord|string)[]){
  let host='',older='',units:string[]=[],ids:string[]=[]
  const lines:{text:string,priority?:number,reboot?:boolean}[]=[]
  for(const [index,entry] of entries.entries()){
    if(typeof entry==='string'){
      // Legacy mini-journalreader surrounds its text output with cursors.
      if(!index)older=entry
      else if(index<entries.length-1)lines.push({text:entry})
      continue
    }
    switch(entry.ty){
      case 'host':host=entry.h??'';break
      case 'cursor':older ||= entry.c??'';break
      case 'identifiers':ids=entry.ids??[];break
      case 'units':units=entry.names??[];break
      default:{
        // mini-journalreader timestamps are microseconds since 1970.
        const time=entry.t?new Date(entry.t/1000).toLocaleString('zh-CN',{hour12:false}):''
        if(entry.ty==='reboot')lines.push({text:time+' · 系统重启',reboot:true})
        else {
          const id=(entry.id??'')+(entry.pid!=null?'['+entry.pid+']':'')
          const prefix=[time,host,id,entry.p==null?'':priorities[entry.p]].filter(Boolean).join(' · ')
          lines.push({text:prefix+'\n'+(entry.msg??''),priority:entry.p})
        }
      }
    }
  }
  return {lines:lines.reverse(),older,units,ids}
}
