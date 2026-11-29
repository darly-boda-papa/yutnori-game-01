// 윷 던지기 연출 (결과는 rules.js 가 정하고, 여기서는 보여주기만 한다)
(function (root) {
  const rand = (a, b) => a + Math.random() * (b - a);
  const sign = () => (Math.random() < 0.5 ? -1 : 1);
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = t => Math.min(1, Math.max(0, t));
  const smooth = t => t * t * (3 - 2 * t);

  // 평평한 면 1장 + 둥근 등(좁은 면 여러 장) + 양 끝 반원 마개
  function halfCylinder() {
    const R = 15, N = 12, DEPTH = 7, half = Math.PI / (2 * N);
    const width = 2 * R * Math.sin(half) + 0.9;
    let html = `<div class="face flat" style="transform:translateZ(${DEPTH}px)"></div>`;
    for (let k = 0; k < N; k++) {
      const angle = -90 + (k + 0.5) * 180 / N;
      const light = Math.round(14 + 43 * Math.pow(Math.cos(angle * Math.PI / 180), 3) + (k < N / 2 ? 3 : -2));
      html += `<div class="strip" style="width:${width}px;margin-left:${-width / 2}px;background-color:hsl(25 55% ${light}%);` +
        `transform:translateZ(${DEPTH}px) rotateY(${180 + angle}deg) translateZ(${R * Math.cos(half)}px)"></div>`;
    }
    for (const end of ['top', 'bottom']) html += `<div class="cap ${end}"></div>`;
    return html;
  }

  function createThrower(stage) {
    const els = [0, 1, 2, 3].map(i => {
      const el = document.createElement('div');
      el.className = 'stick' + (i === 0 ? ' mark' : '');
      el.innerHTML = `<div class="shadow"></div><div class="body">${halfCylinder()}</div>`;
      stage.appendChild(el);
      return el;
    });
    let frame = 0;
    let poses;

    // x, y: 착지면 위치 / h: 공중 높이 / roll: 긴 축 회전 / spin: 평면 회전 / tilt: 앞뒤 기울기
    function draw(i, p) {
      const [shadow, body] = els[i].children;
      const base = `translate(${p.x}px, ${p.y}px)`;
      const size = 1 + p.h / 440;
      shadow.style.transform = `${base} translate(${4 + p.h * 0.12}px, ${6 + p.h * 0.08}px) rotate(${p.spin}deg) scale(${1 - p.h / 420})`;
      shadow.style.opacity = 0.5 - p.h / 400;
      body.style.transform = `${base} translateY(${-p.h}px) scale3d(${size}, ${size}, ${size}) rotate(${p.spin}deg) rotateX(${p.tilt - 14}deg) rotateY(${p.roll}deg)`;
      els[i].style.zIndex = Math.round(p.h) + 1;
    }

    function reset() {
      cancelAnimationFrame(frame);
      stage.classList.remove('shake');
      poses = [0, 1, 2, 3].map(i => ({ x: (i - 1.5) * 46, y: 8, h: 0, roll: 166, spin: rand(-5, 5), tilt: 0 }));
      poses.forEach((p, i) => draw(i, p));
    }

    function shake() {
      stage.classList.remove('shake');
      void stage.offsetWidth; // 애니메이션 다시 시작
      stage.classList.add('shake');
    }

    function play(sticks, slow, done) {
      cancelAnimationFrame(frame);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const width = stage.clientWidth;
      const lane = Math.min(84, (width - 50) / 4);
      const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5); // 착지 순서
      const gather = reduced ? 0 : 230;
      const apex = Math.max(40, stage.clientHeight * 0.3);

      const plans = [0, 1, 2, 3].map(i => {
        const rank = order.indexOf(i);
        const last = rank === 3;
        const start = poses[i];
        const hold = { x: (i - 1.5) * 13 + rand(-3, 3), y: stage.clientHeight * 0.24, h: 0, spin: rand(-14, 14), tilt: 0 };
        const rest = {
          x: (lanes[i] - 1.5) * lane + rand(-7, 7), y: rand(8, 24), h: 0,
          spin: rand(-30, 30), tilt: 0,
        };
        const turns = sign() * Math.floor(rand(3, 7)) * 360;
        rest.lean = rand(8, 17) * sign(); // 살짝 기울여 반원통 옆면이 보이게
        rest.roll = turns + (sticks[i] ? 0 : 180) + rest.lean; // 평평한 면 0도, 둥근 면 180도
        const flight = reduced ? 1 : 680 + rank * 130 + rand(0, 70) + (last && slow ? 750 : 0);
        return {
          start, hold, rest, flight, last, landed: false,
          height: apex * rand(0.7, 1.15),
          drift: rand(-45, 45), spins: sign() * 360 * Math.floor(rand(0, 3)),
          tumbles: sign() * 360 * Math.floor(rand(1, 3)), wobble: rand(18, 34) * sign(),
        };
      });
      const settle = reduced ? 0 : 520;
      const total = gather + Math.max(...plans.map(p => p.flight)) + settle;
      let begin;

      function step(now) {
        if (begin === undefined) begin = now;
        const time = now - begin;
        plans.forEach((plan, i) => {
          const { start, hold, rest } = plan;
          let p;
          if (time < gather) { // 1) 손에 모으기
            const t = smooth(time / gather);
            p = {};
            for (const k of ['x', 'y', 'h', 'spin', 'tilt']) p[k] = mix(start[k], hold[k], t);
            p.roll = start.roll;
            p.x += Math.sin(time / 18 + i * 2) * 3 * t;
          } else if (time < gather + plan.flight) { // 2) 던져 올리기
            let t = (time - gather) / plan.flight;
            if (slow && plan.last && !reduced) t = 1 - Math.pow(1 - t, 1.7); // 끝에서 느리게
            const arc = 4 * t * (1 - t);
            const outward = 1 - Math.pow(1 - t, 2);
            p = {
              x: mix(hold.x, rest.x, outward) + Math.sin(Math.PI * t) * plan.drift,
              y: mix(hold.y, rest.y, outward),
              h: arc * plan.height,
              roll: mix(start.roll, rest.roll, t),
              spin: mix(hold.spin, rest.spin + plan.spins, t), // spins 는 360의 배수라 착지 때 어긋나지 않는다
              tilt: mix(0, plan.tumbles, t),
            };
          } else { // 3) 튕기고 흔들리다 멈추기
            if (!plan.landed) { plan.landed = true; if (!reduced) shake(); }
            const t = settle ? clamp((time - gather - plan.flight) / settle) : 1;
            const decay = Math.pow(1 - t, 2);
            p = {
              x: rest.x, y: rest.y,
              h: Math.abs(Math.sin(t * Math.PI * 2.5)) * 24 * decay,
              roll: rest.roll + Math.sin(t * Math.PI * (plan.last ? 5 : 4)) * plan.wobble * (1 - t),
              spin: rest.spin + Math.sin(t * Math.PI * 3) * 9 * decay,
              tilt: plan.tumbles,
            };
          }
          draw(i, p);
          poses[i] = p;
        });
        if (time < total) frame = requestAnimationFrame(step);
        else {
          plans.forEach((plan, i) => { poses[i] = Object.assign({}, plan.rest, { roll: (sticks[i] ? 0 : 180) + plan.rest.lean }); draw(i, poses[i]); });
          done();
        }
      }
      frame = requestAnimationFrame(step);
    }

    reset();
    return { play, reset };
  }
  root.createThrower = createThrower;
})(this);
