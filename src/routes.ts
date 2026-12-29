import {type Resource,type Page} from './model.ts'

export function locationFor(tab:string,page?:Page,section?:string){
  const query=new URLSearchParams({tab})
  if(page&&['guest','node','storage','firewall'].includes(page.kind)&&'resource' in page&&page.kind!=='console'){
    query.set('resource',page.resource.id)
    if(page.kind==='firewall')query.set('firewall','1')
    if(section||page.initial)query.set('view',section||page.initial!)
  }else if(page?.kind==='tasks'){
    query.set('history',page.node)
    if(page.vmid)query.set('vmid',String(page.vmid))
  }else if(page?.kind==='datacenter'||page?.kind==='more'){
    if(page.kind==='more')query.set('category',page.category)
    else query.set('dc','1')
    if(page.initial)query.set('view',page.initial)
  }
  return '#'+query.toString()
}
export function pageFor(route:string,resources:Resource[],sections:string[],categories:string[]){
  const params=new URLSearchParams(route.slice(1))
  const current=params.get('tab')
  const tab=current==='inventory'||current==='manage'||current==='tasks'?current:'home'
  const resource=resources.find(n=>n.id===params.get('resource'))
  const initial=params.get('view')||undefined,category=params.get('category')
  const history=params.get('history'),vmid=Number(params.get('vmid'))
  let page:Page|undefined
  if(resource&&['qemu','lxc','node','storage'].includes(resource.type)){
    const key=resource.type==='node'?'node':resource.type==='storage'?'storage':'guest'
    const views={node:'overview resources network services disks hardware updates log access settings',storage:'files settings stats',guest:'overview hardware backup snapshot'}
    page={kind:key!=='storage'&&params.has('firewall')?'firewall':key,resource,initial:initial&&views[key].split(' ').includes(initial)?initial:undefined}
  }else if(history&&resources.some(n=>n.node===history)){
    page={kind:'tasks',node:history,vmid:Number.isInteger(vmid)&&vmid>0?vmid:undefined}
  }else if(category&&categories.includes(category))page={kind:'more',category,initial}
  else if(params.has('dc')&&(!initial||sections.includes(initial)||initial.startsWith('pools/')))page={kind:'datacenter',initial}
  return {tab,page} as const
}
