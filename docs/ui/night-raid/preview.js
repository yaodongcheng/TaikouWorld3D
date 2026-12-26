// Standalone review only. Never embed this poller in a game entry.
let previousTick=0,waitNeutral=false
function poll(time=0){
  const device=reviewPad(true)
  if(document.hasFocus()){
    if(device){
      padId=device.index
      const buttons=device.buttons.map(b=>b.pressed)
      if(waitNeutral)waitNeutral=buttons.some(Boolean)
      if(!waitNeutral)padFrame(buttons,device.axes,Math.min(.05,(time-previousTick)/1000))
    }else if(padId!==null){
      padId=null
      heldButtons=[]
      if(pad){setDevice(false);pausePreview()}
    }
  }
  previousTick=time
  requestAnimationFrame(poll)
}
function pausePreview(){
  clearActions()
  waitNeutral=true
  heldButtons=[]
  rightDown=false
  if(field&&!guide){field=false;flash('已暂停')}
  render()
}
function bindInputs(){
  window.addEventListener('blur',pausePreview)
  document.addEventListener('keydown',handleKey)
  document.addEventListener('keyup',keyUp)
  document.addEventListener('mousedown',handleMouse)
  document.addEventListener('mouseup',e=>{if(e.button===2){rightDown=false;releaseGuard(false)}})
  document.addEventListener('contextmenu',e=>e.preventDefault())
  document.addEventListener('mousemove',moveMouse)
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-act]')
    if(el)dispatchInput(el.dataset.act,false)
  })
  document.addEventListener('wheel',wheel,{passive:false})
  poll()
}
