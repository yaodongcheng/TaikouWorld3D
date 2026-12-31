// Choose a local destination from the actor's own assignment. No renderer state.
export function householdGoal(person,time){
  const duty=person.duty
  if(!duty || person.onStage)return null
  if(duty.stations.length===1)return duty.stations[0]
  if(person.nextStop<=time){
    person.station=(person.station+1)%duty.stations.length
    person.nextStop=time+duty.interval
  }
  return duty.stations[person.station]
}

// A guide may get ahead, but waits for the companion. Only the guide changes pace.
export function guidePace(guide,companion,goal){
  const remaining=a=>Math.hypot(a.x-goal.x,a.y-goal.y)
  const lead=remaining(companion)-remaining(guide)
  if(lead>3.2)return 0
  return Math.max(0,Math.min(3.05,2.65+(1.5-lead)*1.7))
}
