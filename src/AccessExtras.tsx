import {TwoFactor} from './infra/TwoFactor'
import {SyncJobs,realmAdvanced,realmParams,realmSource,removeOptions,syncParams} from './infra/RealmSync'
import {useState} from 'react'
import {BadgeCheck, Fingerprint, Globe, KeyRound, RefreshCw, ShieldCheck, Upload} from 'lucide-react'
import {enc,timestamp,useApp,useCapabilities,useQuery} from './core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from './ui'
import {choice,Editor,flag,join,Records,Selector,text,yesNo,type Input,type Item} from './infra/shared'

const realms='/access/domains', acme='/cluster/acme'
const realmTypes:Record<string,string>={ad:'Active Directory',ldap:'LDAP',openid:'OpenID Connect'}
const realmName=(type:string)=>realmTypes[type]??type.toUpperCase()
const password=(key:string,label:string,required=false):Input=>({key,label,kind:'password',required})
const optional=(key:string,label:string,placeholder?:string):Input=>({...text(key,label,placeholder),clear:'delete'})
type Detail={item:Item,close:()=>void,reload:()=>void}

export function AccessExtras({node}:{node:string}){
  const audit=useCapabilities().can('/','Sys.Audit')
  const [view,show]=useState('realms'),visible=audit?view:'tfa'
  const base='/nodes/'+enc(node)
  return <div className="stack">
    {audit&&<Selector labels={{realms:'认证域',sync:'同步计划',tfa:'双因素',cert:'节点证书',acme:'ACME',subscription:'订阅'}} value={view} onChange={show}/>}
    {visible==='realms'&&<Records title="认证域" path={realms} create="添加"
      row={(r,select)=><Row icon={Globe} title={r.realm} sub={join(realmName(r.type),r.comment)} end={flag(r.default)?'默认':r.tfa?'双因素':undefined} onClick={select}/>}
      details={(item,close,reload)=><Realm {...{item,close,reload}}/>}/>}
    {visible==='sync'&&<SyncJobs/>}
    {visible==='tfa'&&<TwoFactor/>}
    {visible==='cert'&&node&&<Certificates key={node} node={node} base={base}/>}
    {visible==='acme'&&<Accounts/>}
    {visible==='subscription'&&node&&<Subscription key={node} node={node} path={base+'/subscription'}/>}
    {!node&&(view==='cert'||view==='subscription')&&<State error="请先选择节点"/>}
  </div>
}

function Realm({item,close,reload}:Detail){
  const path=item.realm?realms+'/'+enc(item.realm):realms
  const q=useQuery<Item>(item.realm?path:'')
  const [sync,startSync]=useState(false)
  const editing=!!item.realm
  const directory=(type:string)=>type==='ldap'||type==='ad'
  if(editing&&!q.data)return <Sheet title={item.realm} onClose={close}>
    <Facts data={{类型:realmName(item.type),备注:item.comment,双因素:item.tfa?'已配置':'未配置'}}/>
    <State {...q} retry={q.reload}/>
  </Sheet>
  if(sync)return <Editor key="sync" title={'同步 '+item.realm} onClose={()=>startSync(false)} after={close}
    request={{path:path+'/sync',title:'同步目录',danger:true,detail:item.realm+' · 实际同步可能覆盖用户、组、属性及授权。'}}
    fields={[
      {...choice('scope','范围',{both:'用户和组',users:'仅用户',groups:'仅组'},'both'),required:true},
      {...choice('dry-run','同步模式',{1:'仅预览',0:'执行同步'},'1'),required:true},
      choice('enable-new','启用新增用户',yesNo),removeOptions
    ]} transform={syncParams} submit="继续"/>
  const type=(v:Item)=>item.type||v.type
  const ldap:Input[]=[
    text('server1','主服务器','ldap.example.org',true),optional('server2','备用服务器'),
    {...optional('port','端口'),kind:'number',min:1},
    choice('mode','连接方式',{ldaps:'LDAPS','ldap+starttls':'LDAP + STARTTLS',ldap:'LDAP'},editing?undefined:'ldaps'),
    choice('verify','验证 TLS 证书',yesNo,editing?undefined:'1'),
    choice('case-sensitive','区分大小写',yesNo),
    optional('bind_dn','绑定 DN'), password('password',editing?'绑定密码（留空不变）':'绑定密码'),
    {...optional('filter','用户过滤器'),section:'同步属性与筛选'},optional('group_dn','组 DN'),optional('group_filter','组过滤器'),
    optional('sync_attributes','属性映射','email=mail,firstname=givenName'),optional('group_name_attr','组名称属性'),
    optional('user_classes','用户对象类'),optional('group_classes','组对象类'),
    choice('check-connection','检查连接',yesNo),
  ]
  const oidc:Input[]=[
    {section:'OpenID Connect',...text('issuer-url','签发方 URL','https://',true),kind:'url'},
    text('client-id','客户端 ID',undefined,true),password('client-key',editing?'客户端密钥（留空不变）':'客户端密钥'),
    ...(!editing?[text('username-claim','用户名声明','preferred_username')]:[]),
    choice('autocreate','自动创建用户',yesNo),optional('scopes','授权范围'),
    optional('groups-claim','组声明'),choice('groups-autocreate','自动创建组',yesNo),choice('groups-overwrite','覆盖已有组',yesNo),
    {...choice('prompt','提示方式',{none:'无',login:'登录',consent:'同意',select_account:'选择账户'}),clear:'delete',section:'高级认证'},
    optional('acr-values','ACR 值'),choice('query-userinfo','查询用户信息',yesNo),optional('audiences','附加受众')
  ]
  return <Editor title={editing?item.realm+' · '+realmName(item.type):'添加认证域'}
    source={realmSource(q.data||{})} transform={(p,v)=>realmParams(p,v,q.data||{})}
    validate={v=>type(v)!=='openid'&&v.auth==='yubico'&&(!v.yubiId||(!v.yubiKey&&!q.data?.tfa))?'请填写 Yubico ID 与密钥':undefined}
    onClose={close} after={reload}
    request={{path,title:editing?'更新认证域':'添加认证域',detail:item.realm,method:editing?'PUT':'POST',params:{digest:q.data?.digest}}}
    remove={editing&&item.type in realmTypes?{title:'删除认证域',detail:item.realm+' 的用户将无法通过该域登录。',path,method:'DELETE'}:undefined}
    fields={[
      ...(!editing?[text('realm','域 ID','company',true),{...choice('type','类型',realmTypes,'ldap'),required:true}]:[]),
      optional('comment','备注'),choice('default','默认认证域',yesNo),
      {...text('domain','AD 域名','example.org',true),when:v=>type(v)==='ad'},
      {...text('base_dn','基础 DN','dc=example,dc=org',true),when:v=>type(v)==='ldap'},
      {...text('user_attr','用户属性','uid',true),when:v=>type(v)==='ldap'},
      ...ldap.map(f=>({...f,when:(v:Item)=>directory(type(v))})),
      ...oidc.map(f=>({...f,when:(v:Item)=>type(v)==='openid'})),...realmAdvanced(type)
    ]}>
    {directory(item.type)&&<Button onClick={()=>startSync(true)}>同步用户与组</Button>}
  </Editor>
}

function Certificates({base,node}:{base:string,node:string}){
  const [custom,edit]=useState(false)
  const {run}=useApp()
  const path=base+'/certificates'
  const info=useQuery<Item[]>(path+'/info')
  const [show,inspect]=useState<Item>()
  const customCert=info.data?.find(c=>c.filename==='pveproxy-ssl.pem')
  const impact=node+' · 启用新证书后，固定过指纹的连接需重新核对。'
  return <>
    <Section title="TLS 证书" action={<div className="actions">
      <Button icon={Upload} variant="plain" onClick={()=>edit(true)}>替换</Button>
      <Button icon={RefreshCw} variant="plain" aria-label="刷新证书" onClick={info.reload}/>
    </div>}>
      <State {...info} retry={info.reload} empty={!info.data?.length}/>
      {!!info.data?.length&&<Group>{info.data.map(c=><Row key={c.filename} icon={ShieldCheck} title={c.filename}
        sub={c.notafter?'到期时间 '+timestamp(c.notafter):c.subject} onClick={()=>inspect(c)}
        end={c.notafter<Date.now()/1000?<span className="danger-text">已过期</span>:undefined}/>)}</Group>}
    </Section>
    {show&&<Sheet title={show.filename} onClose={()=>inspect(undefined)}><div className="stack">
      <Facts data={{主题:show.subject,签发者:show.issuer,别名:show.san?.join('、'),公钥:join(show['public-key-type'],show['public-key-bits']),
        生效时间:timestamp(show.notbefore),到期时间:timestamp(show.notafter),'SHA-256':show.fingerprint}}/>
      {show.pem&&<details><summary>PEM</summary><pre className="infra-log">{show.pem}</pre></details>}
      {show===customCert&&<Button variant="danger" onClick={()=>void run({path:path+'/custom',method:'DELETE',
        title:'删除自定义证书与私钥',detail:node+' 将重启 pveproxy 并切回默认节点证书。当前连接可能中断。',danger:true,
        params:{restart:1},after:()=>{inspect(undefined);info.reload()}})}>删除自定义证书</Button>}
    </div></Sheet>}
    {custom&&<Editor title="上传自定义证书" onClose={()=>edit(false)} after={info.reload}
      request={{path:path+'/custom',title:'替换节点证书',detail:impact,danger:true,params:{force:customCert?1:0}}}
      fields={[
        {key:'certificates',label:'证书链（PEM）',kind:'textarea',required:true,placeholder:'-----BEGIN CERTIFICATE-----'},
        {key:'key',label:customCert?'私钥（留空沿用现有私钥）':'私钥（PEM）',kind:'textarea',required:!customCert},
        {...choice('restart','激活方式',{0:'稍后重启',1:'立即重启 pveproxy，会中断连接'},'0'),required:true}
      ]} submit="上传"/>}
    <NodeAcme node={node} base={base} reload={info.reload}/>
  </>
}

function NodeAcme({node,base,reload}:{node:string,base:string,reload:()=>void}){
  const config=useQuery<Item>(base+'/config')
  const [editing,edit]=useState(false)
  const {run}=useApp()
  const domains=Array.from({length:5},(_,i)=>'acmedomain'+i)
  const path=base+'/certificates/acme/certificate'
  return <Section title="自动签发" action={<Button variant="plain" disabled={!config.data} onClick={()=>edit(true)}>编辑配置</Button>}>
    <div className="stack">
      <State {...config} retry={config.reload}/>
      {config.data&&<Facts data={{ACME:config.data.acme,...Object.fromEntries(domains.flatMap((k,i)=>config.data?.[k]?[[`域名 ${i+1}`,config.data[k]]]:[]))}}/>}
      <div className="actions infra-actions">
        {Object.entries({POST:'申请',PUT:'续期',DELETE:'吊销'}).map(([method,label])=>
          <Button key={method} variant={method==='DELETE'?'danger':'soft'} onClick={()=>void run({
            title:label+' ACME 证书',detail:node+(method==='DELETE'?' 的现有证书将被吊销。':' · pveproxy 可能重启，固定指纹需重新核对。'),
            path,method,danger:true,after:reload
          })}>{label}</Button>)}
      </div>
    </div>
    {editing&&config.data&&<Editor title={'自动签发 · '+node} onClose={()=>edit(false)} after={config.reload} source={config.data}
      request={{path:base+'/config',method:'PUT',title:'更新 ACME 配置',detail:node,params:{digest:config.data.digest}}}
      fields={[optional('acme','账户参数','account=default'),...domains.map((k,i)=>optional(k,'域名 '+(i+1),'pve.example.org,plugin=dns01'))]}/>}
  </Section>
}

function Accounts(){
  return <>
    <Records title="ACME 账户" path={acme+'/account'} create="注册"
      row={(a,select)=><Row icon={KeyRound} title={a.name} onClick={select}/>}
      details={(item,close,reload)=>item.name?<Account {...{item,close,reload}}/>:<Registration {...{close,reload}}/>}/>
    <Records title="验证插件" path={acme+'/plugins'} create="添加 DNS"
      row={(p,select)=><Row title={p.plugin} icon={Globe} sub={join(p.type,p.api,p.nodes)}
        end={flag(p.disable)?'已禁用':undefined} onClick={p.type==='dns'?select:undefined}/>}
      details={(item,close,reload)=><DnsPlugin {...{item,close,reload}}/>}/>
  </>
}

function Account({item,close,reload}:Detail){
  const path=acme+'/account/'+enc(item.name)
  const q=useQuery<Item>(path)
  if(!q.data)return <Sheet title={item.name} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  const {account,directory,location}=q.data
  const contacts=account?.contact?.map((c:string)=>c.replace(/^mailto:/,'')).join(', ')
  return <Editor title={item.name} onClose={close} after={reload} source={{contact:contacts}}
    request={{title:'更新 ACME 账户',path,method:'PUT',detail:item.name}}
    remove={{title:'停用 ACME 账户',path,method:'DELETE',detail:item.name+' 将在签发机构停用，使用该账户的自动续期会受影响。'}}
    fields={[text('contact','联系邮箱','ops@example.org')]}>
    <Facts data={{状态:account?.status,签发机构:directory,账户地址:location}}/>
  </Editor>
}

function Registration({close,reload}:Omit<Detail,'item'>){
  const directories=useQuery<Item[]>(acme+'/directories')
  const [selected,choose]=useState('')
  const directory=selected||directories.data?.[0]?.url
  const meta=useQuery<Item>(directory?acme+'/meta':'',{directory})
  const terms=meta.data?.termsOfService
  const external=flag(meta.data?.externalAccountRequired)
  const selector=<Field label="签发机构">
    <select value={directory??''} onChange={e=>choose(e.target.value)}>
      {directories.data?.map(d=><option key={d.url} value={d.url}>{d.name}</option>)}
    </select>
  </Field>
  if(!meta.data)return <Sheet title="注册 ACME 账户" onClose={close}><div className="stack">
    <State {...directories} retry={directories.reload} empty={!directories.data?.length}/>
    {directory&&selector}
    <State {...meta} retry={meta.reload}/>
  </div></Sheet>
  return <Editor title="注册 ACME 账户" onClose={close} after={reload} submit="注册"
    request={{path:acme+'/account',title:'注册 ACME 账户',detail:directory,params:{directory,tos_url:terms||undefined}}}
    fields={[{...text('name','账户名',undefined,true),initial:'default'},
      {...text('contact','联系邮箱','ops@example.org',true),kind:'email'},
      ...(external?[text('eab-kid','外部账户 ID',undefined,true),password('eab-hmac-key','外部账户密钥',true)]:[])
    ]}>
    {selector}
    {terms&&<label className="remember"><input type="checkbox" required/>同意签发机构的服务条款</label>}
    {terms&&<small style={{userSelect:'text'}}>{terms}</small>}
  </Editor>
}

function DnsPlugin({item,close,reload}:Detail){
  const editing=!!item.plugin
  const schema=useQuery<Item[]>(editing?'':acme+'/challenge-schema')
  const providers=Object.fromEntries((schema.data??[]).filter(v=>v.type==='dns').map(v=>[v.id,join(v.name,v.id)]))
  if(!editing&&schema.loading)return <Sheet title="添加 DNS 插件" onClose={close}><State loading/></Sheet>
  const path=acme+'/plugins'+(editing?'/'+enc(item.plugin):'')
  const provider=text('api','DNS 服务商 ID','cf',true)
  return <Editor title={editing?join(item.plugin,item.api):'添加 DNS 插件'} onClose={close} after={reload}
    source={{...item,data:''}} request={{path,method:editing?'PUT':'POST',title:'保存 DNS 插件',detail:item.plugin,
      params:editing?{digest:item.digest}:{type:'dns'}}}
    remove={editing?{path,method:'DELETE',title:'删除 DNS 插件',detail:item.plugin+' · 使用该插件的域名将无法自动验证。'}:undefined}
    fields={[
      ...(!editing?[text('id','插件 ID','dns01',true),Object.keys(providers).length?{...provider,choices:providers}:provider]:[]),
      {key:'data',kind:'textarea',label:editing?'更新凭据（留空不变）':'DNS API 凭据',required:!editing,
        placeholder:'KEY=value',hint:'每行一个环境变量'},
      {...optional('validation-delay','验证延迟（秒）','30'),kind:'number',min:0},
      optional('nodes','限制节点','pve01,pve02'),choice('disable','禁用插件',yesNo,'0')
    ]}
    transform={params=>{
      if(params.data){
        const bytes=new TextEncoder().encode(String(params.data))
        params.data=btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))
      }
      return params
    }}/>
}

function Subscription({node,path}:{node:string,path:string}){
  const [editing,edit]=useState(false)
  const {run}=useApp()
  const q=useQuery<Item>(path)
  const s=q.data
  const labels:Record<string,string>={active:'有效',invalid:'无效',new:'待验证',notfound:'未订阅',expired:'已过期',suspended:'已暂停'}
  return <Section title="节点订阅" action={<Button icon={RefreshCw} variant="plain" aria-label="刷新订阅" onClick={q.reload}/>}>
    <div className="stack">
      <State {...q} retry={q.reload} empty={!!s&&!s.status}/>
      {s?.status&&<>
        <Group><Row icon={BadgeCheck} title={labels[s.status]??s.status} sub={s.message||s.productname}/></Group>
        <Facts data={{服务器ID:s.serverid,订阅密钥:s.key?'••••'+s.key.slice(-4):undefined,级别:s.level,处理器插槽:s.sockets,
          注册时间:s.regdate,下次到期:s.nextduedate,上次检查:timestamp(s.checktime)}}/>
      </>}
      <div className="actions infra-actions">
        <Button variant="primary" onClick={()=>edit(true)}>{s?.key?'更换密钥':'设置密钥'}</Button>
        <Button onClick={()=>void run({path,title:'检查订阅',detail:node,params:{force:1},after:q.reload})}>在线检查</Button>
      </div>
    </div>
    {editing&&<Editor title={'订阅密钥 · '+node} onClose={()=>edit(false)} after={q.reload}
      request={{path,title:'设置订阅密钥',detail:node,method:'PUT'}}
      remove={s?.key?{path,title:'移除订阅密钥',detail:node,method:'DELETE'}:undefined}
      fields={[password('key','订阅密钥',true)]}/>}
  </Section>
}
