import {test} from 'node:test'
import assert from 'node:assert/strict'
import {availableFactors,defaultRealm,inRealm,normalizeServer,readChallenge,realmFor} from '../src/loginFlow.ts'

test('realm choice keeps a previous value and otherwise honors the server default',()=>{
  const realms=[{type:'pam',realm:'pam'},{type:'pve',realm:'pve',default:1}]
  assert.equal(defaultRealm(realms,'pam'),'pam')
  assert.equal(defaultRealm(realms,'removed'),'pve')
  assert.equal(defaultRealm(realms),'pve')
  assert.equal(inRealm('ops@site.example@pam','pve'),'ops@site.example@pve')
  assert.equal(realmFor('ops@site.example@pve'),'pve')
})

test('login address keeps explicit standard ports and rejects non-HTTPS or credentials',()=>{
  const profile={id:'test',url:'pve.local',name:'',token:false,user:'root@pam',remember:false}
  assert.equal(normalizeServer(profile).url,'https://pve.local:8006')
  assert.equal(normalizeServer({...profile,url:'https://pve.local'}).url,'https://pve.local')
  assert.equal(normalizeServer({...profile,url:'[::1]'}).url,'https://[::1]:8006')
  for(const url of ['http://pve.local','https://user:secret@host/','https://host/path','host?k=v'])assert.throws(()=>normalizeServer({...profile,url}))
})

test('challenge parsing retains recovery IDs and excludes unavailable factors',()=>{
  const input={totp:true,recovery:[2,6],yubico:true,webauthn:{publicKey:{rpId:'pve.local'}}}
  const ticket='PVE:!tfa!'+encodeURIComponent(JSON.stringify(input))+':abc::signature'
  assert.deepEqual(readChallenge(ticket),input)
  assert.deepEqual(availableFactors(readChallenge(ticket)),['totp','webauthn','yubico','recovery'])
  assert.deepEqual(availableFactors({totp:false,recovery:[],u2f:{}}),[])
})

test('legacy U2F is selectable only for a challenge with registered keys',()=>{
  const challenge={appId:'https://pve.example:8006',challenge:'YWJj'}
  assert.deepEqual(availableFactors({u2f:{challenge,keys:[{keyHandle:'YWJj'}]}}),['u2f'])
  assert.deepEqual(availableFactors({u2f:{challenge,keys:[]}}),[])
})
