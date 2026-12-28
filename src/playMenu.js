import './playMenu.css'
import { localOnly } from './arenaClient.js'

// Original screen-printed marks. They scale independently of the labels,
// so even the narrow cards on phones keep the same silhouette.
const star='<path d="m60 26 7 14 16 2-12 12 3 16-14-8-14 8 3-16-12-12 16-2Z"/>'
const ball=`<circle cx="72" cy="39" r="31" fill="#fff4d9"/>
  <g fill="none" stroke="#bb352d" stroke-width="2.5" stroke-dasharray="3 2">
  <path d="M43 31q31 6 36 38M65 9q5 30 36 38"/></g>`
const graphics={
  pitching:`<g transform="rotate(-20 60 50)"><path d="M2 30h57L20 36zm6 15h65L1 51zm12 13h52L5 65z" fill="#7ce6ff"/>${ball}</g>`,
  league:`<path d="M6 40Q60-29 114 40L60 96Z" fill="#bfff7c"/>
    <path d="M15 41Q60-16 105 41L60 88Z" fill="#1c986e"/>
    <path d="M29 54Q60 10 91 54L60 86Z" fill="#ffbc72"/>
    <path d="M38 59 60 37 82 59 60 81Z" fill="#1d8657" stroke="#fff9db" stroke-width="2"/>
    <path d="m60 31 6 6-6 6-6-6zM32 59l6-6 6 6-6 6zm44 0 6-6 6 6-6 6zm-21 18h10v5l-5 5-5-5Z" fill="#fffde6"/>
    <circle cx="60" cy="59" r="5" fill="#ffbc72"/>`,
  playoffs:`<path d="M30 18H13Q14 49 44 50M90 18h17Q106 49 76 50" fill="none" stroke="#ffbb58" stroke-width="7"/>
    <path fill="#ffdf86" d="M22 9h76Q94 53 67 61l3 12 15 7v8H35v-8l15-7 3-12Q26 53 22 9Z"/>
    <path fill="#e48923" d="M60 10h38Q94 53 67 61l3 12 15 7v8H60Z"/>
    <path fill="#fff4c9" d="M20 6h80v9H20zm14 75h52v6H34Z"/>
    <g fill="#9b5017" transform="translate(19 4) scale(.68)">${star}</g>`,
  daily:`<g fill="none" stroke="currentColor" stroke-width="4"><circle cx="60" cy="50" r="41"/>
    <circle cx="60" cy="50" r="30"/><circle cx="60" cy="50" r="19"/></g>
    <circle cx="60" cy="50" r="9" fill="#d1f875"/>
    <path d="M60 50 99 11l12-1-4 9h-9L60 52Z" fill="#fff"/>`,
  derby:`<path d="m5 89 41-63 5 25zm27 0 27-30 23 9Z" fill="currentColor"/>
    <path d="m6 71 23-43 7-2zm49 18 38-19-5 11Z" fill="#ffedbf"/>${ball}`,
  arena:`<g transform="rotate(-45 60 49)"><path id="bat1" fill="#fdd694" d="M58 84V59L52 12Q52 1 60 1T68 12L62 59V84H66V90H54V84Z"/></g>
    <g transform="rotate(45 60 49)"><use href="#bat1"/></g>
    <g transform="translate(21 27) scale(.55)">${ball}</g>`
}
const modes=local=>[
  ['league',1,'Nine innings','Bat the full lineup'],
  ['playoffs',2,'Championship','Best of seven'],
  ['pitching',0,'Pitch & field','Play both sides'],
  ['daily',3,'Daily challenge',local?'10 pitches · Daily streak':'10 pitches · Ranked'],
  ['derby',4,'Home Run Derby','12 fastballs'],
  ['arena',6,'Head-to-head',local?'Pass and play':'Online or pass and play'],
]
export function playMenu(career,moments){
  return `<div class="play-grid">${modes(localOnly()).map(([id,key,title,detail])=>
    `<button data-action="${id}" class="play-mode pm-${id}">
      <svg viewBox="0 0 120 100" aria-hidden="true">${graphics[id]}</svg>
      <kbd>${key}</kbd><b>${title}</b><small>${detail}</small>
    </button>`).join('')}</div><div class="play-saves">${career}${moments}</div>`
}
