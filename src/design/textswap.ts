/* A text change the app applies to words it shows outside the design layers (toasts, detail panels),
   e.g. the invited team's names in place of the demo team's. */
let fn: (s: string) => string = (s) => s
export const swapText = (s: string) => fn(s)
export const setTextSwap = (f: ((s: string) => string) | null) => { fn = f ?? ((s) => s) }
