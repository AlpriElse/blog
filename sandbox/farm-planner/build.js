const { copyFileSync, mkdirSync } = require("node:fs");

mkdirSync("dist", { recursive: true });
for (const file of [
  "index.html",
  "style.css",
  "app.js",
  "art.js",
  "solver.js",
  "worker.js",
]) {
  copyFileSync(file, "dist/" + file);
}

// Keep the optimizer out of the initial page load. The worker loads it only
// when the quick placement algorithm cannot prove its layout is optimal.
copyFileSync(require.resolve("highs"), "dist/highs.js");
copyFileSync(require.resolve("highs/runtime"), "dist/highs.wasm");
copyFileSync("node_modules/highs/LICENSE", "dist/highs-license.txt");

for (const [name, source, weight] of [
  ["nunito", "@fontsource-variable", "wght"],
  ["jersey-10", "@fontsource", "400"],
]) {
  const dir = "node_modules/" + source + "/" + name;
  copyFileSync(
    dir + "/files/" + name + "-latin-" + weight + "-normal.woff2",
    "dist/" + name + ".woff2"
  );
  copyFileSync(dir + "/LICENSE", "dist/" + name + "-license.txt");
}
