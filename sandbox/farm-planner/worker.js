/* global Farm, Module, importScripts */
importScripts("./solver.js", "./highs.js");

self.onmessage = async ({ data }) => {
  try {
    const result = await Farm.solve(data.config, Module, data.seconds);
    postMessage({ result });
  } catch (error) {
    postMessage({ error: String(error) });
  }
};
