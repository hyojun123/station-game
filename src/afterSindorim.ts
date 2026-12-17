import * as T from 'three'
import { box, paint, random, rod } from './parts'

export function afterSindorim(raw:T.Group):void{
  const rand=random(2126234)
  const upper=raw.getObjectByName('sindorimUpper')
  const lower=raw.getObjectByName('sindorimUnderground')
  const rust=paint(0x804325,.89,.33)
  const glint=paint(0xb6cfca,.22,.54)
  for(const floor of [upper,lower]){
    if(!floor)continue
    const panes:T.Mesh[]=[]
    floor.traverse(o=>{
      if(o.name==='station-board' && o.rotation.x===0 && rand()<.46){
        // A dropped hanger tilts the board, but never far enough to drive
        // its raised end through the ceiling it hangs from.
        const face=o.children.find(c=>c instanceof T.Mesh && c.geometry instanceof T.PlaneGeometry) as T.Mesh<T.PlaneGeometry>|undefined
        const reach=.56/(face?.geometry.parameters.width??6)
        o.rotation.z=T.MathUtils.clamp((rand()-.5)*.38,-reach,reach)
      }
      if(!(o instanceof T.Mesh))return
      if(o.name==='station-rail')o.material=rust
      if(o.name==='station-pane' && rand()<.44)panes.push(o)
    })
    for(const p of panes){
      if(rand()<.24){p.visible=false;continue}
      const cracks=new T.Group()
      cracks.position.copy(p.position)
      cracks.quaternion.copy(p.quaternion)
      // Escalator panels inherit the local flight transform.
      p.parent?.add(cracks)
      if(p.scale.z>p.scale.x)cracks.rotateY(Math.PI/2)
      const w=Math.max(p.scale.x,p.scale.z),h=p.scale.y
      const z=Math.min(p.scale.x,p.scale.z)*.5+.005
      const cx=(rand()-.5)*w*.4,cy=(rand()-.5)*h*.4
      for(let j=0;j<6;j++){
        const theta=(j+rand()*.5)*Math.PI/3
        let x=cx,y=cy
        for(let k=1;k<=3;k++){
          const a=theta+(rand()-.5)*.33
          const u=cx+.09*k*w*Math.cos(a),v=cy+.09*k*h*Math.sin(a)
          rod(cracks,glint,x,y,z,u,v,z,.007,3)
          x=u
          y=v
        }
      }
    }
  }
  if(upper){
    const moss=paint(0x445526),leaf=paint(0x617935)
    for(const s of [-1,1])for(let i=0;i<46;i++){
      const x=(rand()-.5)*34,z=s<0?-13.58:3.58
      if(Math.abs(x)<2)continue
      box(upper,moss,x,5.02,z,.48+rand(),.17+rand()*.36,.36)
      const count=3+Math.floor(12*rand())
      let a=x
      for(let j=0;j<count;j++){
        const b=a+(rand()-.5)*.18,y=5-j*.14
        rod(upper,moss,a,y,z,b,y-.14,z,.021,4)
        box(upper,j%3?leaf:moss,b+(j%2?.05:-.05),y-.1,z,.14,.21,.026,.23,rand(),j%2?.65:-.65)
        a=b
      }
    }
  }
  if(!lower)return
  const water=paint(0x123337,.055,.66)
  for(const z of [-18.2,-6.7,5.2])for(const s of [-1,1]){
    const start=z===-6.7?4:0
    box(lower,water,s*(45+start)/2,-10.32,z,45-start,.04,4.1)
  }
  for(const [y,z] of [[-4.8,-24],[-4.8,9],[-9.6,2.25],[-9.6,-15.25]]){
    for(let i=0;i<28;i++){
      const x=(i%2?1:-1)*(8+rand()*(y===-4.8?20:28))
      box(lower,paint(0x817866),x,y+.063,z,.58,.048,.48,.12,rand()*3)
      for(let j=0;j<5;j++)box(lower,j%3?paint(0x585750):rust,x+rand()-.5,y+.09,z+rand()*.5-.25,
        .06+rand()*.25,.07+rand()*.11,.15,rand(),rand()*3,rand())
    }
  }
}
