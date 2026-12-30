# Button & Broom — 8 ends, 16 stones an end, 4 shot calls, 3 ice reads, 1 hammer

![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/romliftrman/best-curling-game-20261228-2125/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/romliftrman/best-curling-game-20261228-2125/reward.svg)

A complete curling match against the Glacier skip, played from above in a desktop
browser. Entry for [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125) on make.fun.

- Full match: 8 ends, 8 stones a team an end, hammer to the team scored on,
  blank ends keep the hammer, tied matches go to an extra end.
- Real rules: free guard zone for the first five stones, hogged stones removed,
  only the closest team's stones count.
- Physics: friction, late curl that grows as the stone slows, elastic takeouts
  with tangential grip, and sweeping that carries the stone farther and holds
  its line — with a shining brush trail on the ice.
- The Glacier skip plans by simulating candidate deliveries with the same
  physics and scoring the house each one leaves.
- Three ice reads (keen, honest, heavy) rotate by end; shot calls for draw,
  guard, takeout and freeze set the weight; synthesised rumble, clack and crowd.

Play: `node serve.ts`, then open http://localhost:8080 — mouse sets the broom,
hold mouse or SPACE to sweep, Q flips the curl.

Source layout: `game/src/config.js` (sheet and tuning), `physics.js` (stones),
`rules.js` (scoring and guards), `ai.js` (the skip), `render.js` (the rink),
`audio.js` (synthesised sound), `main.js` (match flow and screenshot staging).
