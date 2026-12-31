// The interactive parts of "How we made these pictures". Without JavaScript the page shows the pictures side by side and all the answers.
(() => {
  const words = JSON.parse(document.getElementById("words").textContent);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const number = (v, digits = 0) => v.toLocaleString(words.lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const rad = Math.PI / 180;
  // run a loop only while its scene is on the screen
  const whileSeen = (el, tick) => {
    let id = 0, last = 0;
    const loop = (now) => { tick(Math.min(0.05, (now - last) / 1000)); last = now; id = requestAnimationFrame(loop); };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id);
      if (e.isIntersecting && !calm.matches) { last = performance.now(); id = requestAnimationFrame(loop); }
    }).observe(el);
  };

  // --- questions with two answers
  for (const [id, text] of [["check", words.check], ["quiz", words.quiz]]) {
    const bench = document.getElementById(id), questions = all(".question", bench);
    for (const q of questions)
      for (const button of all(".answers button", q))
        button.addEventListener("click", () => {
          if (q.classList.contains("done")) return;
          const good = button.value === q.dataset.answer;
          q.classList.add("done", good ? "good" : "bad");
          button.classList.add("picked");
          button.setAttribute("aria-pressed", "true");
          $(".verdict", q).textContent = good ? text.right : text.wrong;
          if (questions.every((x) => x.classList.contains("done")))
            $(".score", bench).textContent = fill(text.score, { n: questions.filter((x) => x.classList.contains("good")).length });
        });
  }

  // --- the balloon railway; the numbers are those of the physics notes
  {
    const bench = document.getElementById("balloon"), form = $("form", bench), t = words.balloon;
    const SPARE = 500, PERSON = 75 * 9.81, UP = 4620, AREA = (Math.PI * 10.52 ** 2) / 4;
    const balloon = $(".balloon", bench), hill = $(".hill", bench), masts = $(".masts", bench), car = $(".car", bench), wind = $(".wind-lines", bench);
    let state = {}, way = 0, blow = 0, tilt = 0;
    const update = () => {
      const v = +form.wind.value, out = +form.out.value, slope = +form.slope.value * rad;
      const spare = SPARE + out * PERSON, pull = spare * Math.sin(slope) - 0.02 * spare * Math.cos(slope);
      const drag = 0.5 * 1.225 * 0.56 * AREA * v * v, push = drag * Math.cos(slope), lean = Math.atan(drag / UP) / rad;
      state = { v, lean, climbs: pull > push, slope: +form.slope.value };
      form.wind.previousElementSibling.textContent = fill(t.ms, { v: number(v, 1) });
      form.wind.setAttribute("aria-valuetext", form.wind.previousElementSibling.textContent);
      form.out.previousElementSibling.textContent = out;
      const put = (key, text) => { $(`[data-out=${key}]`, bench).textContent = text; };
      put("pull", fill(t.newton, { v: number(pull) }));
      put("push", fill(t.newton, { v: number(push) }));
      put("lean", fill(t.degree, { v: number(lean) }));
      $(".state", bench).textContent = `${state.climbs ? t.climbs : t.stalls}${out ? ` ${fill(t.lighter, { n: number(spare), kg: number(spare / 9.81) })}` : ""}`;
      all(".head", bench).forEach((head, i) => head.classList.toggle("gone", i >= 4 - out));
      hill.setAttribute("transform", `rotate(${-state.slope})`);
      all(".mast", hill).forEach((mast) => mast.setAttribute("transform", `rotate(${state.slope})`)); // upright on any slope
      if (calm.matches) { tilt = lean; pose(); }
    };
    const pose = () => {
      balloon.setAttribute("transform", `translate(0 -26) rotate(${-tilt})`);
      masts.setAttribute("transform", `translate(${-way} 0)`);
      wind.setAttribute("opacity", state.v ? 0.75 : 0);
      all("path", wind).forEach((line, i) => line.setAttribute("transform", `translate(${-((blow + i * 137) % 1200) + 400} 0)`));
      $(".trolley", car).setAttribute("transform", `rotate(${-state.slope})`);
    };
    form.addEventListener("input", update);
    update();
    tilt = state.lean;
    pose();
    whileSeen(bench, (dt) => {
      tilt += (state.lean - tilt) * Math.min(1, dt * 6);
      if (state.climbs) way = (way + dt * 46) % 320;
      blow += dt * state.v * 60;
      pose();
    });
  }

  // --- the umbrella table
  {
    const bench = document.getElementById("table"), form = $("form", bench), t = words.table;
    const UMBRELLA = 1.8, MILK = 1.03, G = 9.81;
    const table = $(".table", bench), things = $(".things", bench), box = $("rect", things);
    const update = () => {
      const x = +form.milk.value, m = +form.things.value, d = +form.side.value;
      const milk = Math.max(0, (MILK * G * (x - d)) / 100), hold = ((m + UMBRELLA) * G * d) / 100, tips = milk > hold;
      form.milk.previousElementSibling.textContent = fill(t.cm, { v: number(x, x % 1 ? 1 : 0) });
      form.things.previousElementSibling.textContent = fill(t.kg, { v: number(m, 1) });
      for (const input of [form.milk, form.things]) input.setAttribute("aria-valuetext", input.previousElementSibling.textContent);
      $("[data-out=milk]", bench).textContent = fill(t.nm, { v: number(milk, 1) });
      $("[data-out=hold]", bench).textContent = fill(t.nm, { v: number(hold, 1) });
      $(".state", bench).textContent = `${tips ? t.tips : t.stands}${x === 47.5 ? ` ${t.edge}` : ""}`;
      const foot = 500 + d * 6, other = 500 - (40.5 - d) * 6;
      $(".legs", bench).setAttribute("d", `M500 380L${foot} 520M500 380L${other} 520`);
      $(".tip-line", bench).setAttribute("d", `M${foot} 520V190`);
      table.style.setProperty("--foot", `${foot}px`);
      table.classList.toggle("tipped", tips);
      $(".milk", bench).setAttribute("transform", `translate(${500 + x * 6} 0)`);
      const side = Math.sqrt(m) * 38;
      things.style.display = m && x > 8 ? "" : "none";
      box.setAttribute("x", 500 - side * 0.65); box.setAttribute("width", side * 1.3);
      box.setAttribute("y", 120 - side); box.setAttribute("height", side);
      $("text", things).textContent = m >= 1 ? fill(t.kg, { v: number(m, 1) }) : "";
      $("text", things).setAttribute("y", 127 - side / 2);
    };
    form.addEventListener("input", update);
    update();
  }

  // --- curtains
  // where the slider stands at first: just before what was added, so that the difference is on the screen at once
  const START = { behrens: 12, goebel: 8, grediger: 5, straus: 4, boyle: 8, yagn: 45, suter: 40, bird: 30, signs: 60, leg: 20, device: 15, weight: 80 };
  for (const curtain of all(".curtain")) {
    const pair = $(".pair", curtain), input = $("input", pair);
    const set = (v) => { input.value = v; pair.style.setProperty("--cut", `${v}%`); pair.classList.toggle("no-a", v < 32); pair.classList.toggle("no-b", v > 68); };
    input.addEventListener("input", () => set(input.value));
    all(".ends button", curtain).forEach((b) => b.addEventListener("click", () => set(b.dataset.to)));
    curtain.start = set;
    set(START[curtain.dataset.start] ?? 50);
  }
  {
    const bench = document.getElementById("curtain"), form = $("form", bench), t = words.curtain;
    const sides = all(".side", bench), ends = all(".ends button", bench), choices = all(".pick button", bench);
    let picture = "goebel";
    const show = () => {
      form.pair.value.split("-").forEach(async (stage, i) => {
        const image = $("img", sides[i]), name = t.stages[stage], src = `${words.up}made/${picture}-${stage}.webp`, next = new Image();
        image.dataset.next = next.src = src;
        await next.decode().catch(() => {}); // the old picture stays until the new one is there
        if (image.dataset.next !== src) return;
        image.src = src;
        image.alt = `${words.curtainNames[picture]}. ${name}`;
        $("b", sides[i]).textContent = ends[i].textContent = name;
      });
      $(".curtain", bench).start(START[picture]);
      choices.forEach((b) => b.setAttribute("aria-pressed", b.dataset.picture === picture));
      $(".note", bench).textContent = t.notes[picture];
    };
    let chosen = false; // whether the reader has picked the two versions
    form.addEventListener("change", () => { chosen = true; show(); });
    choices.forEach((b) => b.addEventListener("click", () => {
      picture = b.dataset.picture;
      // a detail is worth looking at where the model erred
      if (!chosen) form.pair.value = b.parentElement === all(".pick", bench)[1] ? "model-final" : "photo-final";
      show();
    }));
  }

  // --- the hat: 0 ready, 1 bowed, 2 upright again, 3 risen, 4 turned, 5 back
  {
    const bench = document.getElementById("hat"), t = words.hat, range = $(".player input", bench), play = $(".play", bench);
    const moments = all(".moments button", bench);
    const part = (v, a, b) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    const along = (v, stops) => {
      let i = stops.findIndex(([at]) => at > v);
      if (i < 0) return stops.at(-1)[1];
      if (!i) return stops[0][1];
      const [a, x] = stops[i - 1], [b, y] = stops[i];
      return x + (y - x) * part(v, a, b);
    };
    const transform = (selector, value) => $(selector, bench).setAttribute("transform", value);
    let at = 0, id = 0;
    // the angle of the long arm, clockwise from the right: on the stud, on the pin, under the plate, under the post, in the cross-slot, on the stud
    const ARM = [[0, 8.6], [0.62, 8.6], [0.85, 41], [1.8, 41], [2, 88], [3, 225], [4, 300], [5, 368.6]];
    const draw = () => {
      const bow = part(at, 0, 0.7) - part(at, 1.1, 1.85), arm = along(at, ARM), swing = 17 * bow;
      // the short arm lifts the guide-plate by the stud, then the long one lifts the pin of the post
      const plate = arm < 88 ? 0 : arm < 121 ? clamp(10 + 63 * Math.sin((arm - 98) * rad), 0, 35) : 35;
      const post = arm < 157 ? plate : Math.min(160, 73 + 88 * Math.tan((Math.min(arm, 225) - 180) * rad));
      const drop = 1 - part(at, 4.1, 4.75), lift = Math.max(post, plate) * drop, turn = 360 * part(at, 3, 4);
      $(".bust", bench).style.transform = `rotate(${-20 * bow}deg)`;
      transform(".lifted", `translate(0 ${(-lift * 69) / 160})`);
      const angle = (turn + 90) * rad, mark = $(".mark", bench); // on the brim, at first over the nape
      mark.setAttribute("cx", 387 + 365 * Math.sin(angle));
      mark.setAttribute("cy", 458 + 26 * Math.cos(angle));
      mark.setAttribute("opacity", Math.cos(angle) > -0.1 ? 1 : 0.15);
      transform(".works .weight", `rotate(${swing} 45 127)`);
      const slide = 56 * Math.sin(swing * rad);
      transform(".works .rod", `translate(${slide} 0)`);
      transform(".works .rocker", `rotate(${Math.asin(slide / 88) / rad} 347 162)`);
      transform(".works .arms", `rotate(${arm} 203 105)`);
      transform(".works .n5", `rotate(${-arm} 290 105)`); // the number stays upright
      transform(".works .big-wheel", `rotate(${arm} 203 105)`);
      transform(".works .small-wheel", `rotate(${(-arm * 18) / 15} 195 161)`); // 18 teeth drive 15
      transform(".works .guide", `translate(0 ${-plate * drop})`);
      transform(".works .post", `translate(0 ${-lift})`);
      const pin = $(".works .post .pin", bench);
      pin.setAttribute("cx", 110 + 14 * Math.sin(turn * rad));
      pin.setAttribute("opacity", Math.cos(turn * rad) > -0.2 ? 1 : 0.15);
      range.value = at;
      const now = Math.min(5, Math.round(at));
      range.setAttribute("aria-valuetext", t.steps[now]);
      moments.forEach((b, i) => (i === now ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    };
    const stop = () => { cancelAnimationFrame(id); id = 0; play.textContent = t.play; };
    const go = (goal) => {
      stop();
      if (calm.matches) { at = goal; draw(); return; }
      play.textContent = t.stop;
      let last = performance.now();
      const step = (now) => {
        const speed = 0.62 * Math.max(1, Math.abs(goal - at));
        at = goal > at ? Math.min(goal, at + ((now - last) / 1000) * Math.min(0.62, speed)) : Math.max(goal, at - ((now - last) / 1000) * 3);
        last = now;
        draw();
        if (at === goal) stop(); else id = requestAnimationFrame(step);
      };
      id = requestAnimationFrame(step);
    };
    play.addEventListener("click", () => {
      if (id) return stop();
      if (calm.matches) { at = at >= 5 ? 0 : Math.floor(at) + 1; draw(); return; }
      if (at >= 5) at = 0;
      go(5);
    });
    range.addEventListener("input", () => { stop(); at = +range.value; draw(); });
    moments.forEach((b, i) => b.addEventListener("click", () => go(i)));
    draw();
  }
})();
