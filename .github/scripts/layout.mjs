// Exercise the production assets on the Actions runner, using only the offline demo.
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {checkGlass} from './glass.mjs'

const output='dist/layout'
const sizes={
  compact:[320,568,16],
  narrow:[320,640,20],
  large:[360,740,20],
  phone:[390,844,16],
  landscape:[736,320,16],
  tablet:[1024,768,16],
  keyboard:[740,210,16]
}

// Only compare related controls. The console intentionally covers the underlying page.
// Logs, comparison tables and key strips have their own horizontal scroll regions.
function inspect(){
  const problems=[]
  const active=el=>el&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'
  const all=(query,parent=document)=>Array.from(parent.querySelectorAll(query)).filter(active)
  const first=(query,parent)=>all(query,parent)[0]
  const bounds=el=>el.getBoundingClientRect()
  const title=el=>el===document.documentElement?'document':el.getAttribute('aria-label')||el.className||el.textContent.slice(0,30)
  const w=innerWidth,h=innerHeight
  function check(ok,message){if(!ok)problems.push(message)}
  function inside(el,area){
    const box=bounds(el)
    check(box.x>=area.left-1&&box.right<=area.right+1&&box.y>=area.top-1&&box.bottom<=area.bottom+1,
      String(title(el))+' outside '+[area.left,area.top,area.right,area.bottom]+' at '+[box.left,box.top,box.right,box.bottom])
  }
  function separate(elements){
    for(const [i,a] of elements.entries())for(const b of elements.slice(i+1)){
      const r=bounds(a),s=bounds(b)
      if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>1&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>1){
        problems.push(title(a)+' overlaps '+title(b))
      }
    }
  }
  function noOverflow(el){
    check(el.scrollWidth<=el.clientWidth+2,title(el)+' needs '+el.scrollWidth+'px in '+el.clientWidth+'px')
  }
  const doc=document.documentElement
  const main=first('.app>main'),bar=first('.app-bar'),nav=first('.app>nav')
  const floating=first('.viewer-window.floating')
  const root=all('dialog[open]').at(-1)||first('.viewer-window')||document
  noOverflow(doc)
  if(doc.scrollWidth>doc.clientWidth+2){
    const outside=all('body *').filter(el=>bounds(el).right>doc.clientWidth+2&&!el.closest('.key-row,.compare,.vnc-surface,.tab-sizes'))
    problems.push('right edges '+outside.slice(0,12).map(el=>title(el)+' '+Math.round(bounds(el).right)).join(', '))
    if(nav)problems.push('nav '+[bounds(nav).width,nav.style.getPropertyValue('--lens-x'),getComputedStyle(nav,'::before').transform])
  }
  if(main){
    check(doc.scrollHeight<=h+1,'page scrolls behind the header')
    check(!bar.querySelector('[aria-label="前进"]'),'header forward button')
    const dock=first('.activity-dock')
    separate([bar,nav,dock].filter(Boolean))
    // Content scrolls behind the lens. Buttons at both ends and focus
    // navigation must still land in the strip between the controls.
    const style=getComputedStyle(main),box=bounds(main)
    const head=parseFloat(style.getPropertyValue('--under-top'))
    const foot=parseFloat(style.getPropertyValue('--under-bottom'))
    const bottom=dock||w<860&&nav
    check(box.top+head>=bounds(bar).bottom-1,'unsafe toolbar inset')
    if(bottom)check(box.bottom-foot<=bounds(bottom).top+1,'unsafe bottom inset')
    if(nav&&w>=860)check(box.left>=bounds(nav).right,'rail overlaps content')
    check(parseFloat(style.scrollPaddingTop)>=head&&parseFloat(style.scrollPaddingBottom)>=foot,'focus behind glass')
    if(root===document&&innerWidth<860&&foot){
      const corner=bounds(nav)
      const hit=document.elementFromPoint(corner.left+1,corner.top+1)
      check(!main.contains(hit),'covered row can receive taps through the navigation corner')
    }
    if(main.scrollTop<=1&&root===document){
      const action=first('button:not(:disabled),input,select',main)
      if(action)check(bounds(action).top>=bounds(bar).bottom-1,'first control under toolbar')
    }
    if(bottom&&root===document&&main.scrollTop+main.clientHeight>=main.scrollHeight-1){
      const last=all('button:not(:disabled),input,select',main).at(-1)
      if(last)check(bounds(last).bottom<=bounds(bottom).top+1,'last control under navigation')
    }
  }
  const viewport={left:0,top:0,right:w,bottom:h}
  for(const el of all('.app-bar,.app>main,.app>nav,.activity-dock,dialog[open],.viewer-window,.viewer-window>header,.full-tools'))inside(el,viewport)
  if(h>=195)for(const el of all('dialog[open] .sheet>footer,.monitor-input,.monitor-tools'))inside(el,viewport)
  for(const sheet of all('dialog[open] .sheet')){
    separate(all(':scope>header h2,:scope>header .button,:scope>footer',sheet))
    if(w>=580&&h>=195&&h<=320){
      const body=first('.sheet-body',sheet)
      for(const el of all('.composer textarea,.composer .key-row,.output-search .remote-bar,.output-search pre',sheet))inside(el,bounds(body))
    }
  }
  for(const el of all('.activity-dock .dock-open'))inside(el,bounds(el.closest('.activity-dock')))
  for(const el of all('main,.sheet,.sheet-body,.tabs,.app-bar,.server-switch small,.console-dock,.remote-bar,.guest-quick,.section-head,.actions,.key-grid',root))noOverflow(el)
  for(const group of all('.app-bar,.app>nav,.tabs,.section-head,.actions,.sheet>footer,.guest-quick,.guest-power,.key-grid,.console-dock,.remote-bar',root)){
    separate(Array.from(group.children).filter(el=>active(el)&&!el.matches('.tab-sizes,.glass-optic,.glass-thumb')))
  }
  for(const pane of all('.glass-optic,.glass-thumb')){
    inside(pane,bounds(pane.parentElement))
    check(getComputedStyle(pane).pointerEvents==='none','material intercepts taps')
  }
  const idleLens=document.querySelector('nav:not(.tracking) .glass-thumb')
  if(idleLens)check(getComputedStyle(idleLens,'::before').content==='none','idle lens still refracts the selected icon')
  for(const el of all('.tabs button,.button,.remote-key,.dock-button span,.guest-progress button,.app>nav button',root)){
    noOverflow(el)
    if(el.matches('.tabs button,.guest-progress button,.app>nav button')){
      for(const node of el.childNodes)if(node.nodeType===Node.TEXT_NODE&&node.textContent.trim()){
        const range=document.createRange()
        range.selectNodeContents(node)
        check(range.getBoundingClientRect().height<parseFloat(getComputedStyle(el).lineHeight)*1.5,'wrapped label '+el.textContent)
      }
    }
  }
  for(const el of all('.viewer-window.floating .screen,.viewer-window.floating .console-dock,dialog .sheet-body')){
    check(parseFloat(getComputedStyle(el).borderTopLeftRadius)===0,'second rounded frame on '+title(el))
  }
  for(const item of all('.capacity',root)){
    check(item.getClientRects().length===1&&bounds(item).width<=item.parentElement.clientWidth+1,'split unit '+item.textContent)
  }
  const slots=all('.key-layout [aria-label="快捷键位置"] button',root)
  if(slots.length)check(new Set(slots.map(el=>el.offsetTop)).size===2,'shortcut positions should occupy two rows')
  if(floating){
    const box=bounds(floating)
    for(const el of all(':scope>header,.console-dock,.screen,.remote-controls',floating))inside(el,box)
    const surface=first('.vnc-surface',floating)
    if(surface)inside(first('canvas',surface),bounds(surface))
  }
  const dock=first('.console-dock')
  if(dock){
    const controls=all('.dock-button,.full-tools button')
    separate(controls)
    for(const el of controls)inside(el,viewport)
    const surface=first('.console .screen')
    if(surface)check(bounds(surface).height>=42,'no space left for remote screen')
  }
  return problems
}

await mkdir(output,{recursive:true})
const report=[]
const server=await preview({preview:{host:'127.0.0.1',port:4173}})
let browser
try {
  browser=await chromium.launch({channel:'chrome',headless:true})
  const phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',reducedMotion:'reduce'}
  const page=await browser.newPage(phone)
  page.setDefaultTimeout(8000)
  const button=name=>page.getByRole('button',{name,exact:true}).last()
  const show=selector=>page.locator(selector).first().waitFor({state:'visible'})
  const close=()=>page.locator('dialog[open] .sheet>header [aria-label="关闭"]').last().click()
  const go=i=>page.locator('.app>nav button').nth(i).click()
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  async function size(name){
    const [width,height,font]=sizes[name]
    await page.setViewportSize({width,height})
    await page.evaluate(font=>{ document.documentElement.style.fontSize=font+'px' },font)
    await page.evaluate(async()=>{
      await document.fonts.ready
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)
    })
  }
  async function capture(stage,profiles=['compact','large','landscape','tablet','phone']){
    for(const name of profiles){
      await size(name)
      const id=stage+'-'+name
      const problems=await page.evaluate(inspect)
      problems.push(...issues.splice(0))
      report.push({id,problems})
      if(problems.length)console.log('Layout issue',id,problems.join(' / '))
      await page.screenshot({path:output+'/'+id+'.png',animations:'disabled'})
    }
    if(profiles.at(-1)!=='phone')await size('phone')
  }
  await page.goto(server.resolvedUrls.local[0])
  await show('.demo-link')
  await capture('login',['compact','narrow','large','phone'])
  await page.locator('.demo-link').click()
  const openwrt=page.locator('.overview .resource').filter({hasText:'OpenWrt'})
  await openwrt.waitFor()
  await capture('home')
  function recordGlass(id,material){
    const problems=[]
    if(material.transmission<20||material.opaque>1)problems.push('background transmission or solid fallback')
    if(material.rim<=Math.max(1,material.centre)||material.centre>5)problems.push('refraction should stay near the rim')
    if(material.headerFlow<3||material.transition<45||material.navFlow<.5)problems.push('list not visible through the middle of the glass')
    if(material.solidFlow>.5)problems.push('solid mode shows underlying content')
    if(problems.length)console.log('Layout issue',id,problems)
    report.push({id,problems})
  }
  recordGlass('glass',await checkGlass(page,output,capture))
  for(const deviceScaleFactor of [2,3]){
    const id='glass-'+deviceScaleFactor+'x',folder=output+'/'+id
    const dense=await browser.newPage({...phone,deviceScaleFactor})
    dense.setDefaultTimeout(8000)
    await mkdir(folder,{recursive:true})
    await dense.goto(server.resolvedUrls.local[0])
    await dense.locator('.demo-link').click()
    await dense.locator('.overview .resource').first().waitFor()
    recordGlass(id,await checkGlass(dense,folder))
    await dense.close()
  }
  await page.locator('.overview .node-link').first().click()
  await show('.app>.details .metrics-panel')
  await capture('node',['compact','large','tablet'])
  await button('返回').click()
  await page.locator('.server-switch').click()
  await show('dialog[open]')
  await capture('preferences',['compact','large','landscape','tablet'])
  await close()
  await button('创建').click()
  await page.locator('dialog .row').first().click()
  await show('.guest-progress')
  await capture('create')
  await button('返回').click()
  await go(1)
  await show('.inventory-item')
  await capture('inventory')
  await button('筛选').click()
  await show('dialog[open] select')
  await capture('filter',['narrow','landscape'])
  await close()
  await page.locator('.inventory-item .row').filter({hasText:'local'}).first().click()
  await show('.storage-sort')
  await capture('storage',['compact','narrow','landscape'])
  await button('返回').click()
  await button('横向比较').click()
  await show('.compare')
  await capture('table',['compact','large','tablet'])
  await go(2)
  await show('[aria-label="搜索任务"]')
  await capture('tasks',['compact','large','phone'])
  await page.locator('[aria-label="任务节点"]').selectOption('pve-01')
  await button('筛选任务').click()
  await show('dialog[open] input[type=date]')
  await capture('dates',['narrow','large','landscape'])
  await close()
  await go(3)
  await show('main:not([hidden]) .row')
  await capture('manage',['compact','large','phone'])
  await page.locator('main:not([hidden]) .row').filter({hasText:'存储配置'}).click()
  await page.locator('main:not([hidden]) button').filter({hasText:'SAN 与共享 LVM'}).first().click()
  await show('dialog[open] .tabs')
  await capture('san',['compact','landscape','large'])
  await close()
  await button('返回').click()
  await go(0)
  await openwrt.click()
  await show('.guest-quick')
  await capture('guest',['compact','narrow','large','landscape','tablet','phone'])
  await button('更多电源选项').click()
  await show('dialog[open] .row')
  await capture('power',['narrow','landscape'])
  await close()
  // Reproduce noVNC #2034 before importing the real production RFB chunk.
  // Android advertises H.264, then the decoder never resolves flush().
  await page.evaluate(()=>{
    window.VideoDecoder=class {
      static async isConfigSupported(){return {supported:true}}
      configure(){}
      decode(){}
      flush(){window.stalledH264=true;return new Promise(()=>{})}
    }
    window.EncodedVideoChunk??=class {}
  })
  await page.locator('.guest-quick .primary').click()
  await show('.vnc-surface canvas')
  await show('.console-dock')
  await page.waitForFunction(()=>{
    const canvas=document.querySelector('.vnc-surface canvas')
    if(!window.stalledH264||canvas?.width!==768||canvas.height!==480)return false
    const [r,g,b]=canvas.getContext('2d').getImageData(108,187,1,1).data
    return r>230&&g>115&&g<180&&b<120
  })
  console.log('noVNC first frame OK with a stalled H.264 decoder')
  await capture('desktop')
  await button('全屏').click()
  await button('展开会话工具').click()
  await capture('immersive',['compact','large','landscape','keyboard'])
  await button('退出全屏').click()
  await page.locator('.console-dock [aria-label^="画面缩放"]').click()
  await page.locator('dialog .row').filter({hasText:'原始尺寸'}).click()
  await button('悬浮窗口').click()
  await show('.drag-handle')
  await capture('floating',['compact','narrow','large','landscape','tablet','phone'])
  const grip=await page.locator('.drag-handle').boundingBox()
  await page.mouse.move(grip.x+12,grip.y+12)
  await page.mouse.down()
  await page.mouse.move(389,843,{steps:4})
  await page.mouse.up()
  await capture('dragged',['phone','compact','keyboard'])
  await button('收起').click()
  await capture('minimized',['landscape','compact'])
  await button('展开').click()
  await button('返回全屏会话').click()
  await show('[aria-label="画面缩放 · 100%"]')
  await page.locator('.session-title').click()
  await page.locator('dialog .row').filter({hasText:'串口终端'}).click()
  await show('.xterm-screen')
  await capture('terminal',['compact','narrow','large','landscape','keyboard'])
  await button('悬浮窗口').click()
  await show('.drag-handle')
  await capture('shellfloat',['narrow','landscape','keyboard'])
  await button('返回全屏会话').click()
  await button('终端设置').click()
  await button('自定快捷键栏').click()
  await show('.key-layout')
  await capture('keymap',['compact','narrow','landscape'])
  await close()
  await close()
  await button('编辑命令').click()
  await show('.composer')
  await capture('composer',['compact','large','landscape','keyboard'])
  await close()
  await button('回看输出').click()
  await capture('output',['compact','large','landscape','keyboard'])
  await page.locator('.output-search input').fill('HomeLab')
  await show('.output-search mark')
  await capture('match',['keyboard','narrow'])
  await button('选择匹配行').click()
  await show('.line-choices')
  await capture('lines',['compact','narrow','landscape'])
  await close()
  await page.locator('.session-title').click()
  await page.locator('dialog .row').filter({hasText:'QEMU 命令行'}).click()
  await show('.monitor-tools')
  await capture('monitor',['compact','large','landscape','keyboard'])
  await button('断开并返回').click()
  await button('返回').click()
  await openwrt.waitFor()
  await capture('back',['compact'])
  const scrollTop=()=>page.locator('.overview').evaluate(el=>el.closest('main').scrollTop)
  const previous=await scrollTop()
  await page.keyboard.press('Alt+ArrowRight')
  await show('.guest-quick')
  await page.keyboard.press('Alt+ArrowLeft')
  await openwrt.waitFor()
  if(Math.abs((await scrollTop())-previous)>1)throw Error('Lost scroll position after navigation')
  // A second run also exercises a persisted log drawer, longer English labels and dark surfaces.
  await page.evaluate(()=>{
    localStorage.setItem('log.height','300')
    localStorage.setItem('login-language','"en"')
    localStorage.setItem('theme','"dark"')
    localStorage.setItem('nav.width','140')
  })
  await page.reload()
  await page.locator('.demo-link').click()
  await show('.activity-dock')
  await openwrt.waitFor()
  await capture('logs',['compact','narrow','large','landscape','tablet','phone'])
  await size('landscape')
  await page.locator('.activity-dock .dock-open').click()
  await show('dialog[open] [aria-label="搜索任务"]')
  await capture('logsheet',['landscape','narrow'])
  await close()
  await button('收起日志').click()
  await openwrt.click()
  await show('.guest-quick')
  await capture('english',['compact','large','tablet'])
  await writeFile(output+'/report.json',JSON.stringify(report,null,2))
  const failures=report.filter(row=>row.problems.length)
  console.log('Layout checks',report.length-failures.length,'/',report.length)
  if(failures.length)throw Error('Layout regressions: '+failures.map(row=>row.id).join(', '))
} finally {
  await browser?.close()
  await server.close()
}
