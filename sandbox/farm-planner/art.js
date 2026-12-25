// Original pixel illustrations for the field and its legend.
window.art = (() => {
  const palette = {
    d: "#452f25",
    o: "#66422c",
    b: "#996045",
    t: "#c98147",
    y: "#ffbd49",
    f: "#ffe286",
    w: "#fff8ce",
    r: "#c3512f",
    a: "#ed7141",
    m: "#782f23",
    n: "#203e43",
    s: "#3e6874",
    k: "#7496a5",
    v: "#d6f5ef",
    c: "#5cd6ff",
    u: "#208aca",
    e: "#164c87",
    g: "#24462a",
    j: "#397035",
    l: "#7cb932",
    p: "#c8ed53",
    h: "#577d30",
    i: "#8f9c83",
    z: "#435748",
    q: "#b4b893",
  };
  const assets = {};
  function sprite(name, rows) {
    const c = document.createElement("canvas");
    c.width = c.height = 18;
    const ctx = c.getContext("2d");
    rows.forEach((row, y) =>
      [...row].forEach((a, x) => {
        if (!palette[a]) return;
        ctx.fillStyle = palette[a];
        ctx.fillRect(x, y, 1, 1);
      })
    );
    assets[name] = c;
  }
  sprite("C", [
    "",
    "",
    "",
    "",
    "",
    "...........ggggg",
    "..gggg....glpppg",
    "..gpppgg.glplljg",
    "..glplplggllljg",
    "...gjlllgjllgg",
    "....ggjjgjgg",
    "......gglg",
    "........jg",
    "........gg",
  ]);
  sprite("S", [
    "",
    "........nn",
    ".......nvcn",
    "......nvccun",
    "......ncuuen",
    ".......nnnn",
    "..nnnnnnvvnnnnnn",
    "..nvkkkvvvvkkkvn",
    "..nsssnvcccnsssn",
    "..nnnnnkuuunnnnn",
    "......nnkknn",
    "......nvkkkn",
    ".....nnkkksnn",
    "....nvvvkkkksn",
    "....nkkssssssn",
    "....nnnnnnnnnn",
  ]);
  sprite("H", [
    ".......dddd",
    "......dfyytd",
    ".....dfyyyytd",
    ".....drrrmmd",
    "...ddfyyyyyttdd",
    "..dfyyyyyyyttttd",
    "...dddddddddddd",
    ".....dfdffdyd",
    ".....dyytyyyd",
    "......ddmmdd",
    ".dddddarraamddddd",
    ".dfybarrrramobfyd",
    "..ddddaeeaamdddd",
    ".....deuuued",
    "....ddedddedd",
    ".......dtd",
    ".......dod",
    ".......ddd",
  ]);
  sprite("#", [
    "",
    "",
    "",
    "....zzzzzzzz",
    "...zqqqqqiiizz",
    "..zqqqqqiiiiiiz",
    "..ziiiiiiiiizz",
    "...zzzzzzzzz",
    "........zzzzzz",
    "....zzzzqqqqiiz",
    "...zqqqziiiiiiz",
    "..zqqiizzzzzzz",
    "..ziiiiz",
    "...zzzz",
  ]);
  function paintScene() {
    const canvas = document.getElementById("scene");
    const ctx = canvas.getContext("2d");
    const W = (canvas.width = Math.round(canvas.clientWidth / 2.5)),
      Y = (canvas.height = 48);
    let state = 500;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    const sky = ctx.createLinearGradient(0, 0, 0, Y);
    sky.addColorStop(0, "#aadeea");
    sky.addColorStop(0.87, "#fff0bb");
    rect(0, 0, W, Y, sky);
    function cloud(x, y) {
      const c = "#fffde9";
      rect(x, y, 36, 2, c);
      rect(x + 4, y - 2, 23, 3, c);
      rect(x + 8, y - 4, 15, 3, c);
      rect(x + 10, y - 6, 10, 2, c);
      rect(x + 12, y - 7, 6, 1, c);
      rect(x + 23, y - 3, 7, 4, c);
      rect(x + 27, y - 2, 5, 3, c);
      rect(x + 4, y + 2, 27, 1, "#e1f3e3");
      rect(x - 5, y + 1, 3, 1, c);
    }
    for (let x = -12; x < W; x += 50 + Math.floor(random() * 40))
      cloud(x, 10 + random() * 14);
    const barn = W > 310 ? W / 2 + Math.min(70, W * 0.14) : W - 46;
    function hill(x, y, w, color) {
      for (let i = -w; i <= w; i++) {
        const top = y + Math.floor((i / w) ** 2 * 18);
        rect(x + i, top, 1, 48 - top, color);
      }
    }
    for (let x = -16; x < W + 52; x += 73)
      hill(x, 24 + random() * 10, 76, "#87c7ae");
    for (let x = -48; x < W + 52; x += 62)
      hill(x, 30 + random() * 4, 66, "#69b590");
    for (let x = 0; x < W; x += 5) {
      const y = Math.floor(33 + random() * 5);
      rect(x, y, 6, 8, "#549676");
      rect(x + 2, y - 1, 3, 2, "#549676");
    }
    rect(0, 38, W, 10, "#8fbd4f");
    for (let x = 0; x < W; x += 2)
      rect(x, 38 + random() * 6, 1 + Math.floor(random() * 4), 1, "#b9d966");
    // Meadow fence.
    for (let x = barn - 43; x < barn + 49; x += 10) {
      for (const y of [39, 42]) {
        rect(x, y, 10, 2, "#965036");
        rect(x, y, 10, 1, "#ffd387");
      }
      rect(x, 37, 3, 8, "#854b32");
      rect(x, 37, 2, 7, "#f5b65c");
      rect(x, 37, 2, 2, "#ffdb85");
    }
    function tree(x, y) {
      const green = "#296046",
        dark = "#254935";
      rect(x - 2, y - 11, 5, 12, dark);
      rect(x - 1, y - 10, 3, 10, "#925236");
      for (let k = 0; k < 3; k++) {
        const b = y - 4 - k * 6,
          r = 10 - k * 2;
        for (let j = 0; j < 12; j++) {
          const w = Math.max(0, Math.round(r * (1 - j / 12)));
          rect(x - w - 1, b - j, 2 * w + 3, 1, dark);
          if (j > 0) rect(x - w, b - j, 2 * w + 1, 1, green);
          if (j >= 3)
            rect(
              x - w,
              b - j,
              Math.max(1, w + Math.round(w * 0.5)),
              1,
              k === 2 ? "#67a93b" : "#478936"
            );
          if (j > 6) rect(x - w, b - j, Math.max(1, w), 1, "#93c746");
        }
      }
    }
    if (W > 440) {
      tree(11, 45);
      tree(W - 23, 42);
      tree(W - 8, 47);
    }
    tree(barn + 24, 43);
    // Silo and barn.
    function building(x, y, rows) {
      rows.forEach((row, dy) =>
        [...row].forEach((v, dx) => {
          if (palette[v]) rect(x + dx, y + dy, 1, 1, palette[v]);
        })
      );
    }
    building(barn + 8, 10, [
      "....nnnn",
      "..nnvvkknn",
      ".nvkkkssskn",
      "nvkkksssssnn",
      "nnnnnnnnnnnn",
      ".dwwffyyyyd",
    ]);
    rect(barn + 9, 15, 10, 28, "#744134");
    rect(barn + 10, 15, 8, 27, "#c45434");
    rect(barn + 10, 15, 3, 26, "#eb7949");
    for (let y = 18; y < 42; y += 6) rect(barn + 10, y, 8, 1, "#8c3929");
    rect(barn - 13, 27, 27, 17, "#553435");
    rect(barn - 12, 28, 25, 15, "#b6432c");
    for (let x = -12; x < 12; x += 3) rect(barn + x, 28, 2, 14, "#e7653b");
    for (let i = 0; i < 15; i++) {
      const r = Math.min(
        16,
        Math.round(i * 1.55) - (i > 8 ? Math.round((i - 8) * 0.8) : 0)
      );
      rect(barn - r - 2, 14 + i, 2 * r + 5, 1, "#563639");
      rect(barn - r - 1, 15 + i, 2 * r + 3, 1, "#913427");
      if (i > 1) rect(barn - r + 1, 16 + i, 2 * r - 1, 1, "#ffbb65");
      if (i > 3) rect(barn - r + 2, 17 + i, 2 * r - 3, 1, "#cf4833");
    }
    rect(barn - 3, 21, 7, 7, "#ffdc92");
    rect(barn - 2, 22, 5, 5, "#633136");
    rect(barn - 2, 24, 5, 1, "#ba4b33");
    rect(barn, 22, 1, 5, "#ba4b33");
    rect(barn - 7, 31, 15, 13, "#703436");
    rect(barn - 6, 31, 13, 13, "#ffe4a1");
    rect(barn - 5, 32, 11, 12, "#8f3328");
    for (let i = 0; i < 11; i++) {
      rect(barn - 5 + i, 32 + i, 1, 2, "#ffcc81");
      rect(barn + 5 - i, 32 + i, 1, 2, "#ffcc81");
    }
    rect(barn, 32, 1, 11, "#ffd887");
    rect(barn - 12, 31, 2, 12, "#ffe092");
    rect(barn + 11, 31, 2, 12, "#ffe092");
    tree(barn - 21, 45);
    for (let x = 0; x < W; x += 2) {
      const h = Math.floor(random() * 3) + 2;
      rect(x, 48 - h, 2, h, "#589044");
      if (random() > 0.82) rect(x, 48 - h, 1, 1, "#fff8ba");
    }
  }
  return { assets, paintScene };
})();
