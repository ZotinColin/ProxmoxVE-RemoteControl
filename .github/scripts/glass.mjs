import {writeFile} from 'node:fs/promises'

// Compare rendered pixels in the offline demo. Test backgrounds are temporary
// and never shipped with the Android application.
export async function checkGlass(page,output,capture){
  const nav=page.locator('.app>nav'),bar=page.locator('.app-bar')
  const panes=page.locator('.glass-optic')
  async function sample(el){
    // Give compositor scrolling and SVG image decoding time to reach the screen.
    await page.evaluate(async()=>{
      for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)
    })
    // Element screenshots clip out the very pixels the bevel samples. Render
    // the viewport first, then read the two bars from the completed frame.
    const box=await el.boundingBox()
    const png=await page.screenshot({animations:'disabled'})
    return {box,png:png.toString('base64')}
  }
  async function setSolid(enabled){
    await page.locator('.server-switch').click()
    const toggle=page.getByRole('switch',{name:'降低透明度'})
    await toggle.click()
    if(await toggle.getAttribute('aria-checked')!==String(enabled))throw Error('Unexpected transparency switch state')
    await page.locator('dialog[open] .sheet>header [aria-label="关闭"]').last().click()
    await page.waitForFunction(v=>document.documentElement.classList.contains('solid')===v,enabled)
  }
  async function color(css){
    await page.locator('.app').evaluate((el,value)=>{el.style.background=value},css)
    return sample(nav)
  }
  async function scroll(y){
    await page.locator('.app>main:not([hidden])').evaluate((el,y)=>{el.scrollTop=y},y)
    return sample(bar)
  }
  await page.waitForFunction(()=>document.querySelector('.app>nav')?.style.getPropertyValue('--refraction'))
  if(await panes.count()!==2)throw Error('Expected two optical surfaces')
  const top=await scroll(0),bottom=await scroll(4000)
  await capture?.('scrolled',['phone'])
  await page.locator('.app>main:not([hidden])').evaluate(el=>{el.scrollTop=0})
  const a='#0b72c7',b='#ee5a14'
  const light=await color(a),warm=await color(b)
  const lens=await color('repeating-linear-gradient(116deg,'+a+' 0 32px,'+b+' 32px 64px)')
  const filter=await nav.evaluate(el=>{
    const previous=el.style.getPropertyValue('--refraction')
    el.style.setProperty('--refraction','brightness(1)')
    return previous
  })
  const plain=await sample(nav)
  await nav.evaluate((el,value)=>el.style.setProperty('--refraction',value),filter)
  await color('')
  await setSolid(true)
  if(await panes.count())throw Error('Lower transparency still generated optical maps')
  await capture?.('solid',['phone'])
  const solidA=await color(a),solidB=await color(b)
  await color('')
  await setSolid(false)
  if(capture){
    await page.emulateMedia({reducedMotion:'no-preference'})
    const box=await nav.boundingBox()
    await page.mouse.move(box.x+box.width*.125,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*.57,box.y+box.height/2,{steps:7})
    await page.waitForSelector('nav.tracking')
    await capture('sliding',['phone'])
    await page.mouse.move(box.x+box.width*.57,box.y-24)
    await page.mouse.up()
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForSelector('.app>nav:not(.tracking) button:first-child[aria-current]')
  }

  const {metrics,panels}=await page.evaluate(async frames=>{
    const panels={}
    async function decode({png,box,name}){
      const img=new Image()
      img.src='data:image/png;base64,'+png
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=box.width
      canvas.height=box.height
      const ctx=canvas.getContext('2d')
      if(img.width!==innerWidth*devicePixelRatio)throw Error('Unexpected device scale')
      ctx.drawImage(img,-Math.round(box.x),-Math.round(box.y),innerWidth,innerHeight)
      if(name)panels[name]=canvas.toDataURL().split(',')[1]
      return ctx.getImageData(0,0,canvas.width,canvas.height)
    }
    // Ignore rounded corners outside the glass. Measure the RGB response
    // of the middle and the bevel independently, in 8-bit channel levels.
    function diff(a,b,region){
      const {width:w,height:h}=a
      if(b.width!==w||b.height!==h)throw Error('Surface size changed during the colour probe')
      let sum=0,n=0
      for(let y=0;y<h;y++){
        if(!region(y,h))continue
        for(let x=42;x<w-42;x++){
          const k=(y*w+x)*4
          for(let c=0;c<3;c++)sum+=Math.abs(a.data[k+c]-b.data[k+c])
          n+=3
        }
      }
      return +(sum/n).toFixed(2)
    }
    const [light,warm,solidA,solidB,lens,plain,top,bottom]=await Promise.all(frames.map(decode))
    const centre=(y,h)=>y>h*.35&&y<h*.65
    const metrics={
      transmission:diff(light,warm,centre),opaque:diff(solidA,solidB,centre),
      rim:diff(lens,plain,(y,h)=>y>2&&y<12||y<h-2&&y>h-12),
      centre:diff(lens,plain,centre),scrollEdge:diff(top,bottom,(y,h)=>y>h-8)
    }
    return {metrics,panels}
  },[light,warm,solidA,solidB,{...lens,name:'refracted'},{...plain,name:'diffuse'},
    {...top,name:'header-before'},{...bottom,name:'header-after'}])
  for(const [name,png] of Object.entries(panels)){
    await writeFile(output+'/'+name+'.png',Buffer.from(png,'base64'))
  }
  console.log('Glass probe',output,JSON.stringify(metrics))
  await writeFile(output+'/glass.json',JSON.stringify(metrics,null,2))
  return metrics
}
