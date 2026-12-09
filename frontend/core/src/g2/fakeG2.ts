// fakeG2 stands in for ./engine under a test runner. jsdom has no canvas, so
// a real G2 chart cannot draw there; this one records what it was given and
// answers an export with a fixed PNG. Apps mock the engine with it in their
// test setup, the way G6Canvas's suite mocks G6.
//
//   vi.mock("@agile-suite/core/src/g2/engine", () => import("@agile-suite/core/src/g2/fakeG2"));

// PNG is the base64 of the eight-byte PNG signature, which is what Go reads.
export const PNG = "iVBORw0KGgo=";

export class Chart {
  // made is every chart constructed, newest last, so a test can read the one
  // a component drew with.
  static made: Chart[] = [];
  init: Record<string, unknown>;
  spec: Record<string, unknown> = {};
  renders = 0;
  destroyed = false;
  constructor(init: Record<string, unknown>) {
    this.init = init;
    Chart.made.push(this);
  }
  options(spec: Record<string, unknown>) {
    this.spec = spec;
    return this;
  }
  render() {
    this.renders++;
    return Promise.resolve(this);
  }
  destroy() {
    this.destroyed = true;
  }
  getContext() {
    return {
      canvas: {
        render: () => {},
        getContextService: () => ({ toDataURL: () => Promise.resolve(`data:image/png;base64,${PNG}`) }),
      },
    };
  }
}
