import {useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Fingerprint, Plus, Unlock} from 'lucide-react'
import {api,enc,native,timestamp,useApp,useCapabilities,useQuery,type Params} from '../core'
import {Button,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {flag,join,Selector,type Item} from './shared'

const choices:Record<string,string>={totp:'验证器',webauthn:'通行密钥',yubico:'Yubico OTP',recovery:'恢复码'}
const keyName=(e:Item)=>e.description||choices[e.type]||e.type.toUpperCase()
function generateKey(){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>alphabet[n&31]).join('')
}
export function TwoFactor({initial=''}:{initial?:string}={}){
  const {profile,run}=useApp()
  const {any}=useCapabilities()
  const [user,select]=useState(initial),[search,find]=useState('')
  const [entry,edit]=useState<Item>()
  const q=useQuery<Item[]>('/access/tfa')
  const users=useQuery<Item[]>('/access/users')
  const me=profile.user.split('!')[0]
  const permitted=any('/access/groups','User.Modify')
  const ids=[...new Set([me,...(q.data??[]).map(u=>u.userid),...(users.data??[]).map(u=>u.userid)])].filter(Boolean)
  const filtered=ids.filter(id=>id.toLowerCase().includes(search.toLowerCase()))
  const info=(id:string)=>q.data?.find(u=>u.userid===id)||{}
  const locked=(u:Item)=>flag(u['totp-locked'])||u['tfa-locked-until']>Date.now()/1000
  const entries=useQuery<Item[]>(user?'/access/tfa/'+enc(user):'')
  const reload=()=>{q.reload();entries.reload()}
  const selected=info(user)
  return <>
    <Section title="双因素认证">
      <div className="stack">
        <input type="search" aria-label="搜索账号" placeholder="搜索账号" value={search} onChange={e=>find(e.target.value)}/>
        <State {...q} retry={q.reload} empty={!filtered.length}/>
        <Group>{filtered.map(id=><Row key={id} title={id} icon={Fingerprint} onClick={()=>select(id)}
          sub={(info(id).entries??[]).map((e:Item)=>keyName(e)).join(' · ')||'未配置'} end={locked(info(id))?'已锁定':undefined}/>)}</Group>
      </div>
    </Section>
    {user&&<Sheet title={user} onClose={()=>select('')}>
      <div className="stack">
        {locked(selected)&&<>
          <span className="danger-text">{flag(selected['totp-locked'])?'TOTP 已锁定':'锁定至 '+timestamp(selected['tfa-locked-until'])}</span>
          {permitted&&<Button icon={Unlock} onClick={()=>void run({path:'/access/users/'+enc(user)+'/unlock-tfa',method:'PUT',
            title:'解锁双因素认证',detail:user,danger:true,after:reload})}>解锁</Button>}
        </>}
        <State {...entries} empty={!entries.data?.length} retry={entries.reload}/>
        <Group>{entries.data?.map(e=><Row key={e.id} title={keyName(e)} sub={join(e.type,timestamp(e.created))}
          end={<Status value={flag(e.enable??1)?'enabled':'disabled'}/>} onClick={()=>edit(e)}/>)}</Group>
        <Button icon={Plus} onClick={()=>edit({})}>添加验证方式</Button>
      </div>
      {entry&&<Factor user={user} existing={entry} close={()=>edit(undefined)} after={reload}/>}
    </Sheet>}
  </>
}

function Factor({user,existing:e,close,after}:{user:string,existing:Item,close:()=>void,after:()=>void}){
  const {profile,demo,run,toast}=useApp()
  const [type,set]=useState(e.type||'totp')
  const [issuer,label]=useState('PVE'),[digits,length]=useState('6'),[period,step]=useState('30')
  const [secret,refresh]=useState(generateKey)
  const [password,confirm]=useState(''),[error,warn]=useState(''),[busy,work]=useState(false)
  const [codes,save]=useState<string[]>()
  const path='/access/tfa/'+enc(user)+(e.id?'/'+enc(e.id):'')
  const uri='otpauth://totp/'+enc(issuer)+':'+enc(user)+'?secret='+secret+'&period='+period+'&digits='+digits+'&algorithm=SHA1&issuer='+enc(issuer)
  const done=()=>{after();close()}
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy||demo)return
    const fields=new FormData(event.currentTarget)
    const params:Params={password:password||undefined,description:String(fields.get('description')||'')||undefined}
    if(e.id){
      void run({path,title:'更新验证方式',detail:user,method:'PUT',params:{...params,enable:fields.has('enable')},after:done})
      return
    }
    work(true);warn('')
    try{
      const result=await api(path,'POST',{...params,type,totp:type==='totp'?uri:undefined,value:String(fields.get('value')||'')||undefined})
      if(type==='webauthn'){
        if(!result?.challenge)throw new Error('服务器未返回注册挑战。')
        const {publicKey}=JSON.parse(result.challenge)
        const {id,rawId,type:credentialType,response}=await native('registerPasskey',{publicKey})
        const {attestationObject,clientDataJSON}=response
        const value=JSON.stringify({id,rawId,type:credentialType,response:{attestationObject,clientDataJSON}})
        await api(path,'POST',{type,password:password||undefined,challenge:publicKey.challenge,value})
      }
      if(result?.recovery){save(result.recovery);after();confirm('')}
      else done()
    }catch(err){warn((err as Error).message)}finally{work(false)}
  }
  if(codes){
    const output=codes.map((v,i)=>i+': '+v).join('\n')
    return <Sheet title="恢复码" onClose={()=>warn('请先保存恢复码，再点击已保存。')}>
      <div className="stack">
        <small>恢复码只会显示一次。每个恢复码只能使用一次。</small>
        <textarea readOnly rows={Math.min(12,codes.length)} value={output} onFocus={e=>e.target.select()} aria-label="恢复码"/>
        <State error={error}/>
        <div className="actions">
          <Button onClick={async()=>{try{await navigator.clipboard.writeText(output);toast('恢复码已复制')}catch{warn('请长按文本复制。')}}}>复制</Button>
          <Button onClick={()=>native('printRecovery',{text:output}).catch(e=>warn(e.message))}>打印</Button>
          <Button variant="primary" onClick={close}>已保存</Button>
        </div>
      </div>
    </Sheet>
  }
  return <Sheet title={e.id?keyName(e):'添加验证方式'} onClose={()=>{if(!busy)close()}}>
    <form className="stack" onSubmit={submit}>
      {!e.id&&<Selector value={type} labels={choices} onChange={set}/>}
      <small>{user}</small>
      {type!=='recovery'&&<Field label="说明"><input required name="description" defaultValue={e.description} placeholder="设备名称"/></Field>}
      {e.id?<label className="actions"><input type="checkbox" defaultChecked={flag(e.enable??1)} name="enable"/>启用</label>:<>
        {type==='totp'&&<>
          <div style={{textAlign:'center'}}><QRCodeSVG size={204} value={uri} marginSize={4} title="TOTP 注册二维码"/></div>
          <Field label="手动输入密钥"><input value={secret} readOnly onFocus={e=>e.target.select()}/></Field>
          <details><summary>验证器设置</summary><div className="stack">
            <Field label="签发者"><input value={issuer} required onChange={e=>label(e.target.value)}/></Field>
            <Field label="位数"><input type="number" min={6} max={8} required value={digits} onChange={e=>length(e.target.value)}/></Field>
            <Field label="步长（秒）"><input type="number" min={10} required value={period} onChange={e=>step(e.target.value)}/></Field>
            <Button onClick={()=>refresh(generateKey())}>更换密钥</Button>
          </div></details>
        </>}
        {type==='webauthn'&&<small>需要服务器域名关联此 Android 应用，并允许来自该应用的注册请求。</small>}
        {(type==='totp'||type==='yubico')&&<Field label={type==='totp'?'验证器当前验证码':'Yubico OTP'}><input key={type} required autoComplete="one-time-code" name="value"/></Field>}
      </>}
      {profile.user!=='root@pam'&&<Field label="当前操作员密码"><input type="password" autoComplete="current-password" value={password} onChange={e=>confirm(e.target.value)}/></Field>}
      <State error={error}/>
      <div className="actions">
        {e.id&&<Button variant="danger" onClick={()=>void run({path,method:'DELETE',title:'删除验证方式',detail:join(user,keyName(e)),danger:true,params:{password:password||undefined},after:done})}>删除</Button>}
        <Button type="submit" variant="primary" disabled={demo||busy}>{e.id?'保存':type==='recovery'?'生成恢复码':'验证并添加'}</Button>
      </div>
    </form>
  </Sheet>
}
