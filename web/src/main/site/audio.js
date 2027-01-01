// Short, non-musical interface and impact sounds generated on the device.
let context
export function unlock() {
  try {
    if (!context) context=new AudioContext()
    if (context.state==='suspended') context.resume().catch(()=>{})
  } catch {}
}
export function effect(type) {
  if (!context || context.state!=='running') return
  const duration=type==='hit'?.14:type==='cast'?.24:.06
  const n=Math.ceil(duration*context.sampleRate), buffer=context.createBuffer(1,n,context.sampleRate)
  const data=buffer.getChannelData(0)
  let last=0
  for (let i=0;i<n;i++) {
    const x=i/n
    last=last*.83+(Math.random()*2-1)*.17
    const snap=type==='hit'?Math.sin(160*x-76*x*x)*.35:type==='cast'?Math.sin(265*x+640*x*x)*.16:0
    data[i]=(last+snap)*(1-x)**3*(type==='step'?.19:.46)
  }
  const source=context.createBufferSource()
  source.buffer=buffer; source.connect(context.destination); source.start()
}
