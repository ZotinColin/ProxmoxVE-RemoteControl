import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseViewer,viewerFile} from '../src/consoleModel.ts'
test('viewer preferences fall back to available transports',()=>{
  assert.equal(chooseViewer('',true,false,false),'html5')
  assert.equal(chooseViewer('',false,true,true),'xtermjs')
  assert.equal(chooseViewer('vv',true,true,false),'xtermjs')
  assert.equal(chooseViewer('xtermjs',true,false,true),'vv')
  assert.equal(chooseViewer('html5',true,true,true),'html5')
})
test('SPICE files contain one property per line and preserve escaped PEM newlines',()=>{
  assert.throws(()=>viewerFile({}))
  const result=viewerFile({type:'spice',host:'test',password:'sample',ca:'line1\nline2'})
  assert.ok(result.startsWith('[virt-viewer]\ntype=spice'))
  assert.ok(result.endsWith('ca=line1\\nline2\n'))
})
