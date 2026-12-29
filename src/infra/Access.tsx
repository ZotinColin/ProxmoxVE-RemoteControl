import {useState} from 'react'
import {KeyRound,Lock,Shield,UserRound,Users} from 'lucide-react'
import {api,enc,timestamp,useApp,useQuery} from '../core'
import {Button,Facts,Field,Row,Sheet,State,Status} from '../ui'
import {choice,Editor,enable,flag,join,names,note,Records,Selector,text,yesNo,type Item,type Input} from './shared'

const expire:Input={key:'expire',kind:'number',min:0,label:'过期时间（Unix 秒）',hint:'0 表示不额外限制有效期'}
export function Access(){
  const [tab,show]=useState('users')
  return <>
    <Selector labels={{users:'用户',tokens:'API 令牌',groups:'用户组',roles:'角色',acl:'权限'}} value={tab} onChange={show}/>
    {tab==='users'&&<Records title="用户" path="/access/users" params={{full:1}} create="添加" search="搜索用户或用户组"
      row={(u,select)=><Row icon={UserRound} title={u.userid} sub={join(u.firstname,u.lastname,u.email)} end={<Status value={flag(u.enable??1)?'enabled':'disabled'}/>} onClick={select}/>}
      details={(u,close,reload)=><UserEditor u={u} close={close} reload={reload}/>}/>}
    {tab==='tokens'&&<Tokens/>}
    {tab==='groups'&&<Records title="用户组" path="/access/groups" create="创建"
      row={(g,select)=><Row icon={Users} title={g.groupid} sub={g.comment} onClick={select}/>}
      details={(g,close,reload)=>{
        const path='/access/groups'+(g.groupid?'/'+enc(g.groupid):'')
        return <Editor title={g.groupid||'创建用户组'} fields={[...g.groupid?[]:[text('groupid','用户组 ID',undefined,true)],note]}
          source={g} onClose={close} after={reload} request={{title:'保存用户组',path,method:g.groupid?'PUT':'POST'}}
          remove={g.groupid?{title:'删除用户组 '+g.groupid,path,method:'DELETE'}:undefined}>
          {g.groupid&&<Facts data={{成员:String(g.users||'—')}}/>}
        </Editor>
      }}/>}
    {tab==='roles'&&<Records title="角色" path="/access/roles" create="创建"
      row={(r,select)=><Row icon={Shield} title={r.roleid} sub={flag(r.special)?'内置角色':undefined} onClick={select}/>}
      details={(r,close,reload)=>{
        const path='/access/roles'+(r.roleid?'/'+enc(r.roleid):'')
        if(flag(r.special))return <Sheet title={r.roleid} onClose={close}><pre className="infra-log">{String(r.privs??'').split(/[,\s]+/).join('\n')}</pre></Sheet>
        return <Editor title={r.roleid||'创建角色'} source={r} onClose={close} after={reload}
          fields={[...r.roleid?[]:[text('roleid','角色 ID',undefined,true)],{key:'privs',label:'权限列表',kind:'textarea',hint:'逗号分隔，例如 VM.Audit,VM.PowerMgmt',clear:'empty'}]}
          request={{title:'保存角色',path,method:r.roleid?'PUT':'POST'}}
          remove={r.roleid?{title:'删除角色 '+r.roleid,path,method:'DELETE'}:undefined}/>
      }}/>}
    {tab==='acl'&&<Records title="访问控制" path="/access/acl" create="授权"
      row={(a,select)=><Row icon={Lock} title={a.ugid} sub={join(a.path,a.roleid)} end={flag(a.propagate)?'可继承':'仅当前'} onClick={select}/>}
      details={(a,close,reload)=><Grant a={a} close={close} reload={reload}/>}/>}
  </>
}

function Grant({a,close,reload}:{a:Item,close:()=>void,reload:()=>void}){
  const roles=useQuery<Item[]>(a.path?'':'/access/roles')
  const {run}=useApp()
  const path='/access/acl'
  const key=({user:'users',group:'groups',token:'tokens'} as Record<string,string>)[a.type]
  if(a.path)return <Sheet title="授权详情" onClose={close} footer={<Button variant="danger" disabled={!key} onClick={()=>void run({
    title:'撤销 '+a.ugid+' 的 '+a.roleid+' 权限',detail:a.path,danger:true,path,method:'PUT',
    params:{path:a.path,roles:a.roleid,[key]:a.ugid,delete:1},after:()=>{close();reload()}
  })}>撤销授权</Button>}>
    <Facts data={{对象:a.ugid,角色:a.roleid,路径:a.path,向下继承:flag(a.propagate)}}/>
  </Sheet>
  return <Editor title="授予权限" onClose={close} after={reload}
    fields={[text('path','资源路径','/vms/100',true),
      {...choice('target','对象类型',{users:'用户',groups:'用户组',tokens:'API 令牌'},'users'),required:true},
      {...text('object','对象 ID','user@pve',true),hint:'令牌使用 user@pve!tokenid 格式'},
      roles.data?.length?{...choice('roles','角色',names(roles.data.map(r=>r.roleid))),required:true}:text('roles','角色','PVEAuditor',true),
      choice('propagate','向下继承',yesNo,'1')]}
    transform={(_,v)=>({path:v.path.trim(),[v.target]:v.object.trim(),roles:v.roles,propagate:v.propagate||'1'})}
    request={{title:'授予访问权限',path,method:'PUT',danger:true}}/>
}

function UserEditor({u,close,reload}:{u:Item,close:()=>void,reload:()=>void}){
  const [pwd,set]=useState(false)
  const path='/access/users'+(u.userid?'/'+enc(u.userid):'')
  if(pwd)return <Editor title="修改密码" onClose={()=>set(false)} after={()=>{close();reload()}}
    fields={[{key:'password',label:'新密码',kind:'password',required:true},{key:'confirmation-password',label:'当前操作员密码',kind:'password',hint:'部分账户修改密码时需要验证身份'}]}
    request={{title:'修改 '+u.userid+' 的密码',path:'/access/password',method:'PUT',params:{userid:u.userid},danger:true}}/>
  return <Editor title={u.userid||'添加用户'} source={u} fields={[
    {...text('userid','用户 ID','user@pve',true),when:()=>!u.userid},
    {key:'password',kind:'password',label:'密码',when:v=>!u.userid&&v.userid.endsWith('@pve')},
    enable,{...text('groups','用户组','ops,admins'),clear:'empty'},
    {...text('firstname','名'),clear:'empty'},{...text('lastname','姓'),clear:'empty'},
    {...text('email','邮箱'),kind:'email',clear:'empty'},expire,note]}
    onClose={close} after={reload} request={{title:'保存用户',path,method:u.userid?'PUT':'POST'}}
    remove={u.userid&&u.userid!=='root@pam'?{title:'删除用户 '+u.userid,path,method:'DELETE'}:undefined}>
    {u.userid&&<Button icon={Lock} onClick={()=>set(true)}>修改密码</Button>}
  </Editor>
}

const privsep={1:'使用独立权限',0:'继承用户全部权限'}
function Tokens(){
  const q=useQuery<Item[]>('/access/users',{full:1})
  const [selected,select]=useState('')
  const user=selected||q.data?.[0]?.userid
  const path='/access/users/'+enc(user)+'/token'
  return <>
    <State {...q} empty={!q.data?.length} retry={q.reload}/>
    {user&&<>
      <Field label="所属用户"><select value={user} onChange={e=>select(e.target.value)}>
        {q.data?.map(u=><option key={u.userid}>{u.userid}</option>)}
      </select></Field>
      <Records key={user} title="API 令牌" path={path} create="创建"
        row={(t,show)=><Row icon={KeyRound} title={t.tokenid} sub={join(t.comment,flag(t.privsep)?'独立权限':'继承账户权限',t.expire?timestamp(t.expire):'')} onClick={show}/>}
        details={(t,close,reload)=>t.tokenid?<Editor title={t.tokenid} source={t} onClose={close} after={reload}
          fields={[choice('privsep','权限隔离',privsep,'1'),expire,note]}
          request={{title:'更新令牌 '+t.tokenid,detail:user,path:path+'/'+enc(t.tokenid),method:'PUT',danger:true}}
          remove={{title:'撤销令牌 '+t.tokenid,detail:'使用此令牌的客户端将立即失去访问权限。',path:path+'/'+enc(t.tokenid),method:'DELETE'}}/>:
          <CreateToken path={path} user={user} close={close} reload={reload}/>}/>
    </>}
  </>
}

function CreateToken({path,user,close,reload}:{path:string,user:string,close:()=>void,reload:()=>void}){
  const [secret,setSecret]=useState<Item>()
  const [dismiss,askDismiss]=useState(false)
  const [error,warn]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    const tokenid=String(data.get('tokenid')).trim()
    setBusy(true)
    try{
      const result=await api(path+'/'+enc(tokenid),'POST',{privsep:String(data.get('privsep')),comment:String(data.get('comment')||'')||undefined,expire:String(data.get('expire')||'')||undefined})
      setSecret(result)
      reload()
    }catch(err){warn((err as Error).message)}finally{setBusy(false)}
  }
  // Keep the one-time secret in this dialog only. Never put it in the query cache.
  if(secret)return <Sheet title="令牌已创建" onClose={()=>askDismiss(true)}>
    <div className="stack">
      <p className="infra-alert">密钥仅显示一次，请在关闭前保存。</p>
      <Field label="令牌 ID"><input readOnly onFocus={e=>e.target.select()} value={secret['full-tokenid']}/></Field>
      <Field label="密钥"><textarea readOnly onFocus={e=>e.target.select()} value={secret.value}/></Field>
      {dismiss&&<small>关闭后无法再次查看密钥。</small>}
      <Button variant="primary" onClick={close}>{dismiss?'确认关闭':'已保存'}</Button>
    </div>
  </Sheet>
  return <Sheet title="创建 API 令牌" onClose={()=>{if(!busy)close()}}>
    <form className="stack" onSubmit={submit}>
      <Facts data={{所属用户:user}}/>
      <Field label="令牌名称" hint="以字母开头，可含数字、点、连字符和下划线"><input name="tokenid" required pattern="[a-zA-Z][a-zA-Z0-9._\-]+" autoCapitalize="none"/></Field>
      <Field label="权限隔离"><select name="privsep" defaultValue="1"><option value="1">{privsep[1]}</option><option value="0">{privsep[0]}</option></select></Field>
      <Field label={expire.label}><input name="expire" type="number" min="0"/></Field>
      <Field label="备注"><input name="comment"/></Field>
      <State error={error}/>
      <Button type="submit" variant="primary" disabled={busy}>创建令牌</Button>
    </form>
  </Sheet>
}
