// 완주·승리 축하 연출
(function (root) {
  const COLORS = ['#ffc83d', '#ff6b6b', '#4dabf7', '#69db7c', '#f783ac', '#fff3bf'];
  const rand = (a, b) => a + Math.random() * (b - a);

  function createCelebration(layer) {
    let timers = [];
    const box = layer.querySelector('.cheer');
    const pieces = layer.querySelector('.confetti');
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));

    function clear() {
      timers.forEach(clearTimeout);
      timers = [];
      pieces.innerHTML = '';
      layer.className = '';
    }

    function particle(frames, options, color, round) {
      const el = document.createElement('i');
      el.style.background = color;
      if (round) el.className = 'spark';
      pieces.appendChild(el);
      el.animate(frames, Object.assign({ fill: 'both' }, options)).onfinish = () => el.remove();
    }

    // 한 지점에서 사방으로 터지는 폭죽
    function burst(x, y, count) {
      const color = COLORS[Math.floor(rand(0, COLORS.length))];
      for (let i = 0; i < count; i++) {
        const angle = i / count * Math.PI * 2;
        const far = rand(55, 125);
        const dx = x + Math.cos(angle) * far, dy = y + Math.sin(angle) * far;
        particle([
          { transform: `translate(${x}px, ${y}px) scale(1.3)`, opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 1, offset: 0.65 },
          { transform: `translate(${dx}px, ${dy + 45}px) scale(.2)`, opacity: 0 },
        ], { duration: rand(800, 1200), easing: 'cubic-bezier(.2,.7,.4,1)' }, i % 3 ? color : '#fff', true);
      }
    }

    // 위에서 흩날리는 색종이
    function rain(count, spread) {
      const w = layer.clientWidth, h = layer.clientHeight;
      for (let i = 0; i < count; i++) {
        const x = rand(0, w), sway = rand(-70, 70), turn = rand(360, 1200);
        particle([
          { transform: `translate(${x}px, -20px) rotate(0deg) rotateX(0deg)` },
          { transform: `translate(${x + sway}px, ${h + 30}px) rotate(${turn}deg) rotateX(${turn * 2}deg)` },
        ], { duration: rand(1700, 3200), delay: rand(0, spread), easing: 'linear' }, COLORS[i % COLORS.length]);
      }
    }

    function show(kind, title, text, team) {
      clear();
      layer.className = `show ${kind} t${team}`;
      box.querySelector('strong').textContent = title;
      box.querySelector('span').textContent = text;
      if (navigator.vibrate) navigator.vibrate(kind === 'win' ? [90, 60, 90, 60, 200] : 80);
      if (reduced()) return;
      const w = layer.clientWidth, h = layer.clientHeight;
      if (kind === 'win') {
        rain(150, 2500);
        for (let i = 0; i < 9; i++) later(() => burst(rand(w * 0.15, w * 0.85), rand(h * 0.1, h * 0.45), 26), i * 420);
      } else {
        rain(45, 300);
        burst(w * 0.22, h * 0.42, 18);
        later(() => burst(w * 0.78, h * 0.42, 18), 220);
      }
    }

    return {
      clear,
      finish(team, name, count, total) {
        show('finish', `🏁 ${count > 1 ? `말 ${count}개 ` : ''}완주!`, `${name} ${total} / 4`, team);
        later(clear, 2300);
      },
      win(team, name) { show('win', `${name} 승리!`, '말 4개가 모두 완주했어요', team); },
    };
  }
  root.createCelebration = createCelebration;
})(this);
