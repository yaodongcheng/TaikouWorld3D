// Synthetic bounds only. No production finish, shape, rendering or resource lookup.
const types={lattice:'bay',slats:'bay',stone:'foot',shingle:'canopy',tiled:'canopy',
  banner:'hanger',crest:'cap',coping:'channel',fence:'rear'}
export const kit={
  bay:1.8,doorHeight:2.26,overhang:.58,engine:'fixture',version:'fixture',hash:'unit-test',
  materials:{test:1},
  pieces:Object.fromEntries(Object.entries(types).map(([key,type])=>[key,{
    type,material:'test',min:1,max:14,height:.2,depth:.16
  }]))
}
