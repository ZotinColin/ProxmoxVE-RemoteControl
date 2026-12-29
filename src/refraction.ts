// The two channels encode where the compositor looks in the live backdrop.
// This field depends only on the outline and never contains application pixels.
export const scale=64

export function lensMap(width:number,height:number,radius:number,maxBevel=22){
  const sample=Math.min(1,512/Math.max(width,height))
  const cols=Math.max(1,Math.round(width*sample)),rows=Math.max(1,Math.round(height*sample))
  const data=new Uint8ClampedArray(cols*rows*4)
  const r=Math.min(width/2,height/2,radius)
  const bevel=Math.min(maxBevel,r*.74)

  // Trace a cross-section once. A round crown transitions smoothly to a
  // flat centre. Every side, including the ends, samples INWARD.
  const shifts=new Float32Array(256)
  for(let i=0;i<shifts.length;i++){
    const slope=(1-i/255)**1.35
    const thickness=bevel*(1.27+.44*Math.sqrt(1-slope*slope))
    shifts[i]=Math.min(31,thickness*Math.tan(Math.asin(slope)-Math.asin(slope/1.48)))
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i+.5)*width/cols-width/2,y=(j+.5)*height/rows-height/2
    const dx=Math.abs(x)-width/2+r,dy=Math.abs(y)-height/2+r
    const nx=Math.max(0,dx),ny=Math.max(0,dy)
    const len=Math.hypot(nx,ny)
    const depth=r-(len+Math.min(0,Math.max(dx,dy)))
    const at=(j*cols+i)*4
    data[at]=data[at+1]=128
    data[at+3]=255
    if(!len||depth>=bevel||depth< -1)continue
    const bend=shifts[Math.round(Math.max(0,depth)*255/bevel)]
    // Bias the normal slightly towards the optical axis so long straight
    // edges compress a passing line even before it reaches a curved end.
    const u=Math.sign(x)*nx/len+.23*x/(width/2)
    const v=Math.sign(y)*ny/len+.23*y/(height/2)
    const distance=bend*255/(scale*Math.hypot(u,v))
    data[at]=127.5-u*distance
    data[at+1]=127.5-v*distance
  }
  return {cols,rows,data}
}
