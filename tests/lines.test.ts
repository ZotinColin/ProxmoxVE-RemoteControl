import test from 'node:test'
import assert from 'node:assert/strict'
import {lineText,pageSize,selectLine,selectionBounds,startSelection} from '../src/console/lines.ts'

test('entering line mode without a search never defaults to copying the full log',()=>{
  const text=Array.from({length:105},(_,n)=>'记录 '+n).join('\n')
  const range=startSelection(text)
  assert.equal(range.page,2)
  const rows=text.split('\n')
  assert.equal(lineText(rows,range),'')
  const first=selectLine(range,102)
  assert.equal(lineText(rows,first),'记录 102')
  assert.equal(lineText(rows,selectLine(first,102)),'记录 102')
})

test('search selects the correct logical line including the first character or a wrapped wide row',()=>{
  const text='首行\n  🌕 中文符号  \n\n\tend'
  const rows=text.split('\n')
  assert.equal(lineText(rows,startSelection(text,0)),'首行')
  const range=startSelection(text,text.indexOf('中文'))
  assert.equal(lineText(rows,range),'  🌕 中文符号  ')
  assert.equal(lineText(rows,selectLine(range,3)),'  🌕 中文符号  \n\n\tend')
  assert.equal(lineText(rows,selectLine(selectLine(range,3),0)),'首行')
  assert.equal(lineText(rows,selectLine(range,2)),'  🌕 中文符号  \n')
})

test('backward ranges cross pages without leaking row labels or neighboring lines',()=>{
  const rows=Array.from({length:pageSize+3},(_,n)=>'line-'+n)
  const text=rows.join('\n')
  const range=startSelection(text,text.indexOf('line-51'))
  assert.equal(range.page,1)
  const prior=selectLine({...range,page:0},49)
  assert.deepEqual(selectionBounds(prior),{low:49,high:51})
  assert.equal(lineText(rows,prior),'line-49\nline-50\nline-51')
})
