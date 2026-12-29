import {useState} from 'react'
import {KeyRound,Lock,Shield,UserRound,Users} from 'lucide-react'
import {api,enc,timestamp,useApp,useCapabilities,useQuery,type Params} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {choice,Editor,enable,flag,join,names,note,Records,Selector,text,yesNo,type Item,type Input} from './shared'

const day=(unix:number)=>unix?new Date(unix*1000-new Date(unix*1000).getTimezoneOffset()*60000).toISOString().slice(0,10):''
const epoch=(date:string)=>date?Date.parse(date+'T00:00')/1000:0
const tokenIds=(users:Item[])=>users.flatMap(u=>(u.tokens??[]).map((t:Item)=>({...t,userid:u.userid})))
function Effective({id}:{id:string}){
  const [show,open]=useState(false)
  const q=useQuery<Record<string,Item>>(show?'/access/permissions':'',{userid:id})
  return <><Button onClick={()=>open(true)}>实际权限</Button>{show&&<Sheet title={id} onClose={()=>open(false)}>
    <div className="stack"><State {...q} retry={q.reload} empty={!Object.keys(q.data||{}).length}/>
    {Object.entries(q.data||{}).sort(([a],[b])=>a.localeCompare(b)).map(([path,privs])=><Section title={path} key={path}>
      <Group>{Object.entries(privs).map(([k,v])=><Row key={k} title={k} end={flag(v)?'可继承':'仅当前'}/>)}</Group>
    </Section>)}</div></Sheet>}</>
}
export function Access(){
  const [tab,show]=useState('users')
  const {can,any}=useCapabilities()
  const audit=can('/','Sys.Audit')
  const role=useQuery<Item>(tab==='roles'?'/access/roles/Administrator':'')
  const privileges=names(Object.keys(role.data??{}).sort())
  return <>
    <Selector labels={audit?{users:'用户',tokens:'API 令牌',groups:'用户组',roles:'角色',acl:'权限'}:{users:'用户',tokens:'API 令牌'}} value={tab} onChange={show}/>
    {tab==='users'&&<Records title="用户" path="/access/users" params={{full:1}} create={any('/access/groups','User.Modify')&&any('/access/realm','Realm.AllocateUser')?'添加':undefined} search="搜索用户或用户组"
      row={(u,select)=><Row icon={UserRound} title={u.userid} sub={join(u.firstname,u.lastname,u.email)} end={<Status value={flag(u.enable??1)?'enabled':'disabled'}/>} onClick={select}/>}
      details={(u,close,reload)=><UserEditor u={u} close={close} reload={reload}/>}/>}
    {tab==='tokens'&&<Tokens/>}
    {tab==='groups'&&<Records title="用户组" path="/access/groups" create={can('/access/groups','Group.Allocate')?'创建':undefined}
      row={(g,select)=><Row icon={Users} title={g.groupid} sub={g.comment} onClick={select}/>}
      details={(g,close,reload)=>{
        const path='/access/groups'+(g.groupid?'/'+enc(g.groupid):'')
        return <Editor title={g.groupid||'创建用户组'} fields={[...g.groupid?[]:[text('groupid','用户组 ID',undefined,true)],note]}
          source={g} onClose={close} after={reload} request={{title:'保存用户组',path,method:g.groupid?'PUT':'POST'}}
          remove={g.groupid?{title:'删除用户组 '+g.groupid,path,method:'DELETE'}:undefined}>
          {g.groupid&&<Facts data={{成员:String(g.users||'—')}}/>}
        </Editor>
      }}/>}
    {tab==='roles'&&<Records title="角色" path="/access/roles" create={can('/access','Sys.Modify')?'创建':undefined}
      row={(r,select)=><Row icon={Shield} title={r.roleid} sub={flag(r.special)?'内置角色':undefined} onClick={select}/>}
      details={(r,close,reload)=>{
        const path='/access/roles'+(r.roleid?'/'+enc(r.roleid):'')
        if(flag(r.special))return <Sheet title={r.roleid} onClose={close}><pre className="infra-log">{String(r.privs??'').split(/[,\s]+/).join('\n')}</pre></Sheet>
        return <Editor title={r.roleid||'创建角色'} source={r} onClose={close} after={reload}
          fields={[...r.roleid?[]:[text('roleid','角色 ID',undefined,true)],{key:'privs',label:'权限列表',multi:true,choices:privileges,clear:'empty'}]}
          request={{title:'保存角色',path,method:r.roleid?'PUT':'POST'}}
          remove={r.roleid?{title:'删除角色 '+r.roleid,path,method:'DELETE'}:undefined}/>
      }}/>}
    {tab==='acl'&&<PathACL title="访问控制"/>}
  </>
}

export function PathACL({path,title='权限',vlan=false}:{path?:string,title?:string,vlan?:boolean}){
  const {can}=useCapabilities()
  const allow=!path||can(path,'Permissions.Modify')
  const matches=(a:Item)=>!path||a.path===path||vlan&&(a.path||'').startsWith(path+'/')
  return <Records title={title} path="/access/acl" create={allow?'授权':undefined} filter={matches}
    row={(a,select)=><Row icon={Lock} title={(a.type==='group'?'@':'')+a.ugid} sub={join(a.path,a.roleid)}
      end={flag(a.propagate)?'可继承':'仅当前'} onClick={select}/>}
    details={(a,close,reload)=><Grant a={a} fixed={path} vlan={vlan} close={close} reload={reload}/>}/>
}

function Grant({a,close,reload,fixed,vlan}:{a:Item,close:()=>void,reload:()=>void,fixed?:string,vlan:boolean}){
  const {can}=useCapabilities()
  const roles=useQuery<Item[]>(a.path?'':'/access/roles')
  const {run,resources}=useApp()
  const users=useQuery<Item[]>(a.path?'':'/access/users',{full:1})
  const groups=useQuery<Item[]>(a.path?'':'/access/groups')
  const ids:Record<string,string[]>={users:users.data?.map(u=>u.userid)||[],groups:groups.data?.map(g=>g.groupid)||[],
    tokens:tokenIds(users.data??[]).map(t=>t.userid+'!'+t.tokenid)}
  const paths=['/','/access','/storage','/vms','/pool','/nodes','/sdn','/mapping',...resources.map(r=>r.vmid?'/vms/'+r.vmid:r.storage?'/storage/'+r.storage:r.type==='node'?'/nodes/'+r.node:r.pool?'/pool/'+r.pool:'').filter(Boolean)]
  const path='/access/acl'
  const key=({user:'users',group:'groups',token:'tokens'} as Record<string,string>)[a.type]
  if(a.path)return <Sheet title="授权详情" onClose={close} footer={<Button variant="danger" disabled={!key||!can(a.path,'Permissions.Modify')} onClick={()=>void run({
    title:'撤销 '+a.ugid+' 的 '+a.roleid+' 权限',detail:a.path,danger:true,path,method:'PUT',
    params:{path:a.path,roles:a.roleid,[key]:a.ugid,delete:1},after:()=>{close();reload()}
  })}>撤销授权</Button>}>
    <Facts data={{对象:a.ugid,角色:a.roleid,路径:a.path,向下继承:flag(a.propagate)}}/>
  </Sheet>
  return <Editor title="授予权限" onClose={close} after={reload}
    fields={[{...text('path','资源路径','/vms/100',true),suggestions:[...new Set(paths)],when:()=>!fixed},
      {key:'vlan',label:'VLAN',placeholder:'全部',kind:'number',min:1,when:()=>vlan},
      {...choice('target','对象类型',{users:'用户',groups:'用户组',tokens:'API 令牌'},'users'),required:true},
      {...text('object','对象 ID','user@pve',true),suggestions:v=>ids[v.target],hint:'令牌使用 user@pve!tokenid 格式'},
      roles.data?.length?{...choice('roles','角色',names(roles.data.map(r=>r.roleid))),required:true}:text('roles','角色','PVEAuditor',true),
      choice('propagate','向下继承',yesNo,'1')]}
    validate={v=>vlan&&+v.vlan>4096?'VLAN 最大值为 4096':undefined}
    transform={(_,v)=>({path:(fixed||v.path.trim())+(vlan&&v.vlan?'/'+v.vlan:''),[v.target]:v.object.trim(),roles:v.roles,propagate:v.propagate||'1'})}
    request={{title:'授予访问权限',detail:fixed,path,method:'PUT',danger:true}}>
    {fixed&&<Facts data={{授权路径:fixed}}/>}
  </Editor>
}

function UserEditor({u,close,reload}:{u:Item,close:()=>void,reload:()=>void}){
  const [pwd,set]=useState(false)
  const realms=useQuery<Item[]>(u.userid?'':'/access/domains')
  const groups=useQuery<Item[]>('/access/groups')
  const validate=(v:Item)=>v.password&&v.password.length<8?'密码至少 8 位':v.password!==v.repeat?'两次密码不一致':undefined
  const pwdFields:Input[]=[{key:'password',label:'密码',kind:'password',required:true,hint:'至少 8 位'},{key:'repeat',label:'确认密码',kind:'password',required:true}]
  const path='/access/users'+(u.userid?'/'+enc(u.userid):'')
  if(pwd)return <Editor key="password" title="修改密码" onClose={()=>set(false)} after={()=>{close();reload()}}
    validate={validate} transform={p=>{delete p.repeat;return p}} fields={[...pwdFields,{key:'confirmation-password',label:'当前操作员密码',kind:'password',hint:'部分账户修改密码时需要验证身份'}]}
    request={{title:'修改 '+u.userid+' 的密码',path:'/access/password',method:'PUT',params:{userid:u.userid},danger:true}}/>
  return <Editor title={u.userid||'添加用户'} source={{...u,expire:day(u.expire)}} fields={[
    ...u.userid?[]:[text('username','用户名',undefined,true),{...choice('realm','认证域',names((realms.data??[]).map(r=>r.realm)),'pve'),required:true},
      ...pwdFields.map(f=>({...f,when:(v:Item)=>v.realm==='pve'}))],
    enable,{key:'groups',label:'用户组',multi:true,choices:names((groups.data||[]).map(g=>g.groupid)),clear:'empty'},
    {...text('firstname','名'),clear:'empty'},{...text('lastname','姓'),clear:'empty'},
    {...text('email','邮箱'),kind:'email',clear:'empty'},{key:'expire',label:'失效日期',kind:'date',clear:'empty'},note]}
    validate={v=>v.realm==='pve'?validate(v):undefined} transform={(p,v)=>{
      if(!u.userid)p.userid=v.username.trim()+'@'+v.realm
      delete p.username;delete p.realm;delete p.repeat
      if('expire' in p)p.expire=epoch(v.expire)
      return p
    }}
    onClose={close} after={reload} request={{title:'保存用户',path,method:u.userid?'PUT':'POST'}}
    remove={u.userid&&u.userid!=='root@pam'?{title:'删除用户 '+u.userid,path,method:'DELETE'}:undefined}>
    {u.userid&&<div className="actions"><Button icon={Lock} onClick={()=>set(true)}>修改密码</Button><Effective id={u.userid}/></div>}
  </Editor>
}

const privsep={1:'使用独立权限',0:'继承用户全部权限'}
const policyLabels:Record<string,string>={
  'require-expiry':'强制过期','default-to-max-lifetime':'默认使用最长有效期',
  'disallow-expiry-extension':'禁止延长有效期','allow-extension-on-regenerate':'重置密钥时可延长',
  'require-privilege-separation':'强制权限隔离'
}
function Tokens(){
  const q=useQuery<Item[]>('/access/users',{full:1})
  const {can}=useCapabilities()
  const config=useQuery('/cluster/options')
  const [edit,show]=useState<Item>(),[filter,find]=useState(''),[policy,adjust]=useState(false)
  const users=q.data??[],tokens=tokenIds(users).filter(t=>(t.userid+'!'+t.tokenid).toLowerCase().includes(filter.toLowerCase()))
  const raw=config.data?.['token-policy']
  const options=typeof raw==='string'?Object.fromEntries(raw.split(',').map(s=>s.split('='))):raw||{}
  return <>
    <Section title="API 令牌" action={<div className="actions">{can('/','Sys.Modify')&&<Button disabled={!config.data} onClick={()=>adjust(true)}>策略</Button>}
      <Button disabled={!users.length} onClick={()=>show({})}>创建</Button></div>}>
      <div className="stack">
        <input type="search" aria-label="搜索令牌" placeholder="搜索用户或令牌" value={filter} onChange={e=>find(e.target.value)}/>
        <State {...q} empty={!tokens.length} retry={q.reload}/>
        <Group>{tokens.map(t=><Row key={t.userid+'!'+t.tokenid} icon={KeyRound} title={t.userid+'!'+t.tokenid}
          sub={join(t.comment,flag(t.privsep??1)?'独立权限':'继承权限',t.expire?timestamp(t.expire):'随用户过期')} onClick={()=>show(t)}/>)}</Group>
      </div>
    </Section>
    {policy&&<Editor title="令牌策略" source={options} onClose={()=>adjust(false)} after={config.reload}
      fields={[{key:'max-lifetime',label:'最长有效期（秒）',kind:'number',min:1},...Object.entries(policyLabels).map(([k,v])=>choice(k,v,yesNo,'0'))]}
      transform={(_,v)=>{const value=Object.entries(v).filter(([,n])=>Number(n)>0).map(([k,n])=>k+'='+n).join(',');return value?{'token-policy':value}:{delete:'token-policy'}}}
      request={{title:'更新集群令牌策略',path:'/cluster/options',method:'PUT',danger:true}}/>}
    {edit&&<TokenEditor token={edit} users={users} policy={options} close={()=>show(undefined)} reload={q.reload}/>}
  </>
}

function TokenEditor({token:t,users,policy:p,close,reload}:{token:Item,users:Item[],policy:Item,close:()=>void,reload:()=>void}){
  const {demo,run}=useApp()
  const [secret,show]=useState<Item>(),[error,warn]=useState(''),[busy,work]=useState(false)
  const [regen,rotate]=useState(false)
  const create=!t.tokenid
  const max=Number(p['max-lifetime']||0),required=max>0||flag(p['require-expiry'])
  const [life,change]=useState(create&&max?String(max):'')
  const [expiration,setDate]=useState(day(t.expire))
  const noExtend=flag(p['disallow-expiry-extension'])&&!(regen&&flag(p['allow-extension-on-regenerate']))
  const now=Math.floor(Date.now()/1000)
  const cap=noExtend&&t.expire?Math.min(+t.expire,now+(max||Infinity)):now+(max||Infinity)
  const path=(user:string,id:string)=>'/access/users/'+enc(user)+'/token/'+enc(id)
  async function save(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(demo||busy)return
    const data=new FormData(e.currentTarget)
    const user=t.userid||String(data.get('userid')),id=t.tokenid||String(data.get('tokenid')).trim()
    const expires=life?Math.floor(Date.now()/1000)+Number(life):epoch(expiration)
    const params:Params={comment:String(data.get('comment')||'')}
    if(create||life||expiration!==day(t.expire)){
      if(!expires&&(required||noExtend&&t.expire))return warn('当前策略要求有效的到期时间。')
      if(expires>cap&&(!life||noExtend&&t.expire&&expires>t.expire))return warn('到期时间超出策略允许范围。')
      params.expire=expires
    }
    const sep=String(data.get('privsep'))
    if(create||sep!==String(+flag(t.privsep??1)))params.privsep=sep
    if(regen)params.regenerate=1
    const endpoint=path(user,id)
    if(!create&&!regen){void run({path:endpoint,title:'更新令牌 '+id,method:'PUT',params,danger:true,after:()=>{close();reload()}});return}
    work(true);warn('')
    try{
      const value=await api(endpoint,create?'POST':'PUT',params)
      show(value);reload()
    }catch(e){warn((e as Error).message)}finally{work(false)}
  }
  if(secret)return <Sheet title="保存令牌密钥" onClose={()=>warn('关闭后无法再次查看密钥，请点击已保存。')}>
    <div className="stack">
      <small>密钥仅显示一次</small>
      <Field label="令牌 ID"><input readOnly value={secret['full-tokenid']} onFocus={e=>e.target.select()}/></Field>
      <Field label="密钥"><textarea readOnly value={secret.value} onFocus={e=>e.target.select()}/></Field>
      <Button variant="primary" onClick={close}>已保存</Button>
      {error&&<small>{error}</small>}
    </div>
  </Sheet>
  return <Sheet title={create?'创建 API 令牌':t.userid+'!'+t.tokenid} onClose={()=>{if(!busy)close()}}>
    <form className="stack" onSubmit={save}>
      {create?<><Field label="所属用户"><select name="userid">{users.map(u=><option key={u.userid}>{u.userid}</option>)}</select></Field>
        <Field label="名称"><input name="tokenid" required autoCapitalize="none"/></Field></>:<Effective id={t.userid+'!'+t.tokenid}/>}
      <Field label="权限隔离"><select name="privsep" defaultValue={+flag(t.privsep??1)}><option value="1">{privsep[1]}</option>
        {(!flag(p['require-privilege-separation'])||!create&&!flag(t.privsep??1))&&<option value="0">{privsep[0]}</option>}</select></Field>
      <Field label="到期日期" hint={noExtend?'策略禁止延长有效期':required?'策略要求令牌过期':'留空随用户过期'}>
        <input type="date" value={expiration} onChange={e=>{setDate(e.target.value);change('')}}/></Field>
      <Field label="或指定有效期（秒）" hint={life?'到期于 '+timestamp(now+Number(life)):max?'最长 '+max+' 秒':undefined}>
        <input type="number" min={1} max={Number.isFinite(cap)?Math.max(0,cap-now):undefined} value={life} onChange={e=>change(e.target.value)}/></Field>
      <Field label="备注"><input name="comment" defaultValue={t.comment}/></Field>
      {!create&&<label className="actions"><input type="checkbox" checked={regen} onChange={e=>rotate(e.target.checked)}/>重新生成密钥，旧密钥立即失效</label>}
      <State error={error}/>
      <div className="actions">
        {!create&&<Button variant="danger" disabled={busy} onClick={()=>void run({title:'撤销令牌 '+t.tokenid,path:path(t.userid,t.tokenid),method:'DELETE',danger:true,after:()=>{close();reload()}})}>撤销</Button>}
        <Button type="submit" variant={regen?'danger':'primary'} disabled={busy||demo}>{regen?'确认重置密钥':create?'创建':'保存'}</Button>
      </div>
    </form>
  </Sheet>
}
