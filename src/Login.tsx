import {useEffect, useState, type FormEvent} from 'react'
import {ArrowRight, ChevronLeft, Eye, EyeOff, KeyRound, Layers2, Plus, Server, ShieldAlert, Trash2} from 'lucide-react'
import {native, type Failure, type Profile} from './core'
import {Button, Field, Group, Row, Sheet, Tabs} from './ui'
import {demoProfile} from './demo'

export function Logo(){
  return <span className="logo" aria-hidden><Layers2 size={26} strokeWidth={2.4}/></span>
}
function Rack(){
  return <svg className="rack" aria-hidden viewBox="0 0 192 144" fill="none" strokeLinejoin="round" strokeWidth="1.6">
    <defs><pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle r="1" cx="4" cy="4" fill="currentColor" opacity=".17"/></pattern></defs>
    <path fill="url(#dots)" d="M4 0h188v144H4z"/>
    <g stroke="currentColor" opacity=".35" strokeDasharray="4 4"><path d="m108 137-83-42L4 105M28 40l135 68 28-15M68 103l-33 17"/></g>
    {[48,24,0].map((dy,i)=><g key={dy} transform={'translate(0 '+dy+')'} stroke={i===2?'#be4108':'currentColor'}>
      <path fill={i===2?'#fc793e':'var(--surface)'} d="m42 32 54-27 54 27v15L96 74 42 47Z"/>
      <path fill={i===2?'#ff9c65':'var(--soft)'} d="m42 32 54-27 54 27-54 27Z"/>
      <path d="M96 59v15M49 43l8 4m4 2 2 1m66-1 14-7"/>
      <circle cx="87" cy="62" r="1.7" fill={i===2?'white':'var(--brand)'} stroke="none"/>
    </g>)}
  </svg>
}
const fresh=():Profile=>({id:crypto.randomUUID(),name:'',user:'root@pam',url:'',token:false,remember:false})
export function Login({connected}:{connected:(p:Profile,demo:boolean)=>void}){
  const [profiles,save]=useState<Profile[]>([]), [profile,set]=useState(fresh)
  const [form,edit]=useState(false), [secret,password]=useState(''), [visible,reveal]=useState(false)
  const [error,fail]=useState(''),[busy,wait]=useState(false),[remove,askRemove]=useState(false)
  const [fingerprint,verify]=useState(''), [challenge,second]=useState(''), [otp,setOtp]=useState('')
  useEffect(()=>{if(window.Native) native<Profile[]>('profiles').then(items=>save(items??[])).catch(e=>fail(e.message))},[])
  const chooser=profiles.length>0&&!form
  const saved=profiles.find(p=>p.id===profile.id)
  const reuse=saved?.remember && saved.url===profile.url && saved.user===profile.user && saved.token===profile.token
  function change(p:Partial<Profile>){
    set({...profile,...p})
    fail('');second('');setOtp('')
  }
  function start(p:Profile){
    set(p);password('');edit(true);reveal(false);second('');fail('');setOtp('')
  }
  useEffect(()=>{
    window.appBack=()=>{if(closeSheet())return true;if(form&&profiles.length){edit(false);password('');fail('');return true}return false}
  })
  async function login(p:Profile){
    if(busy)return
    wait(true);fail('')
    try{
      const url=p.url.trim()
      const endpoint=new URL(url.includes('://')?url:'https://'+url)
      if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.pathname!=='/'||endpoint.hash||endpoint.search) throw Error('请输入 HTTPS 主机地址和端口')
      if(!url.includes('://')&&!/:\d+\/?$/.test(url))endpoint.port='8006'
      const result=await native<Profile>('login',{profile:{...p,user:p.user.trim(),url:endpoint.origin,name:p.name.trim()||endpoint.hostname},secret,otp,challenge})
      connected(result,false)
    }catch(err){
      const e=err as Failure
      if(e.fingerprint)verify(e.fingerprint)
      else if(e.challenge){second(e.challenge);setOtp('');if(challenge)fail('验证码不正确或已过期')}
      else fail(e.message)
    }finally{wait(false)}
  }
  function submit(e:FormEvent){e.preventDefault();void login(profile)}
  async function forget(){
    try {await native('delete',{profileId:profile.id});save(profiles.filter(p=>p.id!==profile.id));start(fresh());edit(false)}
    catch(e){fail((e as Error).message)}
    askRemove(false)
  }
  return <main className="login">
    <header className="between"><div className="actions"><Logo/><strong>PVE Remote</strong></div>
      {form&&profiles.length>0&&<Button icon={ChevronLeft} variant="plain" disabled={busy} onClick={()=>window.appBack()}>服务器</Button>}</header>
    <div className="welcome"><h1>{chooser?'选择服务器':saved?'登录服务器':'连接服务器'}</h1><Rack/></div>
    {chooser?<div className="stack">
      <Group>{profiles.map(p=><Row key={p.id} icon={Server} title={p.name} sub={p.user+' · '+p.url.replace('https://','')} onClick={()=>start(p)}/>)}</Group>
      <Button icon={Plus} variant="primary" onClick={()=>start(fresh())}>添加服务器</Button>
      {error&&<p role="alert" className="danger-text">{error}</p>}
    </div>:<form onSubmit={submit} className="stack">
      <Tabs items={[{value:'account',label:'账号密码'},{value:'token',label:'API 令牌'}]} value={profile.token?'token':'account'} onChange={v=>{change({token:v==='token',user:v==='token'?'':'root@pam'});password('')}}/>
      <Field label="服务器地址"><input required placeholder="192.168.1.10:8006" inputMode="url" autoCapitalize="none" spellCheck={false} value={profile.url} onChange={e=>{change({url:e.target.value,fingerprint:undefined,name:''});if(saved)password('')}}/></Field>
      <Field label={profile.token?'令牌 ID':'用户名与认证域'}><input required value={profile.user} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={profile.token?'user@pve!mobile':'root@pam'} onChange={e=>change({user:e.target.value})}/></Field>
      <Field label={profile.token?'令牌密钥':'密码'}><div className="secret"><input required={!reuse} type={visible?'text':'password'} value={secret} placeholder={reuse?'已保存，留空继续使用':'请输入'+(profile.token?'令牌密钥':'密码')} autoComplete="current-password" onChange={e=>{password(e.target.value);second('');fail('')}}/>
        <Button variant="plain" icon={visible?EyeOff:Eye} aria-label={visible?'隐藏密码':'显示密码'} onClick={()=>reveal(!visible)}/></div></Field>
      {challenge&&<Field label="动态验证码"><input required autoFocus autoComplete="one-time-code" inputMode="numeric" value={otp} onChange={e=>setOtp(e.target.value)}/></Field>}
      <details><summary>连接选项</summary><div className="stack">
        <Field label="服务器别名"><input placeholder="默认使用主机名" value={profile.name} onChange={e=>change({name:e.target.value})}/></Field>
        {profile.fingerprint&&<small>SHA-256<br/>{profile.fingerprint}</small>}
        {saved&&<Button icon={Trash2} onClick={()=>askRemove(true)}>移除服务器</Button>}
      </div></details>
      <label className="remember"><input type="checkbox" checked={profile.remember} onChange={e=>change({remember:e.target.checked})}/><KeyRound size={16}/>在此设备保存{profile.token?'密钥':'密码'}</label>
      {error&&<p role="alert" className="danger-text">{error}</p>}
      <Button className="connect" type="submit" variant="primary" disabled={busy}>{busy?'连接中…':challenge?'验证并登录':'连接'}<ArrowRight size={19}/></Button>
    </form>}
    <Button variant="plain" className="demo-link" disabled={busy} onClick={()=>connected(demoProfile,true)}>体验演示集群</Button>
    {fingerprint&&<Sheet title="核对服务器证书" onClose={()=>verify('')} footer={<><Button onClick={()=>verify('')}>取消</Button><Button variant="primary" onClick={()=>{const p={...profile,fingerprint};verify('');set(p);void login(p)}}>指纹一致，信任</Button></>}>
      <div className="stack"><p><ShieldAlert size={20}/> {profile.url} 的证书未通过系统验证。请与 PVE 节点的 SHA-256 指纹核对。</p><code>{fingerprint}</code></div></Sheet>}
    {remove&&<Sheet title="移除此服务器？" onClose={()=>askRemove(false)} footer={<Button variant="danger" onClick={forget}>移除</Button>}>{profile.name} 的本地连接和已保存凭据将被删除。</Sheet>}
  </main>
}
export function closeSheet() {
  const top=Array.from(document.querySelectorAll('dialog[open]')).at(-1)
  if(!top)return false
  top.dispatchEvent(new Event('cancel',{cancelable:true}))
  return true
}
