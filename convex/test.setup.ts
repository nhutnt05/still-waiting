/// <reference types="vite/client" />
// convex-test module map (docs/testing/convex-test.mdx: "export const modules = import.meta.glob(\"./**/!(*.*.*)*.*s\")").
// The two-dot file name keeps the Convex bundler from deploying it.
export const modules = import.meta.glob("./**/!(*.*.*)*.*s");
