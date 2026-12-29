import test from 'node:test'
import assert from 'node:assert/strict'
import {terminalFrame} from '../src/model.ts'
import {binaryInput,horizontalAction,moveCaret,prepareCommand,searchText,terminalKey,TerminalHandshake,transcript} from '../src/console/terminal.ts'
import {practiceShell} from '../src/console/practiceShell.ts'
import type {Channel} from '../src/console/channel.ts'

test('termproxy accepts fragmented OK, preserves the banner and rejects a failed login',()=>{
  const auth=new TerminalHandshake()
  assert.equal(auth.receive(new Uint8Array()),undefined)
  assert.equal(auth.receive(Uint8Array.of(79)),undefined)
  assert.deepEqual(auth.receive(Uint8Array.of(75,0,65)),Uint8Array.of(0,65))
  assert.deepEqual(new TerminalHandshake().receive(Uint8Array.of(79,75)),new Uint8Array())
  assert.throws(()=>new TerminalHandshake().receive(Uint8Array.of(69,82)))
  assert.equal(terminalFrame('中🌐\r'),'0:8:中🌐\r')
})
test('mouse bytes keep their coordinates, only live unscrolled text can generate cursor steps',()=>{
  assert.deepEqual([...binaryInput('\x1b[M \x9f\xff')],[48,58,54,58,27,91,77,32,159,255])
  assert.equal(horizontalAction(false,true,false,true),'cursor')
  assert.equal(horizontalAction(true,true,false,true),'pan')
  assert.equal(horizontalAction(false,false,false,true),'none')
  assert.equal(horizontalAction(false,true,true,true),'none')
  assert.equal(horizontalAction(false,true,false,false),'none')
})
test('keypad respects cursor mode, escape sequences, control and alt',()=>{
  assert.equal(terminalKey('↑'),'\x1b[A')
  assert.equal(terminalKey('↑',{},true),'\x1bOA')
  assert.equal(terminalKey('←',{Ctrl:true},true),'\x1b[1;5D')
  assert.equal(terminalKey('F4'),'\x1bOS')
  assert.equal(terminalKey('F12',{Shift:true}),'\x1b[24;2~')
  assert.equal(terminalKey('Tab',{Shift:true}),'\x1b[Z')
  assert.equal(terminalKey('c',{Ctrl:true}),'\x03')
  assert.equal(terminalKey('空格',{Ctrl:true}),'\0')
  assert.equal(terminalKey('退格'),'\x7f')
  assert.equal(terminalKey('退格',{},false,true),'\b')
  assert.equal(terminalKey('b',{Alt:true}),'\x1bb')
  assert.equal(terminalKey('3',{Shift:true}),'#')
  assert.equal(terminalKey('\\',{Shift:true}),'|')
})
test('local cursor handles selection edges, emoji and combining characters as single steps',()=>{
  const s='中👩‍💻e\u0301'
  assert.equal(moveCaret(s,0,0,true),0)
  assert.equal(moveCaret(s,0,0,false),1)
  assert.equal(moveCaret(s,1,1,false),6)
  assert.equal(moveCaret(s,6,6,true),1)
  assert.equal(moveCaret(s,8,8,true),6)
  assert.equal(moveCaret(s,8,8,false),8)
  assert.equal(moveCaret(s,1,8,true),1)
  assert.equal(moveCaret(s,1,8,false),8)
})
test('command editor strips trailing Enter and pasted control sequences; tabs still require review',()=>{
  assert.deepEqual(prepareCommand('pwd\r\n\n'),{value:'pwd',removed:false,trimmed:true,lines:1,multiple:false})
  assert.deepEqual(prepareCommand('one\u0000\r\ntwo\x1b[201~'),{value:'one\ntwo[201~',removed:true,trimmed:false,lines:2,multiple:true})
  assert.equal(prepareCommand('ls\t').multiple,true)
  assert.equal(prepareCommand('\r').value,'')
})
test('line wraps are not hard breaks, search offsets work with Unicode and special characters',()=>{
  const lines=['abc ','def  ','中文 ','     ']
  const text=transcript({length:4,getLine:n=>n>=4?undefined:{isWrapped:n===1,translateToString:trim=>trim?lines[n].trimEnd():lines[n]}})
  assert.equal(text,'abc def\n中文')
  assert.deepEqual(searchText(text,'c DE',false),[2])
  assert.deepEqual(searchText(text,'c DE',true),[])
  assert.deepEqual(searchText('İ*[a].*[A].','*[a].',false),[1,6])
  assert.deepEqual(searchText('A{1} a{1}','a{1}',false),[0,5])
  assert.deepEqual(searchText('x','',true),[])
})
test('offline shell round trips the same bracketed paste frame, requires explicit Enter and handles Ctrl+C',async()=>{
  let send:(bytes:Uint8Array)=>void=()=>{},output=''
  const encoder=new TextEncoder()
  const socket={simulate(fn:typeof send){send=fn},push(bytes:Uint8Array){output+=new TextDecoder().decode(bytes)}} as Channel
  practiceShell(socket,()=>{})
  send(encoder.encode('demo:offline\n'))
  send(encoder.encode(terminalFrame('\x1b[200~pwd\x1b[201~')))
  await Promise.resolve()
  assert.match(output,/^OK/)
  assert.doesNotMatch(output,/\/home\/demo/)
  send(encoder.encode(terminalFrame('\r')))
  send(encoder.encode(terminalFrame('\x03')))
  await Promise.resolve()
  assert.match(output,/\/home\/demo/)
  assert.match(output,/\^C/)
})
