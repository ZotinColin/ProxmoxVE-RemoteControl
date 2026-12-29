import {mkdir,writeFile} from 'node:fs/promises'

// Optional CI recording. Every frame comes from the running demo, including
// the actual compositor, pointer capture and CSS release animation.
async function recordMotion(page,nav) {
  const dir='dist/glass-frames'
  await mkdir(dir,{recursive:true})
  let frame=0
  const snap=()=>page.screenshot({path:dir+'/'+String(frame++).padStart(3,'0')+'.png'})
  await page.emulateMedia({reducedMotion:'no-preference'})
  const main=page.locator('.app>main:not([hidden])')
  for(let i=0;i<=50;i++){
    await main.evaluate((el,i)=>{el.scrollTop=264*(1-Math.cos(Math.PI*i/25))},i)
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    await snap()
  }
  const box=await nav.boundingBox()
  const move=(x,y=.5)=>page.mouse.move(box.x+box.width*x,box.y+box.height*y)
  await move(.125)
  await page.mouse.down()
  for(let i=1;i<=23;i++){
    await move(.125+.745*Math.sin(i*Math.PI/30))
    await snap()
  }
  await move(.55,-.2)
  await page.mouse.up()
  for(let i=0;i<7;i++)await snap()
  await page.emulateMedia({reducedMotion:'reduce'})
}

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
    // Isolate the synthetic background only for the optical bench. The
    // motion probes above and below use unmodified application content.
    await page.locator('.app').evaluate((el,value)=>{
      el.style.background=value
      el.querySelector('main').style.visibility=value?'hidden':''
    },css)
    return sample(nav)
  }
  async function scroll(y){
    await page.locator('.app>main:not([hidden])').evaluate((el,y)=>{el.scrollTop=y},y)
    return sample(bar)
  }
  await page.waitForFunction(()=>document.querySelector('.app>nav')?.style.getPropertyValue('--refraction'))
  if(await panes.count()!==2)throw Error('Expected two optical surfaces')
  const top=await scroll(0),navTop=await sample(nav)
  const chart=await scroll(204)
  await capture?.('chart',['phone'])
  const bottom=await scroll(4000),navBottom=await sample(nav)
  await capture?.('scrolled',['phone'])
  await scroll(0)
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
  const flatTop=await scroll(0),flatBottom=await scroll(4000)
  await scroll(0)
  const solidA=await color(a),solidB=await color(b)
  await color('')
  await setSolid(false)
  let moving,stationary
  if(capture){
    await page.emulateMedia({reducedMotion:'no-preference'})
    const box=await nav.boundingBox()
    await page.mouse.move(box.x+box.width*.125,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*.49,box.y+box.height/2,{steps:7})
    await page.waitForSelector('nav.tracking .glass-thumb')
    await page.waitForFunction(()=>document.querySelector('.app>nav')?.style.getPropertyValue('--thumb-refraction'))
    await page.waitForTimeout(240)
    moving=await sample(nav)
    const thumb=await nav.evaluate(el=>{
      const previous=el.style.getPropertyValue('--thumb-refraction')
      el.style.setProperty('--thumb-refraction','brightness(1)')
      return previous
    })
    stationary=await sample(nav)
    await nav.evaluate((el,v)=>el.style.setProperty('--thumb-refraction',v),thumb)
    await page.mouse.move(box.x+box.width*.61,box.y+box.height/2,{steps:3})
    await capture('sliding',['phone'])
    await page.mouse.move(box.x+box.width*.57,box.y-24)
    await page.mouse.up()
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForSelector('.app>nav:not(.tracking) button:first-child[aria-current]')
    if(process.env.GLASS_RECORD)await recordMotion(page,nav)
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
    function diff(a,b,region,start=42){
      const {width:w,height:h}=a
      if(b.width!==w||b.height!==h)throw Error('Surface size changed during the colour probe')
      let sum=0,n=0
      for(let y=0;y<h;y++){
        if(!region(y,h))continue
        for(let x=start;x<w-42;x++){
          const k=(y*w+x)*4
          for(let c=0;c<3;c++)sum+=Math.abs(a.data[k+c]-b.data[k+c])
          n+=3
        }
      }
      return +(sum/n).toFixed(2)
    }
    const [light,warm,solidA,solidB,lens,plain,top,bottom,chart,navTop,navBottom,flatTop,flatBottom,moving,stationary]=await Promise.all(frames.map(decode))
    const centre=(y,h)=>y>h*.35&&y<h*.65
    const metrics={
      transmission:diff(light,warm,centre),opaque:diff(solidA,solidB,centre),
      rim:diff(lens,plain,(y,h)=>y>2&&y<12||y<h-2&&y>h-12),
      centre:diff(lens,plain,centre),headerFlow:diff(top,chart,centre),
      transition:diff(chart,bottom,centre),navFlow:diff(navTop,navBottom,centre),
      solidFlow:diff(flatTop,flatBottom,centre,Math.ceil(flatTop.width*.55))
    }
    if(moving)metrics.thumb=diff(moving,stationary,()=>true)
    return {metrics,panels}
  },[light,warm,solidA,solidB,{...lens,name:'refracted'},{...plain,name:'diffuse'},
    {...top,name:'header-before'},{...bottom,name:'header-after'},{...chart,name:'header-chart'},
    {...navTop,name:'nav-before'},{...navBottom,name:'nav-after'},flatTop,flatBottom,
    ...(moving?[{...moving,name:'thumb'},{...stationary,name:'thumb-plain'}]:[])])
  for(const [name,png] of Object.entries(panels)){
    await writeFile(output+'/'+name+'.png',Buffer.from(png,'base64'))
  }
  console.log('Glass probe',output,JSON.stringify(metrics))
  await writeFile(output+'/glass.json',JSON.stringify(metrics,null,2))
  return metrics
}
