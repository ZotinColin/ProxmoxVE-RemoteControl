import {useId} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {Button,Field} from '../ui'
import {flag,type Item} from './shared'
import {asArray} from './property'

export const oldKeys=['match-field','match-severity','match-calendar','mode','invert-match']
const groups:Item={'all-of':'满足全部','any-of':'任意一项','one-of':'恰好一项'}
const conditions:Item={severity:'严重级别',field:'字段',calendar:'时间段'}
const severity:Item={info:'信息',notice:'通知',warning:'警告',error:'错误',unknown:'未知'}
const days=['mon','tue','wed','thu','fri','sat','sun']
export const groupOf=(e:Item)=>Object.keys(groups).find(k=>Array.isArray(e?.[k]))
const wrap=(value:Item,invert:boolean)=>invert?{not:value}:value
function initial(kind:string):Item{
  if(groups[kind])return {[kind]:[]}
  if(kind==='constant')return {constant:true}
  if(kind==='severity')return {match:{type:kind,severities:['error']}}
  if(kind==='calendar')return {match:{type:kind,schedule:'00:00-23:59'}}
  return {match:{type:'field',field:'type',values:[]}}
}
export function fromLegacy(row:Item){
  const entries=[
    ...asArray(row['match-field']).map(s=>{
      const k=s.indexOf('='),[kind,field]=s.slice(0,k).split(':'),value=s.slice(k+1)
      return {match:{type:'field',field,...kind==='regex'?{regex:value}:{values:value.split(',')}}}
    }),
    ...asArray(row['match-severity']).map(s=>({match:{type:'severity',severities:s.split(',')}})),
    ...asArray(row['match-calendar']).map(schedule=>({match:{type:'calendar',schedule}}))]
  return wrap({[row.mode==='any'?'any-of':'all-of']:entries},flag(row['invert-match']))
}
export function toLegacy(root:Item){
  const node=root.not||root,key=groupOf(node)!
  const result:Item={mode:key==='any-of'?'any':'all','invert-match':+!!root.not}
  for(const {match:m} of node[key]){
    const k='match-'+m.type
    const value=m.type==='calendar'?m.schedule:m.type==='severity'?m.severities.join(','):
      (m.regex!=null?'regex:':'exact:')+m.field+'='+(m.regex??m.values.join(','))
    result[k]=[...(result[k]||[]),value]
  }
  return result
}
export function checkExpression(root:Item):string|undefined{
  if(root.not)return checkExpression(root.not)
  if(typeof root.constant==='boolean')return
  const group=groupOf(root)
  if(group)return root[group].map(checkExpression).find(Boolean)
  const match=root.match
  if(match?.type==='severity')return match.severities?.length?undefined:'请选择至少一个严重级别'
  if(match?.type==='field')return match.field&&(match.regex||match.values?.filter(Boolean).length)?undefined:'请补全字段及匹配值'
  if(match?.type==='calendar'){
    const m=String(match.schedule).match(/(\d\d:\d\d)-(\d\d:\d\d)$/)
    return !m||m[1]>m[2]?'请检查开始和结束时间':undefined
  }
  return '包含未知匹配条件，请先检查当前配置'
}
type Props={root:Item,set:(s:Item)=>void,legacy:boolean,fields:string[],values:Item[],depth?:number}
export function Expression({root,set,legacy,fields,values,depth=0}:Props){
  const id=useId()
  const node=root.not||root
  const group=groupOf(node)
  const list:Item[]=group?node[group]:[]
  const match=node.match||{}
  const kind=group||match.type||'constant'
  const options=legacy?(depth?conditions:{'all-of':groups['all-of'],'any-of':groups['any-of']}):{...groups,...conditions,constant:'始终'}
  const invert=root.not!=null||node.constant===false
  const replace=(v:Item)=>set(v.constant!=null?{constant:!invert}:wrap(v,invert))
  const change=(v:Item)=>replace({match:{...match,...v}})
  const update=(next:Item[])=>replace({[kind]:next})
  const selected:string[]=match.severities||[]
  return <div className={'stack '+(depth?'infra-level':'')}>
    <div className="infra-inline">
      <select aria-label="匹配条件" value={kind} onChange={e=>{
        const key=e.target.value
        replace(group&&groups[key]?{[key]:list}:initial(key))
      }}>{Object.entries(options).map(([k,v])=><option key={k} value={k}>{String(v)}</option>)}</select>
      {(!legacy||!depth)&&<label className="actions"><input type="checkbox" checked={invert}
        onChange={e=>set(kind==='constant'?{constant:!e.target.checked}:wrap(node,e.target.checked))}/>反转</label>}
    </div>
    {group&&<>
      {!list.length&&<small>{kind==='all-of'?'无条件，匹配所有通知':'无子条件，未匹配任何通知'}</small>}
      {list.map((child,i)=><div key={i} className="stack">
        <Expression root={child} set={newChild=>update(list.map((n,j)=>i===j?newChild:n))} {...{fields,values,legacy}} depth={depth+1}/>
        <Button variant="plain" icon={Trash2} onClick={()=>update(list.filter((_,j)=>j!==i))}>移除第 {i+1} 项</Button>
      </div>)}
      <Button icon={Plus} onClick={()=>update([...list,initial('field')])}>添加子条件</Button>
    </>}
    {kind==='severity'&&<div className="actions">{Object.entries(severity).map(([k,l])=><label key={k} className="actions">
      <input type="checkbox" checked={selected.includes(k)} onChange={e=>change({severities:e.target.checked?[...selected,k]:selected.filter(s=>s!==k)})}/>{l}</label>)}</div>}
    {kind==='calendar'&&<Calendar value={match.schedule||''} change={schedule=>change({schedule})}/>}
    {kind==='field'&&<>
      <Field label="字段名"><input required value={match.field||''} list={id} onChange={e=>change({field:e.target.value})}/></Field>
      <datalist id={id}>{fields.map(s=><option key={s}>{s}</option>)}</datalist>
      <Field label="比较方式"><select value={match.regex!=null?'regex':'exact'}
        onChange={e=>replace({match:{type:'field',field:match.field,...e.target.value==='regex'?{regex:''}:{values:[]}}})}>
        <option value="exact">等于任意值</option><option value="regex">正则表达式</option>
      </select></Field>
      {match.regex!=null?<Field label="正则表达式"><input required value={match.regex} onChange={e=>change({regex:e.target.value})}/></Field>:<>
        <Field label="匹配值" hint="多个值用逗号分隔"><input required value={(match.values||[]).join(',')} onChange={e=>change({values:e.target.value.split(',')})}/></Field>
        <div className="infra-many">{values.filter(v=>v.field===match.field).map(v=><label key={v.value} className="actions">
          <input type="checkbox" checked={match.values?.includes(v.value)??false}
            onChange={e=>change({values:e.target.checked?[...(match.values||[]),v.value]:match.values.filter((s:string)=>s!==v.value)})}/>
          {v.value} {v.comment}</label>)}</div>
      </>}
    </>}
  </div>
}
function Calendar({value,change}:{value:string,change:(s:string)=>void}){
  const parts=value.split(' '),time=parts.pop()||'',prefix=parts.join('')
  const [start,end]=time.split('-')
  const selected=prefix?prefix.split(',').flatMap(range=>{
    const [a,b]=range.split('..')
    return b?days.slice(days.indexOf(a),days.indexOf(b)+1):[a]
  }):days
  const update=(subset:string[],a:string,b:string)=>change((subset.length===7?'':subset.join(',')+' ')+a+'-'+b)
  return <>
    <div className="actions">{days.map((d,i)=><label key={d} className="actions">
      <input type="checkbox" checked={selected.includes(d)} disabled={selected.length===1&&selected.includes(d)}
        onChange={e=>update(days.filter(k=>k===d?e.target.checked:selected.includes(k)),start,end)}/>周{'一二三四五六日'[i]}</label>)}</div>
    <div className="infra-grid">
      <Field label="从"><input required type="time" value={start||''} onChange={e=>update(selected,e.target.value,end)}/></Field>
      <Field label="至"><input required type="time" value={end||''} onChange={e=>update(selected,start,e.target.value)}/></Field>
    </div>
  </>
}
