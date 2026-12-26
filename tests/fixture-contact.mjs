// Headless input and ledger tests only. Browser hits require the real rig.
export const fixtureContact={
  contacts(actors,resolve){
    for(const a of actors){
      if(!a.hp)continue
      const c=a.cut
      if(c?c.landed||c.frame<c.on||c.frame>c.off:a.swing!==.36)continue
      const damage=c?.damage??1,reach=c?c.id===5003?2.65:2.38:1.95
      for(const b of actors){
        if(!b.hp||b.roll>.12||a.side===b.side||Math.hypot(a.x-b.x,a.y-b.y)>reach)continue
        if(Math.cos(Math.atan2(b.x-a.x,b.y-a.y)-a.dir)<.48)continue
        resolve(a,b,{damage,heavy:damage>=3})
        if(c)c.landed=true
        break
      }
    }
  }
}
