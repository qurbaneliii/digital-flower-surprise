import { blooms, ease, randomFrom } from './timeline'

export function createFallback(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  let width = 1, height = 1, ratio = 1
  const random = randomFrom(1327)
  const dots = Array.from({ length: 130 }, () => [random(), random(), random()])

  function gradient(x0: number, y0: number, x1: number, y1: number, colors: string[]) {
    const fill = ctx.createLinearGradient(x0,y0,x1,y1)
    colors.forEach((color,index) => fill.addColorStop(index/(colors.length-1),color))
    return fill
  }

  function rounded(x: number, y: number, w: number, h: number, r: number, fill: CanvasGradient | string) {
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fillStyle = fill
    ctx.fill()
  }

  function box(time: number, reveal: number, hover: number, reduced: boolean) {
    ctx.save()
    const open = ease(.22,1.40,reveal)
    ctx.globalAlpha = 1 - ease(1.17,2.56,reveal)
    ctx.translate(0,(reduced ? 0 : Math.sin(time*1.65)*.05) + open*.19)
    ctx.scale(1+hover*.04,1+hover*.04)
    const gold = gradient(-.70,.10,.71,.43,['#a8520b','#ffdc75','#b2640c','#ffbf38'])
    rounded(-1,-.04,2,1.12,.19,gradient(-1,.3,1,1,['#5f0a15','#d7202d','#a60e19','#570912']))
    rounded(-.20,.04,.40,1.03,.04,gold)
    ctx.translate(0,-open*.67)
    ctx.rotate(open*-.34)
    rounded(-1.08,-.44,2.16,.59,.16,gradient(-1,.14,.91,-.39,['#ad1016','#e93532','#ff6d59','#ad111e']))
    rounded(-.22,-.44,.44,.57,.04,gold)
    ctx.lineWidth = .16
    ctx.strokeStyle = gold
    for (const sign of [-1,1]) {
      ctx.beginPath()
      ctx.moveTo(0,-.45)
      ctx.bezierCurveTo(.20*sign,-.65,.68*sign,-1.14,.75*sign,-.82)
      ctx.bezierCurveTo(.88*sign,-.57,.45*sign,-.38,0,-.45)
      ctx.stroke()
    }
    rounded(-.18,-.61,.36,.29,.09,gold)
    ctx.restore()
  }

  function leaf(x: number, y: number, angle: number, size: number, growth: number) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.scale(growth*size,growth*size)
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.bezierCurveTo(.16,-.20,.34,-.58,.24,-1.04)
    ctx.bezierCurveTo(.13,-.77,-.18,-.36,0,0)
    ctx.fillStyle = gradient(-.13,-.34,.27,-.39,['#152c19','#4c742e','#192e17'])
    ctx.fill()
    ctx.restore()
  }

  function flower(time: number, reveal: number, reduced: boolean) {
    const growth = ease(1.53,3.46,reveal)
    ctx.save()
    ctx.rotate(reduced ? 0 : Math.sin(time*.84)*.012)
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#395924'
    ctx.lineWidth = .045
    ctx.beginPath()
    ctx.moveTo(.05,2.43)
    ctx.bezierCurveTo(.22,2.4-growth*1.35,.09,2.43-growth*3.5,.28,2.43-growth*4.64)
    ctx.stroke()
    const leaves = [[.12,1.93,.51,.99],[.20,1.45,-.92,.90],[.21,1.0,.93,1.06],[.25,.53,-1.17,.91],[.24,.18,1.0,.79],[.17,-.73,-.62,.64]]
    leaves.forEach(([x,y,a,s],i) => leaf(x,y,a,s,ease(2.19+i*.08,3.44+i*.08,reveal)))
    leaf(.28,-1.92,.20,.65,ease(2.82,4,reveal))

    for (const [i,b] of blooms.entries()) {
      const start = 2.25+i*.23
      const branch = ease(start,3.43+i*.22,reveal)
      if (!branch) continue
      const y = -b.y
      ctx.beginPath()
      ctx.moveTo(.20,y+.82)
      ctx.quadraticCurveTo(.35+(b.x-.35)*branch,y+.65*(1-branch),.20+(b.x-.20)*branch,y+.82*(1-branch))
      ctx.stroke()
      const bloom = ease(start+.40,start+2.49,reveal)
      if (!bloom) continue
      ctx.save()
      ctx.translate(b.x,y)
      ctx.rotate(-b.rz)
      ctx.scale(b.size*bloom,b.size*bloom*(i===2?.74:1))
      for (let k = 0;k<6;k++) {
        ctx.save()
        ctx.rotate(k*Math.PI/3+Math.sin(k*14+i)*.13+(reduced?0:Math.sin(time+k)*.023))
        const stretch = ease(0,.85,bloom+k*.035)
        ctx.scale(.30+.70*stretch,.32+.68*stretch)
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.bezierCurveTo(-.20,-.22,-.44,-.72,-.16,-.91)
        ctx.bezierCurveTo(-.05,-1.05,.14,-1.11,.12,-.96)
        ctx.bezierCurveTo(.50,-.73,.23,-.24,0,0)
        ctx.fillStyle = gradient(0,0,-.11,-1.02,['#a5a344','#7c1739','#e92a62','#ff9eb5'])
        ctx.fill()
        ctx.strokeStyle='#f5abc4aa'
        ctx.lineWidth=.012
        ctx.stroke()
        ctx.save()
        ctx.clip()
        ctx.fillStyle='#3b0a25aa'
        for (const [x,y,s] of dots) {
          ctx.beginPath()
          ctx.ellipse((x-.5)*.66,-.16-y*.71,.006+s*.009,.004+s*.006,1,0,Math.PI*2)
          ctx.fill()
        }
        ctx.restore()
        ctx.strokeStyle='#f7b8cf35'
        ctx.lineWidth=.008
        for (let j=0;j<9;j++) {
          const drift = reduced ? 0 : Math.sin(time+j)*.014
          ctx.beginPath()
          ctx.moveTo(j*.024-.08,-.89+drift)
          ctx.lineTo(j*.035+.025,-1.10)
          ctx.stroke()
        }
        ctx.restore()
      }
      ctx.strokeStyle='#e7b839'
      ctx.lineWidth=.018
      ctx.fillStyle='#e78c20'
      for (let k=0;k<6;k++) {
        const x=Math.sin(k*1.04+.30)*.34
        const y=Math.cos(k*1.04+.30)*.32+.11
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.quadraticCurveTo(x*.35,y*.60,x,y)
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(x,y,.031,.056,k*.80,0,Math.PI*2)
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.restore()
  }

  return {
    size(w: number, h: number) {
      width=w
      height=h
      ratio=Math.min(window.devicePixelRatio || 1,1.65)
      canvas.width=Math.round(w*ratio)
      canvas.height=Math.round(h*ratio)
      const scale=h/Math.max(5.45,2.96*h/w)
      return { width: scale*2.5, height: scale*2.4 }
    },
    frame(time: number, reveal: number, hover: number, reduced: boolean) {
      ctx.setTransform(ratio,0,0,ratio,0,0)
      ctx.fillStyle='#000'
      ctx.fillRect(0,0,width,height)
      ctx.translate(width/2,height/2)
      const scale=height/Math.max(5.45,2.96*height/width)
      const flowerScale=Math.min(height/6.15,width/3.9)
      ctx.save()
      ctx.scale(scale,scale)
      if (reveal<2.56) box(time,reveal,hover,reduced)
      if (reveal>.71 && reveal<2.8 && !reduced) {
        ctx.fillStyle='#ffd286'
        ctx.globalAlpha=ease(.71,1.25,reveal)*(1-ease(1.7,2.8,reveal))
        dots.slice(0,55).forEach(([x,y,s])=>{
          const p=ease(.71,2.8,reveal)
          ctx.beginPath()
          ctx.arc((x-.5)*p*1.5,-p*(y*2.2+.25),.006+s*.008,0,Math.PI*2)
          ctx.fill()
        })
      }
      ctx.restore()
      ctx.scale(flowerScale,flowerScale)
      if (reveal>1.54) flower(time,reveal,reduced)
    },
    dispose() {},
  }
}
