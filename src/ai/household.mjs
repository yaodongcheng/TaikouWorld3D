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
