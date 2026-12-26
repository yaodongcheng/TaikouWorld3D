// Classic file:// mock-ups have no module loader. Preserve their original
// first-pad selection for historical review. Game builds use the Astra reader.
function reviewPad(requireConnected=false){
  return Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard'&&(!requireConnected||p.connected))
}
