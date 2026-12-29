import {test} from 'node:test'
import assert from 'node:assert/strict'
import {changesText,coordinates,domainParams,keyArchitecture,majorReleases,networkParams,networkSource,nodeDomains,suggestIface,
  validAddress,validateIface,validIp,validVids,versionReport,vlanInfo} from '../src/infra/nodeConfig.ts'

test('node location recognizes map URLs and rejects invalid ranges',()=>{
  for(const input of ['https://www.openstreetmap.org/#map=12/22.3/114.2',
    'https://www.openstreetmap.org/?mlat=22.3&mlon=114.2',
    'https://maps.google.com/maps?q=22.3%2C114.2',
    'https://www.google.com/maps/@22.3,114.2,8z','22.3, 114.2']){
    assert.deepEqual(coordinates(input),['22.3','114.2'])
  }
  assert.deepEqual(coordinates('-12; -120.5'),['-12','-120.5'])
  assert.equal(coordinates('93.0, 179'),undefined)
  assert.equal(coordinates('22.2,181'),undefined)
})

test('validate dual-stack host and prefix fields independently',()=>{
  assert.ok(validIp('::ffff:127.0.0.1'))
  assert.ok(validIp('fe80::11:22:33:44',6))
  assert.ok(validAddress('2001:db8::/128',6))
  assert.ok(validAddress('10.0.0.1/24',4))
  for(const bad of ['128.256.0.1','host.local','0.0.0','1.2.3.4/16','1::2::3','::1:','fe80::1%eth0']){
    assert.ok(!validIp(bad))
  }
  assert.ok(!validAddress('::1/129',6))
  assert.ok(!validAddress('10.0.0.1/33',4))
  assert.ok(!validAddress('fe80::1/64',4))
})

test('network naming, VLAN inference and VLAN intervals follow the selected interface type',()=>{
  assert.equal(suggestIface('OVSBridge',['vmbr0','vmbr2']),'vmbr1')
  assert.equal(suggestIface('bond',['bond0','bond1']),'bond2')
  assert.ok(validateIface('OVSBond','bond1'))
  assert.ok(!validateIface('bond','bond12345'))
  assert.ok(!validateIface('bridge','overtensize'))
  assert.deepEqual(vlanInfo('bond1.144'),{device:'bond1',tag:'144'})
  assert.equal(vlanInfo('vlan222').tag,'222')
  assert.ok(validVids('2 4 100-4094'))
  for(const input of ['1','2-4095','20-10','4-','2 x'])assert.ok(!validVids(input))
})

test('network PUT preserves both address families and only clears explicitly removed properties',()=>{
  const source=networkSource({iface:'vmbr0',type:'bridge',address:'10.0.0.3',netmask:'255.255.254.0',cidr6:'2001:db8::1/64',gateway:'10.0.0.1',autostart:'1'})
  const keys=['cidr','cidr6','gateway','autostart','comments']
  assert.deepEqual(networkParams(source,{...source,comments:'new'},keys),{
    type:'bridge',cidr:'10.0.0.3/23',cidr6:'2001:db8::1/64',comments:'new'
  })
  assert.deepEqual(networkParams(source,{...source,cidr:'',gateway:''},keys),{
    type:'bridge',cidr6:'2001:db8::1/64',delete:'cidr,gateway'
  })
})

test('ACME migrates independent challenges and DNS slots together with the config digest',()=>{
  const config={digest:'digest',acme:'account=first,domains=a.test;b.test',acmedomain1:'c.test,plugin=cloud,alias=other.test'}
  const {domains,account}=nodeDomains(config)
  assert.equal(account,'first')
  assert.equal(domains[2].alias,'other.test')
  assert.deepEqual(domainParams(config,'new',[domains[1],{...domains[2],plugin:'standalone'},{...domains[0],plugin:'dns'}]),{
    digest:'digest',acme:'account=new,domains=b.test;c.test',acmedomain0:'a.test,plugin=dns',delete:'acmedomain1'
  })
  assert.throws(()=>domainParams(config,'new',Array.from({length:6},(_,i)=>({domain:i+'.test',plugin:'dns'}))))
})

test('APT major release filters strip epochs and exports include architecture and running version',()=>{
  const changes=[
    {package:'ceph-base',arch:'arm64','old-version':'1:19.2','new-version':'1:20.1',action:'upgrade'},
    {package:'base-files','old-version':'12.4','new-version':'12.5',action:'upgrade'},
    {package:'other','old-version':'3','new-version':'4',action:'upgrade'}
  ]
  assert.deepEqual(majorReleases(changes),['Ceph 19 → 20'])
  assert.match(changesText(changes),/ceph-base:arm64 1:19.2 -> 1:20.1 \(upgrade\)/)
  assert.match(versionReport([{Package:'pve-manager',OldVersion:'9',CurrentState:'Installed',ManagerVersion:'9.1'}]),/running version: 9.1/)
})

test('recognize ARM subscription key marker on known architectures',()=>{
  assert.equal(keyArchitecture('pve2s-arm-0123abcdef'),'arm64')
  assert.equal(keyArchitecture('pve2s-0123abcdef'),'amd64')
})
