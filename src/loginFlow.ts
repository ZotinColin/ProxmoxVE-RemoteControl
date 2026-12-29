import type {Profile} from './model.ts'

export type Realm={realm:string,type:string,comment?:string,default?:boolean|number}
export type Discovery={realms:Realm[],consent:string}
export type Saved=Profile&{resumable?:boolean}
export type Factor='totp'|'yubico'|'recovery'|'webauthn'|'u2f'
export type Challenge={totp?:boolean,yubico?:boolean,recovery?:number[],webauthn?:{publicKey:object},u2f?:{challenge?:{challenge?:string,appId?:string},keys?:{keyHandle?:string}[]}}

export function normalizeServer(p:Profile):Profile{
  const raw=p.url.trim()
  const url=new URL(raw.includes('://')?raw:'https://'+raw)
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.hash||url.search)throw Error('请输入 HTTPS 主机地址和端口')
  if(!raw.includes('://')&&!/:\d+\/?$/.test(raw))url.port='8006'
  return {...p,url:url.origin,user:p.user.trim(),name:p.name.trim()||url.hostname}
}

export function realmFor(user:string){return user.includes('@')?user.slice(user.lastIndexOf('@')+1):''}
export function inRealm(user:string,realm:string){
  const local=user.includes('@')?user.slice(0,user.lastIndexOf('@')):user
  return local+'@'+realm
}
export function defaultRealm(realms:Realm[],previous?:string){
  return realms.find(r=>r.realm===previous)?.realm||realms.find(r=>r.default===1||r.default===true)?.realm||
    realms.find(r=>r.realm==='pam')?.realm||realms[0]?.realm||'pam'
}

export function readChallenge(ticket:string):Challenge{
  if(!ticket)return {}
  try {
    const encoded=ticket.split(':')[1]
    if(encoded?.startsWith('!tfa!'))return JSON.parse(decodeURIComponent(encoded.slice(5))) as Challenge
  }catch{/* Legacy OTP challenges do not contain JSON. */}
  return {totp:true}
}
export function availableFactors(challenge:Challenge):Factor[]{
  const supported:Factor[]=['totp','webauthn','yubico','recovery','u2f']
  const key=challenge.u2f
  const legacy=!!(key?.challenge?.challenge&&key.challenge.appId&&key.keys?.length&&key.keys.every(k=>k.keyHandle))
  return supported.filter(k=>k==='u2f'?legacy:k==='recovery'?!!challenge.recovery?.length:!!challenge[k])
}
