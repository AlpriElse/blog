/* global Farm, art */
const $ = id => document.getElementById(id);
const paths = {
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2 M12 17h.01",
  settings:
    "M3 5h4m4 0h10M3 12h10m4 0h4M3 19h4m4 0h10 M11 5a2 2 0 1 0-4 0 2 2 0 1 0 4 0 M17 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0 M11 19a2 2 0 1 0-4 0 2 2 0 1 0 4 0",
  reset: "M3 11a9 9 0 1 1 2.5 7 M3 4v7h7",
  edit: "M4 16L17 3l4 4-13 13-5 1z M14 6l4 4",
  done: "M4 12l5 5L20 6",
  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16",
  right: "M5 12h14m-6-6 6 6-6 6",
  close: "M6 6l12 12M6 18 18 6",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  cursor: "M4 3l16 8-7 2-2 7z",
};
const icon = name =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach(el => (el.outerHTML = icon(el.dataset.icon)));
document
  .querySelectorAll("[data-art]")
  .forEach(el =>
    el.getContext("2d").drawImage(art.assets[el.dataset.art], 0, 0)
  );
art.paintScene();
window.addEventListener("resize", art.paintScene);

const board = $("board");
const settings = ["w", "h", "sprinklers", "scarecrows"];
let config, result, worker, timer;
let editing = false,
  drag = null,
  focusTile = -1,
  pinned = false;
const reservations = new Set();
const key = (x, y) => y * Farm.MAX + x;
const pos = i => [i % config.w, Math.floor(i / config.w)];
const cellName = i =>
  "(" +
  pos(i)
    .map(k => k + 1)
    .join(", ") +
  ")";
function inRange(mark, i, j) {
  const [x, y] = pos(i),
    [a, b] = pos(j);
  return (
    i !== j &&
    (mark === "S" ? Farm.waters(x - a, y - b) : Farm.protects(x - a, y - b))
  );
}

function guide() {
  const { tiles, crops } = result;
  const locations = mark => tiles.flatMap((t, i) => (t === mark ? [i] : []));
  const S = locations("S"),
    H = locations("H");
  const axis = k =>
    [...new Set(S.map(i => pos(i)[k] + 1))].sort((a, b) => a - b);
  const rows = axis(1),
    cols = axis(0);
  const cross = rows.length * cols.length === S.length;
  let text = "";
  if (!crops) {
    text =
      config.sprinklers === 0 || config.scarecrows === 0
        ? "Set both limits to at least 1 to water and protect crops."
        : "Allow space for a crop, a neighboring sprinkler and a scarecrow in range.";
  } else {
    if (cross && S.length > 1) {
      text =
        "Place sprinklers where rows <b>" +
        rows.join(", ") +
        "</b> cross columns <b>" +
        cols.join(", ") +
        "</b>.";
    } else if (S.length <= 3)
      text =
        "Place " +
        (S.length === 1 ? "a sprinkler" : "sprinklers") +
        " at <b>" +
        S.map(cellName).join(", ") +
        "</b>.";
    else
      text =
        "Open the coordinates for all <b>" +
        S.length +
        " sprinkler locations</b>. Plant only the sprout tiles.";
    if (H.length === 1) {
      const [x, y] = pos(H[0]);
      text +=
        "</p><p>Put the scarecrow in <b>column " +
        (x + 1) +
        ", row " +
        (y + 1) +
        "</b>.";
    } else {
      text +=
        "</p><p>" +
        (H.length <= 3
          ? "Scarecrows (column, row) at <b>" +
            H.map(cellName).join(", ") +
            "</b>."
          : "Place <b>" + H.length + " scarecrows</b> at the marked tiles.");
    }
  }
  $("instructions").innerHTML = "<p>" + text + "</p>";
  $("list").innerHTML = [
    ["S", "Quality sprinklers"],
    ["H", "Scarecrows"],
    ["#", "Reserved tiles"],
    [".", "Empty tiles"],
  ]
    .map(([mark, title]) => {
      const byRow = {};
      for (const i of locations(mark)) {
        const [x, y] = pos(i);
        (byRow[y + 1] ??= []).push(x + 1);
      }
      const lines = Object.entries(byRow).map(
        ([r, cs]) =>
          "<p><strong>Row " + r + "</strong> " + cs.join(", ") + "</p>"
      );
      return lines.length ? "<h3>" + title + "</h3>" + lines.join("") : "";
    })
    .join("");
}

// Draw at a fixed resolution so both a downloaded image and a live map have sharp labels.
function drawField(canvas, selection = -1) {
  const { w, h } = config,
    { tiles } = result;
  const T = 72,
    pad = 57,
    end = 14;
  const ctx = canvas.getContext("2d");
  canvas.width = w * T + pad + end;
  canvas.height = h * T + pad + end;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(pad, pad);
  const rect = (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 28px Nunito, sans-serif";
  ctx.fillStyle = "#405839";
  for (let x = 0; x < w; x++) ctx.fillText(x + 1, x * T + T / 2, -29);
  for (let y = 0; y < h; y++) ctx.fillText(y + 1, -30, y * T + T / 2);
  rect("#895830", -5, 0, w * T + 10, h * T + 10);
  rect("#6b4025", -6, -6, w * T + 12, h * T + 12);
  rect("#e4a156", -3, -3, w * T + 6, h * T + 6);
  const mark = tiles[selection];
  const related = i => {
    if (i === selection || selection < 0 || editing || mark === "#")
      return true;
    if (mark === "S" || mark === "H") return inRange(mark, i, selection);
    return (
      (tiles[i] === "S" || tiles[i] === "H") && inRange(tiles[i], i, selection)
    );
  };
  for (let i = 0; i < tiles.length; i++) {
    const [u, v] = pos(i),
      x = T * u,
      y = T * v;
    const t =
      editing && drag
        ? reservations.has(key(u, v))
          ? "#"
          : tiles[i] === "#"
            ? "."
            : tiles[i]
        : tiles[i];
    const color =
      t === "#"
        ? "#c1c8a1"
        : ["#e9ab63", "#efb36b", "#efb36b", "#e9ab63"][(u % 2) + (v % 2) * 2];
    rect("#c58749", x, y, T, T);
    rect(color, x + 1, y + 1, T - 2, T - 2);
    rect("#fff1ad68", x + 2, y + 2, T - 4, 3);
    for (let a = 0; a < 5; a++) {
      const dx = 5 + ((i * 17 + a * 19) % 54),
        dy = 8 + ((i * 29 + a * 37) % 54);
      rect(
        a % 2 ? "#99583540" : "#fff5a75c",
        x + dx,
        y + dy,
        4 + ((i + a) % 5),
        3
      );
    }
    if (t !== "#" && t !== ".") {
      rect("#94532c80", x + 17, y + 53, 38, 5);
      rect("#94532c80", x + 22, y + 58, 28, 3);
    }
    if (art.assets[t]) ctx.drawImage(art.assets[t], x, y, T, T);
    if (selection >= 0 && !editing && !related(i))
      rect("#233d3499", x, y, T, T);
    if (selection >= 0 && !editing && mark === "S" && related(i))
      rect("#77e6ff52", x, y, T, T);
  }
  // Outline the real, clipped watering footprint of each sprinkler.
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#85491fbc";
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== "S") continue;
    const [x, y] = pos(i),
      left = Math.max(x - 1, 0),
      top = Math.max(y - 1, 0);
    ctx.strokeRect(
      left * T,
      top * T,
      (Math.min(x + 2, w) - left) * T,
      (Math.min(y + 2, h) - top) * T
    );
  }
  if (selection >= 0) {
    const [x, y] = pos(selection);
    ctx.strokeStyle = "#fff9be";
    ctx.lineWidth = 6;
    ctx.strokeRect(x * T + 4, y * T + 4, T - 8, T - 8);
  }
}
function inspect(tile = -1, force = false) {
  if (!result || (!force && (tile === focusTile || pinned))) return;
  focusTile = tile;
  drawField(board, tile);
  let message = icon("cursor") + " Select a tile to see coverage";
  if (editing) {
    message = "Tap or drag to reserve tiles. Mark them again to undo.";
  } else if (tile >= 0) {
    const { tiles } = result,
      mark = tiles[tile];
    const count = (m, src) =>
      tiles.filter((t, i) => t === m && inRange(src, i, tile)).length;
    const c = count("C", mark);
    if (mark === "S")
      message =
        "Quality sprinkler · Waters " + c + " crop" + (c === 1 ? "" : "s");
    else if (mark === "H")
      message = "Scarecrow · Protects " + c + " crop" + (c === 1 ? "" : "s");
    else if (mark === "#") message = "Reserved tile";
    else
      message =
        (mark === "C" ? "Crop" : "Empty") +
        " · " +
        (count("S", "S") ? "Watered" : "Dry") +
        " · " +
        (count("H", "H") ? "Protected" : "Unprotected");
    message = cellName(tile) + " · " + message;
  }
  $("tip").innerHTML = message;
}
function paint(r, pending = false) {
  result = r;
  pinned = false;
  $("size").textContent = config.w + " × " + config.h + " field";
  $("nc").textContent = r.crops;
  $("ns").textContent = r.sprinklers;
  $("ns-label").textContent = r.sprinklers === 1 ? "Sprinkler" : "Sprinklers";
  $("nh").textContent = r.scarecrows;
  $("hat-label").textContent = r.scarecrows === 1 ? "Scarecrow" : "Scarecrows";
  $("eff").textContent = ((100 * r.crops) / r.tiles.length).toFixed(1) + "%";
  $("badge").innerHTML = pending
    ? "Solving…"
    : r.optimal
      ? icon("done") + "Optimal"
      : "Best found";
  $("badge").classList.toggle("pending", !r.optimal);
  $("notice").hidden = pending || r.optimal;
  $("notice").innerHTML =
    "Time limit reached. This layout is feasible." +
    '<button class="subtle" id="more">Try for 30 seconds</button>';
  $("more").onclick = () => calculate(30);
  $("save").disabled = false;
  board.setAttribute(
    "aria-label",
    config.w +
      " by " +
      config.h +
      " field with " +
      r.crops +
      " watered and protected crops. Use arrows to inspect and Space in marking mode to reserve a tile."
  );
  guide();
  inspect(-1, true);
}

function calculate(seconds = 5) {
  clearTimeout(timer);
  worker?.terminate();
  worker = null;
  const keep = seconds > 5 ? result : null;
  const read = id => ($(id).value === "" ? null : Number($(id).value));
  const w = read("w"),
    h = read("h");
  const blocked = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (reservations.has(key(x, y))) blocked.push(y * w + x);
    }
  config = {
    w,
    h,
    sprinklers: read("sprinklers"),
    scarecrows: read("scarecrows"),
    blocked,
  };
  $("count").textContent = "· " + blocked.length;
  $("clear").disabled = !reservations.size;
  const f = Farm.field(config);
  let start = Farm.seed(f);
  if (keep && keep.score > start.score) start = keep;
  if (start.score === Farm.upperBound(f)) {
    paint({ ...start, optimal: true });
    return;
  }
  paint(start, true);
  const failed = err => {
    console.error(err);
    paint(start);
    $("notice").textContent =
      "Further optimization is unavailable. Showing a valid starting layout.";
  };
  try {
    worker = new Worker("./worker.js");
    worker.onerror = failed;
    worker.onmessage = ({ data }) => {
      if (data.error) return failed(data.error);
      paint(data.result.score >= start.score ? data.result : start);
    };
    worker.postMessage({ config, seconds });
  } catch (err) {
    failed(err);
  }
}

function finishInput() {
  for (const id of settings) {
    const input = $(id);
    if (input.value === "" && input.min === "0") continue;
    const n = input.value === "" ? config[id] : Math.round(Number(input.value));
    input.value = Math.max(+input.min, Math.min(+input.max, n));
  }
}
for (const id of settings) {
  const input = $(id);
  for (const d of [-1, 1]) {
    const button = document.createElement("button");
    button.textContent = d < 0 ? "−" : "+";
    button.setAttribute(
      "aria-label",
      (d < 0 ? "Decrease " : "Increase ") + input.labels[0].textContent
    );
    button.onclick = () => {
      const current = input.value === "" ? result[id] : Number(input.value);
      input.value = current + d;
      finishInput();
      calculate();
    };
    input.parentNode[d < 0 ? "prepend" : "append"](button);
  }
  input.oninput = () => {
    clearTimeout(timer);
    if (input.validity.valid && (input.value || input.min === "0"))
      timer = setTimeout(() => calculate(), 300);
  };
  input.onchange = () => {
    finishInput();
    calculate();
  };
  input.onblur = () => {
    if (input.value === "" && input.min !== "0") input.value = config[id];
  };
  input.onkeydown = e => {
    if (e.key === "Enter") input.blur();
  };
}
function setEdit(v) {
  editing = v;
  board.classList.toggle("editing", v);
  $("edit").setAttribute("aria-pressed", String(v));
  $("edit").innerHTML = v
    ? icon("done") + " Finish marking"
    : icon("edit") + " Mark tiles on map";
  pinned = false;
  inspect(-1, true);
}
$("edit").onclick = () => {
  setEdit(!editing);
  if (editing && innerWidth <= 765)
    board.scrollIntoView({ block: "center", behavior: "smooth" });
};
$("clear").onclick = () => {
  reservations.clear();
  calculate();
};
$("reset").onclick = () => {
  for (const id of settings) $(id).value = $(id).defaultValue;
  reservations.clear();
  setEdit(false);
  calculate();
};
function eventTile(e) {
  const r = board.getBoundingClientRect();
  const x = Math.floor(
    (((e.clientX - r.left) * board.width) / r.width - 57) / 72
  );
  const y = Math.floor(
    (((e.clientY - r.top) * board.height) / r.height - 57) / 72
  );
  return x >= 0 && x < config.w && y >= 0 && y < config.h
    ? y * config.w + x
    : -1;
}
function reserve(i) {
  if (i < 0) return;
  const [x, y] = pos(i),
    [a, b] = pos(drag.last);
  const steps = Math.max(1, Math.abs(x - a), Math.abs(y - b));
  for (let k = 1; k <= steps; k++) {
    const p = key(
      Math.round(a + ((x - a) * k) / steps),
      Math.round(b + ((y - b) * k) / steps)
    );
    if (drag.remove) reservations.delete(p);
    else reservations.add(p);
  }
  drag.last = i;
  inspect(i, true);
}
board.onpointerdown = e => {
  const i = eventTile(e);
  if (editing && i >= 0) {
    board.setPointerCapture(e.pointerId);
    drag = { last: i, remove: reservations.has(key(...pos(i))) };
    reserve(i);
  } else {
    if (pinned && focusTile === i) {
      pinned = false;
      inspect(-1, true);
    } else {
      pinned = i >= 0;
      inspect(i, true);
    }
  }
};
board.onpointermove = e => {
  const i = eventTile(e);
  if (drag) reserve(i);
  else if (e.pointerType !== "touch") inspect(i);
};
board.onpointerup = board.onpointercancel = () => {
  if (drag) {
    drag = null;
    calculate();
  }
};
board.onpointerleave = () => {
  if (!drag) inspect();
};
board.onkeydown = e => {
  const i = Math.max(0, focusTile),
    [x, y] = pos(i);
  const { w, h } = config;
  const moves = {
    ArrowLeft: Math.max(0, x - 1) + w * y,
    ArrowRight: Math.min(w - 1, x + 1) + w * y,
    ArrowUp: x + w * Math.max(0, y - 1),
    ArrowDown: x + w * Math.min(h - 1, y + 1),
  };
  if (e.key in moves) {
    e.preventDefault();
    pinned = true;
    inspect(focusTile === -1 ? 0 : moves[e.key], true);
  }
  if (e.key === " " && editing) {
    e.preventDefault();
    const p = key(x, y);
    if (reservations.has(p)) reservations.delete(p);
    else reservations.add(p);
    calculate();
    inspect(i, true);
  }
  if (e.key === "Escape") setEdit(false);
};
$("help").onclick = () => $("about").showModal();
$("coords").onclick = () => $("placements").showModal();
document
  .querySelectorAll(".close")
  .forEach(b => (b.onclick = () => b.closest("dialog").close()));

function exportImage() {
  const canvas = document.createElement("canvas");
  const field = document.createElement("canvas");
  drawField(field);
  const scale = Math.min(1.35, Math.max(1, 1040 / field.width));
  const width = (canvas.width = Math.max(
    1040,
    Math.floor(field.width * scale) + 80
  ));
  const height = (canvas.height = Math.floor(field.height * scale) + 275);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f6f3df";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#264d35";
  ctx.font = "66px Jersey";
  ctx.fillText("Farm Planner", 46, 75);
  ctx.textAlign = "right";
  ctx.font = "900 32px Nunito";
  ctx.fillText(config.w + " × " + config.h + " field", width - 45, 69);
  ctx.fillStyle = "#e4ecd1";
  ctx.fillRect(20, 106, width - 40, height - 247);
  ctx.drawImage(
    field,
    (width - field.width * scale) / 2,
    113,
    field.width * scale,
    field.height * scale
  );
  ctx.imageSmoothingEnabled = false;
  ctx.textAlign = "left";
  ctx.fillStyle = "#243f31";
  ctx.font = "900 26px Nunito";
  const items = [
    ["C", result.crops + " crop" + (result.crops === 1 ? "" : "s")],
    [
      "S",
      result.sprinklers + " sprinkler" + (result.sprinklers === 1 ? "" : "s"),
    ],
    [
      "H",
      result.scarecrows + " scarecrow" + (result.scarecrows === 1 ? "" : "s"),
    ],
    ["#", config.blocked.length + " reserved"],
  ];
  items.forEach(([t, label], k) => {
    const x = 48 + (k * (width - 64)) / 4;
    ctx.drawImage(art.assets[t], x, height - 126, 54, 54);
    ctx.fillText(label, x + 63, height - 89);
  });
  ctx.textAlign = "center";
  ctx.font = "700 23px Nunito";
  ctx.fillStyle = "#475f45";
  ctx.fillText(
    "Plant the sprout tiles. Each one is watered and protected.",
    width / 2,
    height - 32
  );
  return canvas;
}
$("save").onclick = () => {
  const a = document.createElement("a");
  a.download = "farm-" + config.w + "x" + config.h + ".png";
  a.href = exportImage().toDataURL();
  a.click();
};
calculate();
document.fonts.ready.then(() => inspect(-1, true));
