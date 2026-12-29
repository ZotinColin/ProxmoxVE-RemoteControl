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
  key:string,label:string,required?:boolean,kind?:'text'|'textarea'|'email'|'number'|'password'|'url',
  placeholder?:string,choices?:Choices,initial?:string,hint?:string,when?:(v:Values)=>boolean,
  fixed?:boolean,clear?:'empty'|'delete',min?:number
}
export const note:Input={key:'comment',label:'备注',clear:'empty'}
export const yesNo={1:'是',0:'否'}
export const enable:Input={key:'enable',label:'启用',choices:yesNo,initial:'1'}
export const text=(key:string,label:string,placeholder?:string,required=false):Input=>({key,label,placeholder,required})
export const choice=(key:string,label:string,choices:Choices,initial?:string):Input=>({key,label,choices,initial})
export function Editor({title,fields,source={},onClose,after,request,remove,children,validate,submit='保存',transform,pathFor}:{
  title:string,fields:Input[],source?:Item,onClose:()=>void,after:()=>void,
  request:Operation,remove?:Operation,children?:ReactNode,submit?:string,
  validate?:(v:Values)=>string|undefined,transform?:(params:Params,values:Values)=>Params
  pathFor?:(values:Values)=>string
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
  const done=()=>{onClose();after()}
  function save(){
    const error=validate?.(values)
    if(error){warn(error);return}
    const params=editorParams(visible,source,initial,values,request.method==='PUT')
    void run({...request,path:pathFor?.(values)??request.path,params:{...request.params,...(transform?transform(params,values):params)},after:done})
  }
  return <Sheet title={title} onClose={onClose} footer={<>
    {remove&&<Button icon={Trash2} variant="danger" onClick={()=>void run({...remove,danger:true,after:done})}>删除</Button>}
    <Button type="submit" form={id} variant="primary">{submit}</Button>
  </>}>
    <form id={id} className="stack" onSubmit={e=>{e.preventDefault();save()}}>
      {children}
      {visible.map(f=>{
        const value=values[f.key]
        const props={value,required:f.required,placeholder:f.placeholder,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>{
          warn('');set({...values,[f.key]:e.target.value})
        }}
        return <Field key={f.key} label={f.label+(f.required?' *':'')} hint={f.hint}>
          {f.choices?<select {...props}>
            {!f.required&&(!initial[f.key]||f.clear)&&<option value="">默认</option>}
            {f.required&&!initial[f.key]&&<option value="">请选择</option>}
            {value&&!(value in f.choices)&&<option value={value}>{value}</option>}
            {Object.entries(f.choices).map(([k,v])=><option key={k} value={k}>{v}</option>)}
          </select>:f.kind==='textarea'?<textarea rows={3} {...props}/>:<input {...props} type={f.kind??'text'} min={f.min} autoComplete={f.kind==='password'?'new-password':'off'}/>}
        </Field>
      })}
      {error&&<div role="alert" className="danger-text">{error}</div>}
    </form>
  </Sheet>
}

export function Log({path,service}:{path:string,service?:string}){
  const [count,setCount]=useState('100')
  const q=useQuery<Item[]>(path,{limit:count,service})
  const [keyword,find]=useState('')
  const rows=q.data?.filter(r=>!keyword||r.t?.toLowerCase().includes(keyword.toLowerCase()))
  return <div className="stack">
    <div className="infra-log-tools"><input type="search" placeholder="过滤日志" aria-label="过滤日志" value={keyword} onChange={e=>find(e.target.value)}/>
      <select aria-label="日志条数" value={count} onChange={e=>setCount(e.target.value)}>
        {[100,300,1000].map(n=><option key={n} value={n}>{n} 条</option>)}
      </select><Button icon={RefreshCw} aria-label="刷新日志" onClick={q.reload}/>
    </div>
    <State loading={q.loading} empty={!rows?.length} error={q.error} retry={q.reload}/>
    {!!rows?.length&&<pre className="infra-log panel pad">{rows.map(r=>r.t).join('\n')}</pre>}
  </div>
}
