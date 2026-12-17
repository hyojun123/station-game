// Space the multi-level station adds to the original open-air platform: the
// underground halls, the two stair wells cut through the island and the
// escalator up to the concourse. The 2126 growth was laid out for a single
// deck at y = 0, so anything it roots, hangs or drops in here would float.
// Keep in step with SINDORIM_SPEC.md; no imports, so any builder can use it.

type Room=readonly [minX:number,maxX:number,minY:number,maxY:number,minZ:number,maxZ:number]

// Top of the B1 ceiling slab, just under the Line 1 ballast.
export const hallRoof=-1.3

const rooms:readonly Room[]=[
  [-30,30,-5.05,hallRoof,-25,10],      // B1 transfer hall
  [-5,5,-5.05,hallRoof,10,33],         // B1 south corridor
  [-72,72,-11.2,-5.85,-20.9,7.9],      // B2 platforms, track beds and tunnel sleeves
  [-4,4,-12.05,-9.7,-12,-2],           // B3 underpass
]

// 1F -> B1 wells: half width, then the z extent from mouth to end guard.
const wellHalf=1.5
const wells:readonly (readonly [number,number])[]=[[-22.2,-12],[20,30.2]]
// 1F -> 2F escalator: rises from z = 8.4 to the concourse at z = -2.
const escalator={half:1.45,low:8.4,high:-2,rise:5.2}
// Clear height kept above the treads, and the top of the well guard rails.
const headroom=2.3, guardTop=1.2

/** Signed distance outside the plan of the stair openings; negative inside. */
export function stairMargin(x:number,z:number){
  const ax=Math.abs(x)
  let d=Math.max(ax-escalator.half,escalator.high-.2-z,z-escalator.low-.2)
  for(const [a,b] of wells)d=Math.min(d,Math.max(ax-wellHalf,a-z,z-b))
  return d
}

/** True where the 2126 overgrowth must leave the space empty. */
export function keepClear(x:number,y:number,z:number,pad=0){
  for(const [a,b,c,d,e,f] of rooms){
    if(x>a-pad&&x<b+pad&&y>c-pad&&y<d+pad&&z>e-pad&&z<f+pad)return true
  }
  const ax=Math.abs(x)-pad
  if(ax<wellHalf&&y<guardTop+pad){
    for(const [a,b] of wells)if(z>a-pad&&z<b+pad)return true
  }
  if(ax<escalator.half&&z>escalator.high-.2-pad&&z<escalator.low+.2+pad){
    const tread=Math.min(escalator.rise,Math.max(0,(escalator.low-z)/2))
    if(y<tread+headroom+pad)return true
  }
  return false
}

/**
 * Lowest height at which something at (x, z) can root without standing in a
 * hall: `y` itself in open ground, otherwise the roof of the room above it.
 */
export function rootLevel(x:number,y:number,z:number,pad=.6){
  for(const [a,b,,d,e,f] of rooms){
    if(y<d&&x>a-pad&&x<b+pad&&z>e-pad&&z<f+pad)y=d
  }
  return y
}
