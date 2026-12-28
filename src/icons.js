import {
  createElement,Footprints,Gamepad2,Volume2,VolumeX,Settings,Maximize,Minimize,
  ChevronDown, ChevronLeft,ChevronRight,SlidersHorizontal,ChartNoAxesColumn,History,Pause,
  Shuffle,Shirt,X,Check,RotateCcw,BookOpen,Target,EyeOff,ArrowUpRight,Lightbulb,
  CircleHelp,Clock3,TrendingUp,Activity,ArrowLeft,Timer,MoveHorizontal,MoveVertical,Focus,Trophy
} from 'lucide'
const icons={
  feet:Footprints,trophy:Trophy,
  gamepad:Gamepad2,sound:Volume2,mute:VolumeX,settings:Settings,fullscreen:Maximize,window:Minimize,
  down:ChevronDown,right:ChevronRight,left:ChevronLeft,sliders:SlidersHorizontal,stats:ChartNoAxesColumn,
  history:History,pause:Pause,shuffle:Shuffle,shirt:Shirt,x:X,check:Check,reset:RotateCcw,book:BookOpen,
  target:Target,hidden:EyeOff,open:ArrowUpRight,idea:Lightbulb,help:CircleHelp,clock:Clock3,trend:TrendingUp,
  pulse:Activity,back:ArrowLeft,time:Timer,width:MoveHorizontal,height:MoveVertical,focus:Focus,
}
export const icon=name=>createElement(icons[name],{'aria-hidden':true}).outerHTML
export const $=selector=>document.querySelector(selector)
export const byId=id=>document.getElementById(id)
export const number=n=>n.toLocaleString('en-US')
export const signed=n=>(n>0?'+':'')+n.toFixed(1)
export const esc=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
