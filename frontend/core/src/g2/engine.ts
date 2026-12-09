// engine is the suite's one import of AntV G2. It is a module of its own so a
// test runner, which has no canvas for G2 to draw on, can swap it for fakeG2
// by one path that resolves the same from every workspace.
export { Chart } from "@antv/g2";
export type { G2Spec } from "@antv/g2";
