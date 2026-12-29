import {useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {useApp,useQuery} from '../core'
import {Button,Field,Group,Row,Section,State} from '../ui'
import {choice,Editor,join,text,yesNo,type Item,type Input} from './shared'
import {clean,property} from './property'
import {stringValue} from './params'

const labels:Record<string,string>={general:'常规与控制台',migration:'迁移网络',replication:'复制网络',bwlimit:'带宽上限',
  ha:'HA 关机策略',crs:'集群资源调度','next-id':'实例 ID 范围',webauthn:'WebAuthn',u2f:'U2F（已弃用）',
  'tag-style':'标签样式','user-tag-access':'用户标签权限','registered-tags':'注册标签','consent-text':'登录同意文本',location:'数据中心位置'}
const direct=['general','registered-tags','consent-text']
const range=(key:string,label:string,min:number,max?:number):Input=>({key,label,min,max,kind:'number'})
const auto=(v:Item)=>v.ha==='static'||v.ha==='dynamic'
function schema(key:string,domain:string):Input[]{
  const autoFields:Input[]=[range('ha-auto-rebalance-threshold','不平衡阈值（%）',0,100),
    choice('ha-auto-rebalance-method','再平衡算法',{bruteforce:'穷举',topsis:'TOPSIS'}),
    range('ha-auto-rebalance-hold-duration','保持周期',0),range('ha-auto-rebalance-margin','最小改善值（%）',0,100)]
  const list=(key:string,label:string):Input=>({key,label,kind:'textarea',hint:'多个标签以分号或换行分隔'})
  switch(key){
    case 'general':return [{key:'description',kind:'textarea',label:'备注'},choice('console','默认控制台',{html5:'noVNC',xtermjs:'xterm.js',vv:'SPICE'}),
      text('keyboard','键盘布局','en-us'),{...text('email_from','发件人地址'),kind:'email'},range('max_workers','最大并发任务数',1),
      text('mac_prefix','MAC 地址前缀','BC:24:11'),text('http_proxy','HTTP 代理','http://proxy:3128')]
    case 'migration':case 'replication':return [
      {...choice('type','传输方式',key==='replication'?{secure:'加密'}:{secure:'加密',insecure:'明文'},'secure'),required:true},
      text('network','网络 CIDR','10.0.0.0/24')]
    case 'ha':return [choice('shutdown_policy','节点关机时',{conditional:'根据场景处理',freeze:'冻结',failover:'故障转移',migrate:'迁移'})]
    case 'crs':return [choice('ha','调度模式',{basic:'按资源数',static:'静态负载',dynamic:'动态负载'}),
      choice('ha-rebalance-on-start','启动时重新选址',yesNo),
      {...choice('ha-auto-rebalance','自动再平衡',yesNo),when:auto},
      ...autoFields.map(f=>({...f,when:(v:Item)=>auto(v)&&v['ha-auto-rebalance']==='1'}))]
    case 'bwlimit':return Object.entries({default:'默认',restore:'恢复',migration:'迁移',clone:'克隆',move:'移动磁盘'}).map(([k,l])=>range(k,l+'（KiB/s）',0))
    case 'next-id':return [range('lower','下界',100,999999999),range('upper','上界（不含）',101,1000000000),
      choice('unique','避免重复使用 ID',yesNo),choice('enforce','强制使用该范围',yesNo)]
    case 'webauthn':return [{...text('rp','依赖方名称'),initial:domain},{...text('id','依赖方域名'),initial:domain,hint:'更换域名会使现有 WebAuthn 失效'},
      {...text('origin','来源 URL'),kind:'url'},choice('allow-subdomains','允许子域名',yesNo)]
    case 'u2f':return [{...text('appid','AppID'),kind:'url'},{...text('origin','来源 URL'),kind:'url'}]
    case 'location':return [text('name','位置名称'),{...range('latitude','纬度',-90,90),step:'any',required:true},{...range('longitude','经度',-180,180),step:'any',required:true}]
    case 'tag-style':return [choice('shape','显示方式',{circle:'圆点',dense:'紧凑',full:'完整标签',none:'隐藏'}),
      choice('ordering','顺序',{config:'按配置',alphabetical:'按字母'}),choice('case-sensitive','区分大小写',yesNo)]
    case 'user-tag-access':return [choice('user-allow','使用范围',{free:'不限制',existing:'已有标签',list:'仅预定义',none:'不允许'}),list('user-allow-list','预定义标签')]
    case 'registered-tags':return [list(key,labels[key])]
    default:return [{key,label:labels[key],kind:'textarea'}]
  }
}
const tags=(s:string)=>s.split(/[;,\s]+/).filter(Boolean).join(';')
export function DCOptions({only}:{only?:string}){
  const q=useQuery('/cluster/options')
  const [edit,show]=useState('')
  const names=only?[only]:Object.keys(labels)
  return <Section title={only?'调度策略':'数据中心选项'}>
    <State {...q} retry={q.reload}/>
    {q.data&&<Group>{names.map(k=>{
      const config=q.data[k]
      const sub=k==='general'?join(q.data.console,q.data.keyboard,q.data.email_from):stringValue(config)
      return <Row key={k} title={labels[k]} sub={sub.length>75?sub.slice(0,75)+'…':sub||'默认'} onClick={()=>show(k)}/>
    })}</Group>}
    {edit&&<OptionForm kind={edit} config={q.data} close={()=>show('')} reload={q.reload}/>}
  </Section>
}
function OptionForm({kind,config,close,reload}:{kind:string,config:Item,close:()=>void,reload:()=>void}){
  const {profile,run}=useApp()
  const path='/cluster/options',raw=config[kind]
  const source=direct.includes(kind)?{...config}:{...property(raw)}
  for(const key of ['registered-tags','user-allow-list'])if(Array.isArray(source[key]))source[key]=source[key].join(';')
  let domain=''
  try{domain=new URL(profile.url).hostname}catch{}
  const fields=schema(kind,domain).map(f=>({...f,clear:'delete' as const}))
  const [colors,set]=useState<string[][]>(()=>String(source['color-map']||'').split(';').filter(Boolean).map(x=>x.split(':')))
  const title=labels[kind]
  return <Editor title={title} fields={fields} onClose={close} after={reload} source={source}
    request={{title:'修改'+title,path,method:'PUT',danger:kind!=='general',detail:kind==='webauthn'?'更改依赖方会导致现有注册失效。':undefined}}
    validate={v=>{
      if(kind==='next-id'&&v.lower&&v.upper&&+v.lower>=+v.upper)return '上界必须大于下界'
      if(!direct.includes(kind)&&Object.values(v).some(x=>x.includes(','))&&kind!=='user-tag-access')return '字段内不能包含逗号'
      if(kind==='tag-style'&&colors.some(([tag])=>!tag||/[:;,\s]/.test(tag)))return '请检查标签名称'
    }}
    transform={(p,v)=>{
      if(kind==='registered-tags'&&v[kind])return {[kind]:tags(v[kind])}
      if(direct.includes(kind))return p
      const next=clean(source)
      for(const f of fields){
        if(v[f.key]&&(!f.when||f.when(v)))next[f.key]=v[f.key]
        else delete next[f.key]
      }
      if(kind==='user-tag-access')next['user-allow-list']=tags(v['user-allow-list'])
      if(kind==='tag-style')next['color-map']=colors.map(c=>c.filter(Boolean).join(':')).join(';')
      const value=stringValue(clean(next))
      return value?{[kind]:value}:{delete:kind}
    }}
    renderField={(key,v)=>kind==='tag-style'&&key==='case-sensitive'?<Section title="标签颜色" action={<Button icon={Plus} onClick={()=>set([...colors,['','3173c9','ffffff']])}>添加</Button>}>
      {colors.map(([tag,bg,fg],i)=>{
        const patch=(n:number,value:string)=>set(colors.map((c,x)=>{if(i!==x)return c;const row=[...c];row[n]=value;return row}))
        return <div key={i} className="panel pad stack">
          <Field label="标签"><input required value={tag} onChange={e=>patch(0,e.target.value)}/></Field>
          <div className="infra-inline">
            <input type="color" aria-label="背景色" value={'#'+bg} onChange={e=>patch(1,e.target.value.slice(1))}/>
            <input type="color" aria-label="文字色" value={'#'+(fg||'ffffff')} onChange={e=>patch(2,e.target.value.slice(1))}/>
            {v.shape!=='none'&&<span className={'infra-preview '+(v.shape||'circle')} style={{background:'#'+bg,color:'#'+(fg||'ffffff')}}>{tag||'预览'}</span>}
            <Button icon={Trash2} aria-label="移除颜色" onClick={()=>set(colors.filter((_,x)=>x!==i))}/>
          </div>
        </div>
      })}
    </Section>:null}>
    {raw!=null&&<Button variant="plain" onClick={()=>void run({title:'恢复默认'+title,path,method:'PUT',params:{delete:kind},danger:true,after:()=>{close();reload()}})}>恢复默认值</Button>}
  </Editor>
}
