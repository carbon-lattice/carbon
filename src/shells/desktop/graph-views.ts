import { lazy } from "react";

// Loaded when a graph is first shown: sigma.js and its WebGL programs
// would add about 450 kB to the start of the app.
export const GraphView = lazy(() =>
  import("../../features/graph/GraphView").then((module) => ({
    default: module.GraphView,
  })),
);
export const LocalGraphView = lazy(() =>
  import("../../features/graph/LocalGraphView").then((module) => ({
    default: module.LocalGraphView,
  })),
);
