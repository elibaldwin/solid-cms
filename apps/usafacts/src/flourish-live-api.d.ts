// Flourish's Live API ships no types: what the chart island uses of it.
declare module "@flourish/live-api" {
  interface Live {
    iframe?: HTMLIFrameElement;
  }
  const Flourish: { VERSION: string; Live: new (options: Record<string, unknown>) => Live };
  export default Flourish;
}
