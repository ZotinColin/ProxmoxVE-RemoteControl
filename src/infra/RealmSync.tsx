import {enc,timestamp,useApp,useQuery,type Params} from '../core'
import {Button,Row,Status} from '../ui'
import {choice,Editor,flag,join,Records,text,yesNo,type Input,type Item} from './shared'

const property=(v:any):Item=>typeof v==='object'?v||{}:Object.fromEntries(String(v||'').split(',').map(s=>[s.slice(0,s.indexOf('=')),s.slice(s.indexOf('=')+1)]))
const scopes={both:'用户和组',users:'仅用户',groups:'仅组'}
export const removeOptions:Input={key:'remove-vanished',label:'清理已消失的内容',multi:true,choices:{entry:'用户与组',properties:'属性',acl:'权限'},clear:'empty'}
export function syncParams(p:Params){
  if('remove-vanished' in p)p['remove-vanished']=String(p['remove-vanished']||'none').replaceAll(',',';')
  return p
}
export function realmSource(data:Item){
  const sync=property(data['sync-defaults-options']),tfa=property(data.tfa)
  return {...data,password:'','client-key':'',auth:tfa.type,step:tfa.step,digits:tfa.digits,yubiId:tfa.id,yubiUrl:tfa.url,
    syncEnable:sync['enable-new'],syncScope:sync.scope,syncRemove:sync['remove-vanished']==='none'?'':sync['remove-vanished']}
}
export function realmAdvanced(type:(v:Item)=>string):Input[]{
  const directory=(v:Item)=>['ldap','ad'].includes(type(v))
  return [
    {...choice('syncScope','默认范围',scopes),section:'默认同步策略',clear:'empty',when:directory},
    {...choice('syncEnable','启用新用户',yesNo),clear:'empty',when:directory},
    {...removeOptions,key:'syncRemove',when:directory},
    {...choice('auth','强制方式',{oath:'OATH / TOTP',yubico:'Yubico'}),section:'二次认证',clear:'empty',when:v=>type(v)!=='openid'},
    {key:'step',label:'步长（秒）',kind:'number',min:10,clear:'empty',when:v=>type(v)!=='openid'&&v.auth==='oath'},
    {...choice('digits','位数',{'6':'6','7':'7','8':'8'}),clear:'empty',when:v=>type(v)!=='openid'&&v.auth==='oath'},
    ...[text('yubiId','Yubico API ID'),{key:'yubiKey',kind:'password' as const,label:'Yubico API 密钥'},
      {...text('yubiUrl','服务地址'),clear:'empty' as const}].map(f=>({...f,when:(v:Item)=>type(v)!=='openid'&&v.auth==='yubico'}))
  ]
}
export function realmParams(p:Params,v:Item,data:Item){
  const tfa=property(data.tfa)
  const remove=String(p.delete||'').split(',').filter(Boolean)
  if('syncScope' in p||'syncEnable' in p||'syncRemove' in p){
    const sync=[v.syncScope&&'scope='+v.syncScope,v.syncEnable&&'enable-new='+v.syncEnable,'remove-vanished='+(v.syncRemove.replaceAll(',',';')||'none')]
    p['sync-defaults-options']=sync.filter(Boolean).join(',')
  }
  if(['auth','digits','step','yubiId','yubiKey','yubiUrl'].some(k=>k in p)){
    if(v.auth==='oath')p.tfa=['type=oath',v.step&&'step='+v.step,v.digits&&'digits='+v.digits].filter(Boolean).join(',')
    else if(v.auth==='yubico')p.tfa=['type=yubico','id='+v.yubiId,'key='+(v.yubiKey||tfa.key||''),v.yubiUrl&&'url='+v.yubiUrl].filter(Boolean).join(',')
    else if(data.tfa)remove.push('tfa')
  }
  for(const k of ['auth','digits','step','yubiId','yubiKey','yubiUrl','syncScope','syncEnable','syncRemove'])delete p[k]
  p.delete=remove.join(',')||undefined
  return p
}

export function SyncJobs(){
  const path='/cluster/jobs/realm-sync'
  const {run}=useApp()
  const domains=useQuery<Item[]>('/access/domains')
  const choices=Object.fromEntries((domains.data||[]).filter(d=>['ldap','ad'].includes(d.type)).map(d=>[d.realm,d.realm]))
  return <Records path={path} title="目录同步计划" create="添加"
    row={(j,select)=><Row title={join(j.realm,j.schedule)} sub={join(j.comment,j['next-run']&&timestamp(j['next-run']))}
      end={<Status value={flag(j.enabled??1)?'enabled':'disabled'}/>} onClick={select}/>}
    details={(j,close,reload)=>{
      const target=path+'/'+enc(j.id||'')
      return <Editor title={j.id||'新建同步计划'} source={{...j,'remove-vanished':j['remove-vanished']==='none'?'':j['remove-vanished']}}
        onClose={close} after={reload} fields={[
          {...text('id','计划 ID',undefined,true),when:()=>!j.id},{...choice('realm','认证域',choices),required:true,when:()=>!j.id},
          text('schedule','执行时间','03:00',true),choice('enabled','启用',yesNo,'1'),choice('scope','范围',scopes,'both'),
          choice('enable-new','启用新增用户',yesNo),removeOptions,{key:'comment',label:'备注',clear:'empty'}]}
        pathFor={v=>j.id?target:path+'/'+enc(v.id)} transform={p=>{delete p.id;return syncParams(p)}}
        request={{path:target,method:j.id?'PUT':'POST',title:'保存同步计划',detail:'清理选项可能影响已有用户及授权。',danger:true}}
        remove={j.id?{path:target,title:'删除同步计划',method:'DELETE'}:undefined}>
        {j.id&&<Button onClick={()=>void run({title:'立即同步 '+j.realm,path:'/access/domains/'+enc(j.realm)+'/sync',danger:true,
          detail:'按已保存的计划同步。清理范围 · '+(j['remove-vanished']||'无'),
          params:{scope:j.scope,'enable-new':j['enable-new'],'remove-vanished':j['remove-vanished']},after:()=>{close();reload()}})}>立即运行已保存计划</Button>}
      </Editor>
    }}/>
}
