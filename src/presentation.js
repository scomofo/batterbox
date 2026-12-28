export const parkNames={Classic:'Classic Park',Harbor:'Harbor Park',Toronto:'Toronto',Canyon:'Canyon Park'}
export const parkModes=Object.keys(parkNames)
export const weatherModes=['Clear','Mist','Rain','Live']
export const stances=['Balanced','Open','High hands']
export const replayCameras=['Broadcast','First base','Third base','Original']
export const presentation={park:parkModes,weather:weatherModes,stance:stances,replayCamera:replayCameras}

// Keep the outdoor preferences intact when visiting the indoor park.
export function venueSettings(settings,major=false){
  return major||settings.park==='Toronto'?
    {...settings,park:'Toronto',lights:'Floodlights',weather:'Clear'}:settings
}

export function insetLayout({w,h,telecast},batter){
  const wide=w/h>=1.2
  const margin=Math.min(w,h)*(telecast?.047:.035)
  const width=telecast?Math.min(w*.89,h*.59,wide?w*.39:390,510):
    wide?Math.min(690,w*.44,h*.99):Math.min(540,w-2*margin)
  const k=width/448
  const left=wide?(!telecast&&batter==='L'?margin:w-margin-width):(w-width)/2
  const top=h-margin-k*176-(telecast&&!wide?Math.min(w/530,h/420,1.5)*112:0)
  return {left,top,k}
}
