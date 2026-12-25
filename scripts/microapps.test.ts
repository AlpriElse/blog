import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { microapps } from "../src/data/microapps";

const html = (route: string) =>
  readFileSync(join("dist", route, "index.html"), "utf8");

test("the main navigation leads to a gallery with unique URLs", () => {
  assert.ok(html("/").includes('href="/microapps/"'));
  assert.equal(new Set(microapps.map(app => app.slug)).size, microapps.length);
});

test("the gallery lists microapps newest first", () => {
  const dates = Array.from(
    html("/microapps/").matchAll(/<time\b[^>]*datetime="([^"]+)"/g),
    match => match[1]
  );
  assert.deepEqual(
    dates,
    microapps
      .map(app => app.date)
      .sort()
      .reverse()
  );
});

for (const { slug, sandbox, date, image } of microapps) {
  test(`${slug} has a dated listing, a thumbnail and a working sandbox path`, () => {
    const gallery = html("/microapps/");
    const path = `/microapps/${slug}/`;
    assert.ok(gallery.includes(`href="${path}"`));
    assert.ok(gallery.includes(`datetime="${date}"`));
    assert.ok(readFileSync(join("dist/images/microapps", image)).length > 0);
    const page = html(path);
    assert.ok(page.includes('href="/microapps/"'));
    assert.ok(page.includes(`src="${sandbox}"`));
    assert.match(html(sandbox), /<script\b/);
  });
}

test("the map build includes parseable terrain and routes", () => {
  const dir = "dist/sandbox/poc-strava-wrapped-2025-heatmap";
  const data = (file: string) =>
    JSON.parse(readFileSync(join(dir, file), "utf8"));
  assert.ok(data("terrain-data.json").elevations.length);
  assert.ok(data("routes-data.json").routes.length);
});
