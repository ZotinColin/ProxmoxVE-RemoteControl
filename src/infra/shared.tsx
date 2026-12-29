import {Fragment, type ReactNode, useId, useState} from 'react'
import {Plus, RefreshCw, Trash2} from 'lucide-react'
import {useApp, useQuery, type Params, type Operation} from '../core'
import {Button, Field, Group, Section, Sheet, State, Tabs} from '../ui'
import {editorParams,stringValue} from './params'

export type Item = Record<string, any>
type Choices = Record<string, string>
export function Selector({labels,value,onChange}:{labels:Choices,value:string,onChange:(s:string)=>void}) {
  return <Tabs items={Object.entries(labels).map(([value,label])=>({value,label}))} value={value} onChange={onChange}/>
}

export const join = (...parts:any[])=>parts.filter(v=>v!=null&&v!=='').join(' · ')
export const flag = (v:any)=>v===true||v===1||v==='1'
export const names = (values:string[])=>Object.fromEntries(values.map(v=>[v,v]))

export function Records({title,path,params,row,details,create,search,action,filter,sort}:{
  title:string,path:string,params?:Params,row:(item:Item,select:()=>void)=>ReactNode,
  details?:(item:Item,close:()=>void,reload:()=>void)=>ReactNode,
  create?:string,search?:string,action?:(reload:()=>void)=>ReactNode,filter?:(item:Item)=>boolean,sort?:(a:Item,b:Item)=>number
}) {
  const query = useQuery<Item[]>(path,params)
  const [item,select] = useState<Item>()
  const [find,setFind] = useState('')
  const close=()=>select(undefined)
  const data=(query.data??[]).filter(v=>(!filter||filter(v))&&(!find||JSON.stringify(v).toLowerCase().includes(find.trim().toLowerCase())))
  if(sort)data.sort(sort)
  return <>
    <Section title={title} action={<div className="actions">
      {action?.(query.reload)}
      {create&&<Button variant="plain" icon={Plus} onClick={()=>select({})}>{create}</Button>}
      <Button variant="plain" icon={RefreshCw} onClick={query.reload} aria-label={'刷新'+title}/>
    </div>}>
      <div className="stack">
        {search&&<input type="search" value={find} placeholder={search} aria-label={search} onChange={e=>setFind(e.target.value)}/>}
        {!!data.length&&<Group>{data.map((it,i)=><Fragment key={i}>{row(it,()=>select(it))}</Fragment>)}</Group>}
        <State loading={query.loading&&!query.data} error={query.error} empty={!data.length} retry={query.reload}/>
      </div>
    </Section>
    {item&&details?.(item,close,query.reload)}
  </>
}
type Values=Record<string,string>
export type Input={
  key:string,label:string,required?:boolean,kind?:'text'|'textarea'|'email'|'number'|'password'|'url'|'date',
  section?:string,multi?:boolean,suggestions?:string[]|((values:Values)=>string[]),
  placeholder?:string,choices?:Choices,initial?:string,hint?:string,when?:(v:Values)=>boolean,
  fixed?:boolean,clear?:'empty'|'delete',min?:number,max?:number,step?:number|'any'
}
export const note:Input={key:'comment',label:'备注',clear:'empty'}
export const yesNo={1:'是',0:'否'}
export const enable:Input={key:'enable',label:'启用',choices:yesNo,initial:'1'}
export const text=(key:string,label:string,placeholder?:string,required=false):Input=>({key,label,placeholder,required})
export const choice=(key:string,label:string,choices:Choices,initial?:string):Input=>({key,label,choices,initial})
export function Editor({title,fields,source={},onClose,after,request,remove,children,validate,submit='保存',transform,pathFor,renderField}:{
  title:string,fields:Input[],source?:Item,onClose:()=>void,after:()=>void,
  request:Operation,remove?:Operation,children?:ReactNode,submit?:string,
  validate?:(v:Values)=>string|undefined,transform?:(params:Params,values:Values)=>Params
  pathFor?:(values:Values)=>string
  renderField?:(key:string,values:Values)=>ReactNode
}) {
  const {run}=useApp()
  const id=useId()
  const initial=Object.fromEntries(fields.map(f=>{
    const raw=source[f.key]??f.initial??''
    return [f.key,stringValue(raw)]
  }))
  const [values,set]=useState<Values>(initial)
  const [error,warn]=useState('')
  const visible=fields.filter(f=>!f.when||f.when(values))
  const groups:{name:string,inputs:Input[]}[]=[]
  let heading=''
  for(const f of fields){
    if(f.section!==undefined)heading=f.section
    if(!visible.includes(f))continue
    if(groups.at(-1)?.name!==heading)groups.push({name:heading,inputs:[]})
    groups.at(-1)!.inputs.push(f)
  }
  const done=()=>{onClose();after()}
  function save(){
    const error=validate?.(values)
    if(error){warn(error);return}
    const params=editorParams(visible,source,initial,values,request.method==='PUT')
    void run({...request,path:pathFor?.(values)??request.path,params:{...request.params,...(transform?transform(params,values):params)},after:done})
  }
  return <Sheet title={title} onClose={onClose} footer={<>
    {remove&&<Button icon={Trash2} variant="danger" onClick={()=>void run({...remove,danger:true,after:()=>{remove.after?.();done()}})}>删除</Button>}
    <Button type="submit" form={id} variant="primary">{submit}</Button>
  </>}>
    <form id={id} className="stack" onSubmit={e=>{e.preventDefault();save()}}>
      {children}
      {groups.map(({name,inputs},i)=>{
        const controls=<div className="stack">{inputs.map(f=>{
        const value=values[f.key]
        const hints=typeof f.suggestions==='function'?f.suggestions(values):f.suggestions
        const optionsId=id+'-'+f.key
        const props={value,required:f.required,placeholder:f.placeholder,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>{
          warn('');set({...values,[f.key]:e.target.value})
        }}
        return <Fragment key={f.key}>{f.multi&&f.choices?
          <Many label={f.label} value={value} choices={f.choices} change={v=>{warn('');set({...values,[f.key]:v})}}/>:
          <Field label={f.label+(f.required?' *':'')} hint={f.hint}>
          {f.choices?<select {...props}>
            {!f.required&&(!initial[f.key]||f.clear)&&<option value="">默认</option>}
            {f.required&&!initial[f.key]&&<option value="">请选择</option>}
            {value&&!(value in f.choices)&&<option value={value}>{value}</option>}
            {Object.entries(f.choices).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select>:f.kind==='textarea'?<textarea rows={3} {...props}/>:<input {...props} list={hints?.length?optionsId:undefined} type={f.kind??'text'} min={f.min} max={f.max} step={f.step} autoComplete={f.kind==='password'?'new-password':'off'}/>}
          {!!hints?.length&&<datalist id={optionsId}>{hints.map(s=><option value={s} key={s}/>)}</datalist>}
        </Field>}{renderField?.(f.key,values)}</Fragment>
        })}</div>
        return name?<details key={i} open={i===0||inputs.some(t=>t.required)} className="infra-editor-section">
          <summary>{name}</summary>{controls}</details>:<Fragment key={i}>{controls}</Fragment>
      })}
      {error&&<div role="alert" className="danger-text">{error}</div>}
    </form>
  </Sheet>
}

function Many({label,value,choices,change}:{label:string,value:string,choices:Choices,change:(v:string)=>void}){
  const [search,find]=useState('')
  const selected=value.split(/[,;\s]+/).filter(Boolean)
  const ids=Array.from(new Set([...Object.keys(choices),...selected]))
  return <div className="field">
    <span>{label} · {selected.length} 项</span>
    {(ids.length>6||label.includes('实例'))&&<input type="search" aria-label={'搜索'+label} placeholder={'搜索'+label} value={search} onChange={e=>find(e.target.value)}/>}
    <div className="infra-many">{ids.filter(id=>(id+' '+choices[id]).toLowerCase().includes(search.toLowerCase())).map(id=>
      <label className="actions" key={id}><input type="checkbox" checked={selected.includes(id)}
        onChange={e=>change((e.target.checked?[...selected,id]:selected.filter(s=>s!==id)).join(','))}/>{choices[id]||id}</label>)}</div>
    {selected.length>0&&<small>{selected.join('、')}</small>}
  </div>
}

export function Log({path,service,ranged}:{path:string,service?:string,ranged?:boolean}){
  const [count,setCount]=useState('100')
  const [since,start]=useState(''),[until,end]=useState('')
  const range=ranged&&(since||until)
  const invalid=!!since&&!!until&&since>until
  const q=useQuery<Item[]>(invalid?'':path,{limit:count,service,
    since:since?Date.parse(since)/1000:undefined,until:until?Date.parse(until)/1000+59:undefined},ranged&&!range?5000:0)
  const [keyword,find]=useState('')
  const rows=q.data?.filter(r=>!keyword||r.t?.toLowerCase().includes(keyword.toLowerCase()))
  return <div className="stack">
    {ranged&&<details><summary>{range?'指定时间范围':'实时日志 · 每 5 秒刷新'}</summary><div className="stack">
      <Field label="从"><input type="datetime-local" value={since} onChange={e=>start(e.target.value)}/></Field>
      <Field label="至"><input type="datetime-local" value={until} onChange={e=>end(e.target.value)}/></Field>
      {invalid&&<small className="danger-text">结束时间早于开始时间</small>}
      <Button onClick={()=>{start('');end('')}}>回到实时日志</Button>
    </div></details>}
    <div className="infra-log-tools"><input type="search" placeholder="过滤日志" aria-label="过滤日志" value={keyword} onChange={e=>find(e.target.value)}/>
      <select aria-label="日志条数" value={count} onChange={e=>setCount(e.target.value)}>
        {[100,300,1000].map(n=><option key={n} value={n}>{n} 条</option>)}
      </select><Button icon={RefreshCw} aria-label="刷新日志" onClick={q.reload}/>
    </div>
    <State loading={!q.data&&q.loading} empty={!rows?.length} error={q.error} retry={q.reload}/>
    {!!rows?.length&&<pre className="infra-log panel pad">{rows.map(r=>r.t).join('\n')}</pre>}
  </div>
}
