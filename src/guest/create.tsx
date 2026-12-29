import {useState} from 'react'
import {ArchiveRestore, Plus} from 'lucide-react'
import {useApp} from '../core'
import {Button, Field, Group, Row, State} from '../ui'
import {BridgeField, Check, diskContent, MediaField, NextId, NodeField, nodePath, StorageField, submit, useNodes, useStorage, type Kind} from './fields'
import {createParams,restoreParams} from './params'

export function CreateGuest({type,node:initial}:{type:Kind,node?:string}) {
  const {run,back}=useApp()
  const vm=type==='qemu'
  const nodes=useNodes()
  const [selected,select]=useState(initial)
  const node=selected || nodes[0] || ''
  const {stores,error,reload,loading}=useStorage(node)
  const [iso,setIso]=useState(true)
  const [fixed,setFixed]=useState(false)
  const [windows,setWindows]=useState(false)
  const title=vm?'创建虚拟机':'创建容器'
  return <form className="stack" onSubmit={submit(values=>{
    const params=createParams(vm,values)
    void run({title,detail:node+' · '+values.vmid+' · '+values.name+'\n'+values.cores+' 核 / '+values.memory+' MiB / '+values.storage+' '+values.size+' GiB',
      path:nodePath(node)+'/'+type,params,after:back})
  })}>
    <div className="panel pad stack">
      <div className="guest-pair">
        <NodeField node={node} onChange={select}/><NextId/>
      </div>
      <Field label={vm?'名称':'主机名'}><input name="name" required maxLength={255} placeholder={vm?'debian-13':'web-01'} autoCapitalize="none"/></Field>
      {!vm && <>
        <Field label="root 密码"><input type="password" name="password" autoComplete="new-password" minLength={5} required/></Field>
        <Field label="SSH 公钥（可选）"><textarea name="keys" placeholder="每行一条 OpenSSH 公钥" rows={2}/></Field>
        <Check name="unprivileged" checked>无特权容器</Check>
        <Check name="nesting">允许嵌套</Check>
      </>}
    </div>
    <State error={error} retry={reload} loading={loading}/>
    <div className="panel pad stack">
      <h3>系统</h3>
      {vm && <>
        <Field label="操作系统"><select name="ostype" onChange={e=>setWindows(e.target.value.startsWith('win'))}>
          <option value="l26">Linux</option><option value="win11">Windows 11</option>
          <option value="win10">Windows 10</option><option value="other">其他</option>
        </select></Field>
        <Field label="安装介质"><select value={iso?'iso':'none'} onChange={e=>setIso(e.target.value==='iso')}>
          <option value="iso">ISO 镜像</option><option value="none">暂不挂载</option>
        </select></Field>
      </>}
      {(!vm || iso) && <MediaField key={node} node={node} stores={stores(vm?'iso':'vztmpl')} vm={vm}/>}
    </div>
    <div className="panel pad stack">
      <h3>计算与存储</h3>
      <div className="guest-pair">
        <Field label="核心数"><input type="number" inputMode="numeric" min="1" defaultValue={vm?2:1} required name="cores"/></Field>
        <Field label="内存 (MiB)"><input type="number" inputMode="numeric" min="16" defaultValue={vm?4096:512} required name="memory"/></Field>
      </div>
      {vm?<Field label="CPU 型号"><select name="cpu"><option>x86-64-v2-AES</option><option>host</option><option>kvm64</option></select></Field>
        :<Field label="交换空间 (MiB)"><input type="number" inputMode="numeric" min="0" name="swap" required defaultValue={512}/></Field>}
      <StorageField key={node} stores={stores(diskContent(vm))} label="磁盘存储"/>
      <Field label="磁盘大小 (GiB)"><input type="number" inputMode="numeric" min="1" defaultValue={vm?64:8} name="size" required/></Field>
      {vm && <Field label="磁盘总线"><select name="bus" key={String(windows)} defaultValue={windows?'sata':'scsi'}>
        <option value="scsi">VirtIO SCSI</option><option value="sata">SATA</option><option value="virtio">VirtIO Block</option>
      </select></Field>}
    </div>
    <div className="panel pad stack">
      <h3>网络</h3>
      <BridgeField node={node}/>
      <Field label="VLAN 标签（可选）"><input name="tag" type="number" inputMode="numeric" min="1" max="4094"/></Field>
      {vm?<Field label="网卡型号"><select name="model" key={String(windows)} defaultValue={windows?'e1000':'virtio'}>
        <option value="virtio">VirtIO</option><option value="e1000">Intel E1000</option><option value="rtl8139">Realtek 8139</option>
      </select></Field>:<>
        <Field label="IPv4"><select value={fixed?'fixed':'dhcp'} onChange={e=>setFixed(e.target.value==='fixed')}>
          <option value="dhcp">DHCP</option><option value="fixed">静态地址</option>
        </select></Field>
        {fixed && <>
          <Field label="IP / CIDR"><input name="ip" required placeholder="192.168.1.20/24" pattern="[0-9.]+/[0-9]+"/></Field>
          <Field label="网关"><input name="gw" placeholder="192.168.1.1" pattern="[0-9.]+"/></Field>
        </>}
      </>}
      <Check name="firewall" checked>网卡防火墙</Check>
    </div>
    <div className="panel pad">
      {vm && <Check name="agent">启用 QEMU Guest Agent</Check>}
      <Check name="onboot">随节点启动</Check>
      <Check name="start">创建后启动</Check>
    </div>
    <Button type="submit" icon={Plus} disabled={loading||!!error||!node} variant="primary">{title}</Button>
  </form>
}

export function Restore({node,volume,type}:{node:string,volume:string,type:Kind}) {
  const {run,back}=useApp()
  const vm=type==='qemu'
  const {stores,error,reload,loading}=useStorage(node)
  const title=vm?'恢复为新虚拟机':'恢复为新容器'
  return <form className="stack" onSubmit={submit(values=>{
    void run({title,detail:volume+'\n'+node+' · '+values.storage+' · '+values.vmid,
      path:nodePath(node)+'/'+type,params:restoreParams(vm,volume,values),after:back})
  })}>
    <Group><Row icon={ArchiveRestore} title={node} sub={volume}/></Group>
    <div className="pad panel stack">
      <NextId/>
      <State error={error} retry={reload} loading={loading}/>
      <StorageField label="目标存储" stores={stores(diskContent(vm))}/>
      <Check name="unique" checked>生成新 MAC 地址</Check>
      <Check name="start">恢复后启动</Check>
      <small>静态 IP 会沿用备份中的配置。若原实例仍在运行，请在接入网络前修改。</small>
    </div>
    <Button type="submit" icon={ArchiveRestore} variant="primary" disabled={loading||!!error}>{title}</Button>
  </form>
}
