const clamp = n => Math.max(0, Math.min(1, n))
const rad = Math.PI / 180

// Pick a take from the saved pitch and swing, so the replay sounds like
// the original contact even when the ball is shown in slow motion.
export function contactSound(result, pitch, swing) {
  const { exitMph, quality, sprayAngle, launchAngle, timingMs } = result
  const point = pitch.contactPoint ?? pitch.target
  const side = (swing.batter ?? pitch.batter) === 'L' ? -1 : 1
  const offset = result.impact ? (result.impact.along - 27) * 1.5 : side * (point.x - (swing.x ?? 0))
  const handle = clamp(-offset / 9)
  const end = clamp(offset / 9)

  // Estimate impulse from the change in velocity. A foul straight back can
  // still be going 70 mph with very little energy transferred by the bat.
  const incoming = pitch.plateMph
  const approach = pitch.approachAngle * rad
  const launch = launchAngle * rad
  const spray = sprayAngle * rad
  const horizontal = exitMph * Math.cos(launch)
  const impulse = Math.hypot(
    horizontal * Math.sin(spray),
    horizontal * Math.cos(spray) + incoming * Math.cos(approach),
    exitMph * Math.sin(launch) + incoming * Math.sin(approach),
  )
  const force = clamp(impulse / 195)
  const skim = clamp((Math.abs(sprayAngle) - 55) / 80) * (1 - force)
  const barrel = clamp(quality * exitMph / 105)
  const variation = Math.abs((pitch.seed ?? .5) + timingMs * .037) % 1
  return {
    take: Math.floor(variation * 4),
    gain: .18 + .31 * force + .21 * barrel + .09 * skim,
    reflection: 2.45 * barrel ** 2,
    rate: 1.02 + .08 * (variation - .5) - .09 * barrel - .19 * handle + .15 * end + .25 * skim,
    // A handle hit gives a muffled knock. The end of the bat sounds
    // thinner, and a tip has almost no low-frequency body.
    lowpass: 2600 + 10600 * barrel ** 2 - 1580 * handle + 4100 * end + 10400 * skim,
    highpass: 90 + 1040 * end + 1920 * skim,
    body: (.046 + .13 * barrel + .16 * handle) * (1 - .85 * end) * (1 - skim),
    ring: .028 + .10 * (end + handle),
    swell: force * (.4 + .6 * quality),
  }
}
