// Only --conditions=astra-test. Equipment rules need an identity, not a pose.
export const humanCalibration=null
export function humanMotion(){
  const unavailable=()=>{throw Error('Human calibration requires a local asset test')}
  const rig=Object.freeze({hash:'fixture-only',get bind(){return unavailable()}})
  return Object.freeze({rig,native:unavailable,adapter:unavailable})
}
