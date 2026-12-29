import {useEffect, useState, type FormEvent} from 'react'
import {ArrowRight, ChevronLeft, Eye, EyeOff, KeyRound, Layers2, Plus, Server, ShieldAlert, Trash2} from 'lucide-react'
import {native,usePreference,type Failure,type Profile} from './core'
import {availableFactors,defaultRealm,inRealm,normalizeServer,readChallenge,realmFor,type Discovery,type Saved,type Factor} from './loginFlow'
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
const fresh=():Saved=>({id:crypto.randomUUID(),name:'',user:'root@pam',url:'',token:false,remember:false})

export function Login({connected}:{connected:(p:Profile,demo:boolean)=>void}){
  const [language,setLanguage]=usePreference('login-language','zh')
  const t=(zh:string,en:string)=>language==='en'?en:zh
  const [profiles,save]=useState<Saved[]>([]),[profile,set]=useState<Saved>(fresh)
  const [form,edit]=useState(false),[secret,password]=useState(''),[visible,reveal]=useState(false)
  const [error,fail]=useState(''),[busy,wait]=useState(false),[remove,askRemove]=useState(false)
  const [fingerprint,verify]=useState(''),[challenge,second]=useState(''),[otp,setOtp]=useState('')
  const [factor,choose]=useState<Factor>('totp')
  const [server,discovered]=useState<Discovery>()
  const [consent,agree]=useState(false),[oidc,authorize]=useState(false)
  const [notice,notify]=useState<{profile:Profile,text:string}>()
  const options=readChallenge(challenge)
  const factors=availableFactors(options)
  const names:Record<Factor,string>={totp:t('动态验证码','TOTP'),recovery:t('恢复码','Recovery key'),yubico:'Yubico OTP',webauthn:'WebAuthn',u2f:t('U2F 安全密钥','U2F security key')}
  const chooser=profiles.length>0&&!form
  const saved=profiles.find(p=>p.id===profile.id)
  const reuse=saved?.remember&&saved.url===profile.url&&saved.user===profile.user&&saved.token===profile.token
  const realm=realmFor(profile.user)
  const selected=server?.realms.find(r=>r.realm===realm)
  const openId=!profile.token&&selected?.type==='openid'
  const ready=!server?.consent||consent
  useEffect(()=>{if(window.Native)native<Saved[]>('profiles').then(items=>save(items??[])).catch(e=>fail(e.message))},[])
  useEffect(()=>{
    window.appBack=()=>{
      if(closeSheet()||busy)return true
      if(challenge){resetChallenge();return true}
      if(server){discovered(undefined);agree(false);password('');fail('');return true}
      if(form&&profiles.length){edit(false);password('');fail('');return true}
      return false
    }
  })
  function resetChallenge(){second('');setOtp('');fail('')}
  function change(p:Partial<Saved>){set({...profile,...p});resetChallenge()}
  function start(p:Saved){
    set(p);password('');edit(true);reveal(false);resetChallenge();discovered(undefined);agree(false)
  }
  function updateUser(value:string){
    if(profile.token){change({user:value});return}
    const full=server?.realms.some(r=>r.realm===realmFor(value))
    if(full&&realmFor(value)!==realm)password('')
    change({user:full?value:value+'@'+realm})
  }
  async function discover(p:Saved){
    if(busy)return
    wait(true);fail('')
    try{
      const endpoint=normalizeServer(p)
      const data=await native<Discovery>('discover',{profile:{...endpoint,user:'root@pam',token:false}})
      const auto=!p.token&&!saved&&p.user==='root@pam'
      const user=auto?inRealm(p.user,defaultRealm(data.realms)):p.user
      if(user!==p.user)password('')
      set({...p,url:endpoint.url,user});discovered(data);agree(false)
    }catch(err){
      const e=err as Failure
      if(e.fingerprint)verify(e.fingerprint)
      else fail(e.message)
    }finally{wait(false)}
  }
  async function login(resume=false){
    if(busy||!ready)return
    if(!server){await discover(profile);return}
    wait(true);fail('')
    try{
      const p=normalizeServer(profile)
      const args:Record<string,unknown>={profile:p}
      if(resume)args.resume=true
      else if(openId){
        authorize(true)
        args.realm=realm
        args.profile={...p,user:'oidc@'+realm,remember:false}
      }else{
        let response=otp.trim()
        if(challenge&&factor==='webauthn')response=JSON.stringify(await native('passkey',{profile:p,publicKey:options.webauthn?.publicKey}))
        if(challenge&&factor==='u2f')response=JSON.stringify(await native('securityKey',{profile:p,request:options.u2f}))
        Object.assign(args,{secret,otp:response,challenge,factor})
      }
      const result=await native<Profile>('login',args)
      password('');resetChallenge()
      let info=''
      try{
        const sub=await native<{status?:string,message?:string}>('request',{method:'GET',path:'/nodes/localhost/subscription'})
        if(sub?.status?.toLowerCase()!=='active')info=sub?.message||t('当前节点没有有效订阅。','No valid subscription on this node.')
      }catch{info=t('未能读取节点订阅状态。','Subscription status unavailable.')}
      if(info)notify({profile:result,text:info})
      else connected(result,false)
    }catch(err){
      const e=err as Failure
      if(e.challenge){
        const available=availableFactors(readChallenge(e.challenge))
        second(e.challenge);choose(available.includes(factor)?factor:available[0]??'totp');setOtp('')
        if(challenge)fail(e.message)
      }else{
        if(resume)save(profiles.map(p=>p.id===profile.id?{...p,resumable:false}:p))
        fail(e.message)
      }
    }finally{authorize(false);wait(false)}
  }
  function submit(e:FormEvent){e.preventDefault();void login()}
  async function forget(){
    try {
      await native('delete',{profileId:profile.id})
      localStorage.removeItem('console.clips.'+profile.id)
      save(profiles.filter(p=>p.id!==profile.id));start(fresh());edit(false)
    }
    catch(e){fail((e as Error).message)}
    askRemove(false)
  }
  async function clearUser(){
    try{
      const item=await native<Saved>('clearUser',{profileId:profile.id})
      save(profiles.map(p=>p.id===item.id?item:p));start(item)
    }catch(e){fail((e as Error).message)}
  }
  function proceed(){if(notice)connected(notice.profile,false)}
  return <main className="login" lang={language}>
    <header className="between"><div className="actions"><Logo/><strong>PVE Remote</strong></div>
      {form&&profiles.length>0?<Button icon={ChevronLeft} variant="plain" disabled={busy} onClick={()=>window.appBack()}>{t('服务器','Servers')}</Button>:
        <Button variant="plain" aria-label="登录页语言 / Login language" onClick={()=>setLanguage(language==='zh'?'en':'zh')}>{t('English','中文')}</Button>}</header>
    <div className="welcome"><h1>{chooser?t('选择服务器','Servers'):challenge?t('二次验证','Verify'):saved?t('登录服务器','Sign in'):t('连接服务器','Connect')}</h1><Rack/></div>
    {chooser?<div className="stack">
      <Group>{profiles.map(p=><Row key={p.id} icon={Server} title={p.name} sub={(p.user.startsWith('@')?'':p.user+' · ')+p.url.replace('https://','')} onClick={()=>start(p)}/>)}</Group>
      <Button icon={Plus} variant="primary" onClick={()=>start(fresh())}>{t('添加服务器','Add server')}</Button>
      {error&&<p role="alert" className="danger-text">{error}</p>}
    </div>:<form onSubmit={submit} className="stack">
      {!challenge?<><Tabs items={[{value:'account',label:t('账号密码','Account')},{value:'token',label:t('API 令牌','API token')}]} value={profile.token?'token':'account'}
        onChange={v=>{if(busy)return;change({token:v==='token',user:v==='token'?'':'root@'+defaultRealm(server?.realms??[])});password('')}}/>
      <Field label={t('服务器地址','Server address')}><input required disabled={busy} placeholder="192.168.1.10:8006" inputMode="url" enterKeyHint={server?'next':'go'} autoCapitalize="none" spellCheck={false} value={profile.url}
        onChange={e=>{change({url:e.target.value,fingerprint:undefined,name:''});discovered(undefined);agree(false);password('')}}/></Field>
      {server&&<>
        {!profile.token&&<Field label={t('认证域','Realm')}><select disabled={busy} value={realm} onChange={e=>{change({user:inRealm(profile.user,e.target.value)});password('')}}>
          {!selected&&<option value={realm}>{realm||t('选择认证域','Choose realm')}</option>}
          {server.realms.map(r=><option key={r.realm} value={r.realm}>{r.realm}{r.comment?' · '+r.comment:''}</option>)}
        </select></Field>}
        {openId?<small>{t('在系统浏览器中授权。身份提供商需允许回调地址','Authorize in your browser. Register this redirect URI')}<br/>http://127.0.0.1:47419/callback</small>:<>
          <Field label={profile.token?t('令牌 ID','Token ID'):t('用户名','Username')}>
            <input required disabled={busy} value={profile.token?profile.user:profile.user.slice(0,profile.user.lastIndexOf('@'))}
              autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder={profile.token?'user@pve!mobile':'root'}
              onChange={e=>updateUser(e.target.value)}/>
          </Field>
          <Field label={profile.token?t('令牌密钥','Token secret'):t('密码','Password')}><div className="secret">
            <input disabled={busy} required={!reuse} type={visible?'text':'password'} value={secret} placeholder={reuse?t('已保存，留空继续使用','Saved on this device'):''}
              autoComplete="current-password" enterKeyHint="go" onChange={e=>{password(e.target.value);resetChallenge()}}/>
            <Button variant="plain" icon={visible?EyeOff:Eye} aria-label={visible?t('隐藏密码','Hide password'):t('显示密码','Show password')} onClick={()=>reveal(!visible)}/></div></Field>
          <label className="remember"><input disabled={busy} type="checkbox" checked={profile.remember} onChange={e=>change({remember:e.target.checked})}/><KeyRound size={16}/>
            {profile.token?t('在此设备保存密钥','Save token on this device'):t('在此设备保存密码和登录会话','Save password and session on this device')}</label>
        </>}
        {server.consent&&<div className="panel pad stack">
          <pre className="infra-log">{server.consent}</pre>
          <label className="actions"><input type="checkbox" required disabled={busy} checked={consent} onChange={e=>agree(e.target.checked)}/>
            {t('我同意服务器登录声明','I accept the server login notice')}</label>
        </div>}
      </>}
      <details><summary>{t('连接选项','Options')}</summary><div className="stack">
        <Field label={t('服务器别名','Server name')}><input disabled={busy} placeholder={t('默认使用主机名','Host name by default')} value={profile.name} onChange={e=>change({name:e.target.value})}/></Field>
        {profile.fingerprint&&<small>SHA-256<br/>{profile.fingerprint}</small>}
        {saved&&!saved.user.startsWith('@')&&<Button disabled={busy} onClick={()=>void clearUser()}>{t('清除已存账号和凭据','Forget sign-in details')}</Button>}
        {saved&&<Button disabled={busy} icon={Trash2} onClick={()=>askRemove(true)}>{t('移除服务器','Remove server')}</Button>}
      </div></details></>:<>
        <small>{profile.user} · {profile.name||profile.url}</small>
        {!!factors.length&&<Field label={t('验证方式','Verification method')}>
          <select disabled={busy} value={factor} onChange={e=>{choose(e.target.value as Factor);setOtp('');fail('')}}>
            {factors.map(f=><option key={f} value={f}>{names[f]}</option>)}
          </select>
        </Field>}
        {options.recovery&&options.recovery.length<=3&&<small className="danger-text">{t('剩余恢复码','Recovery codes left')} · {options.recovery.length}</small>}
        {factor==='recovery'&&<small>{t('可用编号','Available IDs')} · {options.recovery?.join(', ')}</small>}
        {factor==='webauthn'?<small>{t('域名需关联此应用，且服务器须接受 Android 凭据。','This domain must be linked to the app and accept Android credentials.')}</small>:
          factor!=='u2f'&&!!factors.length&&<Field label={names[factor]}><input disabled={busy} required autoFocus autoComplete="one-time-code"
            inputMode={factor==='totp'?'numeric':'text'} autoCapitalize="none" spellCheck={false} value={otp} onChange={e=>setOtp(e.target.value)}/></Field>}
        {factor==='u2f'&&<small>{t('请准备已登记的安全密钥。需 Google Play 服务及服务器认可的应用来源。','Requires a registered security key, Google Play services and a trusted app origin.')}</small>}
        {!factors.length&&<p className="danger-text">{t('当前没有可用的验证方式。','No supported factor available.')}</p>}
        <Button variant="plain" disabled={busy} onClick={resetChallenge}>{t('返回登录','Back to sign in')}</Button>
      </>}
      {error&&<p role="alert" className="danger-text">{error}</p>}
      {saved?.resumable&&reuse&&server&&!challenge&&!secret&&profile.remember&&<Button disabled={busy||!ready} onClick={()=>void login(true)}>{t('恢复上次会话','Resume previous session')}</Button>}
      <Button className="connect" type="submit" variant="primary" disabled={busy||!ready||!!challenge&&!factors.length}>
        {busy?t('连接中…','Connecting…'):challenge?t('验证并登录','Verify'):!server?t('下一步','Continue'):openId?t('使用 OpenID 登录','Sign in with OpenID'):t('登录','Sign in')}<ArrowRight size={19}/></Button>
      {oidc&&<Button onClick={()=>void native('cancelOpenId')}>{t('取消授权','Cancel authorization')}</Button>}
    </form>}
    <Button variant="plain" className="demo-link" disabled={busy} onClick={()=>connected(demoProfile,true)}>{t('体验演示集群','Try demo cluster')}</Button>
    {fingerprint&&<Sheet title={t('核对服务器证书','Check certificate')} onClose={()=>verify('')} footer={<><Button onClick={()=>verify('')}>{t('取消','Cancel')}</Button>
      <Button variant="primary" onClick={()=>{const p={...profile,fingerprint};verify('');set(p);void discover(p)}}>{t('指纹一致，信任','Trust matching fingerprint')}</Button></>}>
      <div className="stack"><p><ShieldAlert size={20}/> {profile.url} · {t('请与 PVE 节点的 SHA-256 指纹核对。','Verify with your PVE node’s SHA-256 fingerprint.')}</p><code>{fingerprint}</code></div></Sheet>}
    {notice&&<Sheet title={t('订阅状态','Subscription')} onClose={proceed} footer={<Button variant="primary" onClick={proceed}>{t('继续','Continue')}</Button>}>{notice.text}</Sheet>}
    {remove&&<Sheet title={t('移除此服务器？','Remove server?')} onClose={()=>askRemove(false)} footer={<Button variant="danger" onClick={forget}>{t('移除','Remove')}</Button>}>{profile.name} · {t('本地连接、凭据和收藏的命令将被删除。','Saved credentials, connection and command favorites will be deleted.')}</Sheet>}
  </main>
}
export function closeSheet() {
  const top=Array.from(document.querySelectorAll('dialog[open]')).at(-1)
  if(!top)return false
  top.dispatchEvent(new Event('cancel',{cancelable:true}))
  return true
}
