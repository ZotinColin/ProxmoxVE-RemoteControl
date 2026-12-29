import {useId} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {Button,Field,Section} from '../ui'
import {asArray,clean,property} from './property'
import {stringValue} from './params'
import type {Input,Item} from './shared'

export const unpack=(data:any)=>asArray(data).map(v=>property(v))
export const pack=(rows:Item[])=>rows.map(r=>stringValue(clean(r)))
export function Rows({title,fields,rows,set,defaults={},hint}:{title:string,fields:Input[],rows:Item[],set:(r:Item[])=>void,defaults?:Item,hint?:string}){
  const id=useId()
  return <Section title={title} action={<Button icon={Plus} onClick={()=>set([...rows,{...defaults}])}>添加</Button>}>
    {hint&&<small>{hint}</small>}
    {rows.map((row,i)=><div className="stack panel pad" key={i}>
      {fields.filter(f=>!f.when||f.when(row)).map(f=>{
        const hints=typeof f.suggestions==='function'?f.suggestions(row):f.suggestions
        const list=id+'-'+i+'-'+f.key
        const value=stringValue(row[f.key])
        const change=(next:string)=>set(rows.map((r,x)=>x===i?{...r,[f.key]:next}:r))
        return <Field key={f.key} label={f.label} hint={f.hint}>
          {f.choices?<select required={f.required} value={value} onChange={e=>change(e.target.value)}>
            <option value="">{f.required?'请选择':'默认'}</option>
            {value&&!(value in f.choices)&&<option value={value}>{value}</option>}
            {Object.entries(f.choices).map(([k,v])=><option value={k} key={k}>{v}</option>)}
          </select>:<input required={f.required} value={value} type={f.kind==='number'?'number':'text'} list={list} placeholder={f.placeholder}
            min={f.min} max={f.max} onChange={e=>change(e.target.value)} pattern={f.kind==='number'?undefined:'[^,]*'}/>}
          {hints&&<datalist id={list}>{hints.map(s=><option key={s}>{s}</option>)}</datalist>}
        </Field>
      })}
      <Button icon={Trash2} variant="plain" onClick={()=>set(rows.filter((_,x)=>x!==i))}>移除第 {i+1} 项</Button>
    </div>)}
  </Section>
}
