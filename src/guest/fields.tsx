import {useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react'
import {bytes, enc, useApp, useQuery} from '../core'
import {Field, State} from '../ui'

export type Kind = 'qemu' | 'lxc'
export type Config = Record<string, string | number>
export type Values = Record<string, string>
export type Store = {storage:string, content?:string, avail?:number, active?:number, type?:string}
export type Volume = {volid:string, content?:string, size?:number, ctime?:number, notes?:string, vmid?:number}
export const nodePath = (node:string)=>'/nodes/'+enc(node)
export const storeContent = (node:string, storage:string)=>storage ?
  nodePath(node)+'/storage/'+enc(storage)+'/content' : ''
export const diskContent = (vm:boolean)=>vm ? 'images' : 'rootdir'
export const guestId = (r:{vmid?:number, name?:string})=>[r.vmid,r.name].filter(Boolean).join(' · ')
export function submit(handler:(values:Values)=>void) {
  return (event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    handler(Object.fromEntries(new FormData(event.currentTarget)) as Values)
  }
}

export function Check({name,children,checked=false}:{name:string,children:ReactNode,checked?:boolean}) {
  return <label className="guest-check"><input type="checkbox" value="1" name={name} defaultChecked={checked}/>{children}</label>
}

export function NextId() {
  const next=useQuery<number>('/cluster/nextid')
  const [id,set]=useState<string>()
  const {resources}=useApp()
  const value=id ?? next.data?.toString() ?? ''
  const conflict=resources.some(r=>r.vmid && +r.vmid===+value)
  const [checked,verify]=useState('')
  useEffect(()=>{const timer=setTimeout(()=>verify(value),300);return ()=>clearTimeout(timer)},[value])
  const check=useQuery(checked===value&&!conflict&&+value>=100?'/cluster/nextid':'',{vmid:value})
  const ref=useRef<HTMLInputElement>(null)
  useEffect(()=>{ref.current?.setCustomValidity(conflict?'此 ID 已被使用':check.error)},[conflict,check.error])
  return <Field label="新 ID" hint={conflict?'此 ID 已被使用':check.error||(next.error&&id===undefined?'请手动填写可用 ID':undefined)}>
    <input ref={ref} type="number" inputMode="numeric" min={100} max={999999999} value={value}
      onChange={e=>set(e.currentTarget.value)} name="vmid" required/>
  </Field>
}

export function useNodes(exclude?:string) {
  return useApp().resources.filter(r=>r.type==='node' && r.node!==exclude && r.status!=='offline').map(r=>r.node)
}

export function NodeField({node,onChange,exclude}:{node:string,onChange:(value:string)=>void,exclude?:string}) {
  const nodes=useNodes(exclude)
  return <Field label={exclude?'目标节点':'节点'}>
    <select value={node} required onChange={e=>onChange(e.target.value)}>
      {!nodes.includes(node) && <option value={node}>{node || '暂无在线节点'}</option>}
      {nodes.map(n=><option key={n}>{n}</option>)}
    </select>
  </Field>
}

export function useStorage(node:string) {
  const result=useQuery<Store[]>(node?nodePath(node)+'/storage':'')
  return {...result, stores:(content:string)=>result.data?.filter(s=>s.active!==0 &&
    (!s.content || s.content.split(',').includes(content))) || []}
}
export function StorageField({label, stores, optional, name='storage', value, onChange}:{
  label:string, stores:Store[], optional?:string, name?:string, value?:string, onChange?:(storage:string)=>void
}) {
  return <Field label={label}>
    <select name={name} required={!optional} value={value} onChange={e=>onChange?.(e.target.value)}>
      {(optional||!stores.length) && <option value="">{optional || '暂无可用存储'}</option>}
      {stores.map(s=><option key={s.storage} value={s.storage}>{s.storage}{s.avail!=null?' · 可用 '+bytes(s.avail):''}</option>)}
    </select>
  </Field>
}

export function MediaField({node,stores,vm}:{node:string,stores:Store[],vm:boolean}) {
  const [choice,choose]=useState('')
  const storage=(stores.find(s=>s.storage===choice)??stores[0])?.storage || ''
  const content=vm?'iso':'vztmpl'
  const files=useQuery<Volume[]>(storeContent(node,storage),{content})
  const usable=files.data?.filter(v=>!v.content || v.content===content) || []
  return <>
    <StorageField label={vm?'ISO 存储':'模板存储'} stores={stores} name="source" value={storage} onChange={choose}/>
    <State error={files.error} retry={files.reload}/>
    <Field label={vm?'ISO 镜像':'容器模板'}>
      <select name="media" required key={storage}>
        <option value="">{files.loading?'加载中':usable.length?'选择文件':'没有可用文件'}</option>
        {usable.map(v=><option value={v.volid} key={v.volid}>{v.volid.split('/').pop()}</option>)}
      </select>
    </Field>
  </>
}

export function BridgeField({node,optional,initial,name='bridge'}:{name?:string,node:string,optional?:string,initial?:string}) {
  const net=useQuery<{iface:string,type:string}[]>(nodePath(node)+'/network',{type:'any_bridge'})
  const options=net.data?.filter(i=>['bridge','OVSBridge','vnet'].includes(i.type))
  return <Field label="网桥" hint={net.error?'无法读取网桥，请手动填写':undefined}>
    {options?.length?<select key={node} name={name} required={!optional} defaultValue={initial??options.find(o=>o.iface==='vmbr0')?.iface}>
      {optional && <option value="">{optional}</option>}
      {initial && !options.some(i=>i.iface===initial) && <option>{initial}</option>}
      {options.map(i=><option key={i.iface}>{i.iface}</option>)}
    </select>:<input name={name} placeholder={optional} defaultValue={initial??'vmbr0'} pattern="[a-zA-Z0-9_.\-]+" required={!optional}/>}
  </Field>
}
