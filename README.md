# Lane Shift

A six-lane traffic avoidance game built with React Three Fiber, TypeScript and Vite.

## Play

Start a run and use **A / D** or the **left and right arrow keys** to change lanes. Pass cars to increase the score. A collision ends the run.

## Inside the game loop

[App.tsx](src/App.tsx) keeps the lane index and speed in refs, advances traffic with the frame delta and checks for collisions. Restarting remounts the scene to reset its local state. The vehicles in this edition use procedural geometry so the demo runs without an external model.

## Local development

Use Node.js 22.13 or later and a WebGL-capable browser.

```sh
npm ci
npm run dev
```

Run `npm run build` and `npm run preview` to inspect the production bundle.
