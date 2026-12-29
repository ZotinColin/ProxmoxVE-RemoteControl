import {useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {api,enc,useApp,useQuery,type Params} from '../core'
import {Button,Field,Row,Section,Sheet,State} from '../ui'
import {choice,Editor,flag,join,Records,Selector,text,yesNo,type Item,type Input} from './shared'
import {asArray,decode64,encode64,property} from './property'
import {Expression,checkExpression,fromLegacy,oldKeys,toLegacy} from './MatchExpression'

const base='/cluster/notifications'
const kinds:Item={smtp:'SMTP',sendmail:'Sendmail',gotify:'Gotify',webhook:'Webhook',matchers:'匹配规则'}
const origins:Item={'user-created':'自定义','modified-builtin':'已修改内置配置',builtin:'内置'}
export function Notifications(){
  const [type,select]=useState('smtp')
  const path=base+'/'+(type==='matchers'?type:'endpoints/'+type)
  return <div className="stack">
    <Selector labels={kinds} value={type} onChange={select}/>
    <Records key={type} title={kinds[type]} path={path} create="添加"
      row={(i,open)=><Row title={i.name} sub={join(origins[i.origin],i.server||asArray(i.target).join('、'),i.comment)}
        end={flag(i.disable)?'已禁用':undefined} onClick={open}/>}
      details={(item,close,reload)=><Load {...{item,path,type,close,reload}}/>}/>
  </div>
}
type Props={item:Item,path:string,type:string,close:()=>void,reload:()=>void}
function Load(props:Props){
  const {item,type,close}=props
  const path=props.path+(item.name?'/'+enc(item.name):'')
  const q=useQuery(item.name?path:'')
  if(item.name&&!q.data)return <Sheet title={item.name} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  const source={...item,...q.data}
  try{
    if(source.body)source.body=decode64(source.body)
    if(source.expression&&typeof source.expression==='string')source.expression=JSON.parse(source.expression)
    if(type==='webhook'){
      for(const key of ['header','secret'])source[key]=asArray(source[key]).map(raw=>{
        const p=property(raw)
        return {name:p.name,value:key==='header'?decode64(p.value||''):'',original:p.name}
      })
    }
  }catch{return <Sheet title={item.name} onClose={close}><State error="无法解析已有配置，已停止编辑。"/></Sheet>}
  return <Edit {...props} item={source} path={path}/>
}
type Pair={name:string,value:string,original?:string}
function Pairs({hidden=false,rows,set}:{hidden?:boolean,rows:Pair[],set:(rows:Pair[])=>void}){
  const title=hidden?'秘密参数':'请求头'
  return <Section title={title} action={<Button icon={Plus} onClick={()=>set([...rows,{name:'',value:''}])}>添加</Button>}>
    {rows.map((r,i)=>{
      const change=(patch:Partial<Pair>)=>set(rows.map((row,j)=>i===j?{...row,...patch}:row))
      return <div key={i} className="infra-inline">
        <input aria-label={title+'名称'} required value={r.name} pattern="[^,= ]+" onChange={e=>change({name:e.target.value})} placeholder="名称"/>
        <input aria-label={title+'值'} type={hidden?'password':'text'} autoComplete="new-password" required={!hidden||r.name!==r.original}
          value={r.value} onChange={e=>change({value:e.target.value})} placeholder={hidden&&r.original?'留空不变':'值'}/>
        <Button icon={Trash2} aria-label={'移除'+title} variant="plain" onClick={()=>set(rows.filter((_,j)=>j!==i))}/>
      </div>
    })}
  </Section>
}
function Edit({item,path,type,close,reload}:Props){
  const {run}=useApp()
  const match=type==='matchers',hook=type==='webhook',create=!item.name
  const targets=useQuery<Item[]>(match?base+'/targets':'')
  const names=Object.fromEntries((targets.data||[]).map(t=>[t.name,join(t.name,t.type,flag(t.disable)?'已禁用':'')]))
  const fields=useQuery<Item[]>(match?base+'/matcher-fields':'')
  const values=useQuery<Item[]>(match?base+'/matcher-field-values':'')
  const [legacy,old]=useState(!item.expression)
  const [root,set]=useState<Item>(()=>item.expression||fromLegacy(item))
  const [error,warn]=useState('')
  const [headers,head]=useState<Pair[]>(item.header||[]),[secrets,secret]=useState<Pair[]>(item.secret||[])
  const source:Item={...item,target:asArray(item.target).join(','),disable:item.disable??0}
  const inputs:Input[]=create?[text('name','名称',undefined,true)]:[]
  const address=text('server','服务器',undefined,true)
  if(type==='smtp')inputs.push(address,{key:'port',label:'端口',kind:'number',min:1,max:65535,clear:'delete'},
    choice('mode','传输方式',{tls:'TLS',starttls:'STARTTLS',insecure:'明文'}),{...text('username','用户名'),clear:'delete'},
    {key:'password',label:'密码',kind:'password',placeholder:create?'':'留空不变'})
  if(type==='smtp'||type==='sendmail'){
    inputs.push({...text('from-address','发件人邮箱',undefined,type==='smtp'),clear:'delete'},
      {...text('author','发件人名称'),clear:'delete'})
    for(const key of ['mailto','mailto-user']){
      source[key]=asArray(item[key]).join('\n')
      inputs.push({key,kind:'textarea',label:key==='mailto'?'收件人邮箱':'收件人用户 ID',hint:'每行一个',clear:'delete'})
    }
  }
  if(type==='gotify')inputs.push(address,{key:'token',kind:'password',label:'令牌',required:create,placeholder:create?'':'留空不变'})
  if(hook)inputs.push({...choice('method','请求方式',{post:'POST',put:'PUT',get:'GET'},'post'),required:true},
    text('url','URL','https://',true),{key:'body',label:'请求体',kind:'textarea',clear:'delete'})
  if(match)inputs.push({key:'target',label:'通知目标',choices:names,multi:true,required:true})
  inputs.push({key:'comment',label:'备注',clear:'delete'},choice('disable','禁用',yesNo,'0'))
  const done=()=>{close();reload()}
  async function migrate(){
    warn('')
    try{
      const v=await api(path,'GET',{'migrate-to-expression':1})
      if(!v.expression)throw Error('服务器未返回表达式')
      set(typeof v.expression==='string'?JSON.parse(v.expression):v.expression)
      old(false)
    }catch(e){warn((e as Error).message)}
  }
  function build(p:Params,v:Item){
    const remove=String(p.delete||'').split(',').filter(Boolean)
    const array=(key:string,items?:string[])=>{
      if(items?.length)p[key]=items
      else if(!create&&asArray(item[key]).length)remove.push(key)
    }
    for(const key of ['mailto','mailto-user'])if(p[key])p[key]=String(p[key]).split(/\s+/).filter(Boolean)
    if(hook){
      if(p.body)p.body=encode64(v.body)
      for(const [key,rows] of [['header',headers],['secret',secrets]] as const){
        const changed=rows.length!==item[key].length||rows.some((r,i)=>r.name!==item[key][i]?.name||r.value!==item[key][i]?.value)
        if(changed)array(key,rows.map(r=>'name='+r.name+',value='+encode64(r.value)))
      }
    }
    if(match){
      p.target=v.target.split(',').filter(Boolean)
      if(legacy){
        const old=toLegacy(root)
        for(const k of oldKeys)if(k.startsWith('match-'))array(k,old[k]);else p[k]=old[k]
      }else{
        if(!create)remove.push(...oldKeys)
        p.expression=JSON.stringify(root)
      }
    }
    p.delete=remove.length?[...new Set(remove)]:undefined
    return p
  }
  return <Editor title={item.name||'添加'+kinds[type]} fields={inputs} source={source} onClose={close} after={reload}
    request={{path,method:create?'POST':'PUT',title:'保存'+kinds[type],params:{digest:item.digest}}}
    remove={create||['builtin','modified-builtin'].includes(item.origin)?undefined:{title:'删除 '+item.name,path,method:'DELETE'}}
    validate={v=>{
      if(match)return !v.target?'请选择通知目标':checkExpression(root)
      if(hook&&[headers,secrets].some(rows=>new Set(rows.map(r=>r.name)).size<rows.length))return '请勿重复使用同一名称'
    }}
    transform={build} renderField={(key,v)=>{
      if(key==='url')return <Pairs rows={headers} set={head}/>
      if(key==='body')return <Pairs hidden rows={secrets} set={secret}/>
      if(key!=='target')return null
      const missing=v.target.split(',').filter(k=>k&&targets.data&&!names[k])
      return <div className="stack">
        <State {...targets} retry={targets.reload}/>
        {missing.length>0&&<small className="danger-text">目标已失效 · {missing.join('、')}</small>}
        <Section title={legacy?'匹配条件':'嵌套表达式'} action={legacy?
          <Button onClick={()=>old(false)}>使用表达式</Button>:create?<Button onClick={()=>{set(fromLegacy({}));old(true)}}>新建普通规则</Button>:undefined}>
          <Expression {...{root,set,legacy}} fields={(fields.data||[]).map(f=>f.name)} values={values.data||[]}/>
        </Section>
        {!create&&legacy&&<Button onClick={migrate}>按服务器保存的规则迁移</Button>}
        <State error={error}/>
      </div>
    }}>
    {!create&&<div className="actions">
      <small>{origins[item.origin]}</small>
      {!match&&<Button onClick={()=>void run({title:'发送测试通知',detail:item.name,path:base+'/targets/'+enc(item.name)+'/test'})}>发送测试通知</Button>}
      {item.origin==='modified-builtin'&&<Button variant="danger" onClick={()=>void run({path,method:'DELETE',title:'重置 '+item.name,detail:'移除自定义更改，恢复内置配置。',danger:true,after:done})}>恢复内置配置</Button>}
    </div>}
  </Editor>
}
