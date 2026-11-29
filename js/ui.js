(function () {
  const $ = id => document.getElementById(id);
  const NAMES = ['홍팀', '청팀'];
  const MARKS = ['홍', '청'];

  // 말판 좌표 (오른쪽 아래가 출발, 반시계 방향)
  const POS = {};
  const edge = i => 40 + i * 64;
  for (let i = 0; i < 5; i++) {
    POS[i === 0 ? 20 : i] = [edge(5), edge(5 - i)];
    POS[5 + i] = [edge(5 - i), edge(0)];
    POS[10 + i] = [edge(0), edge(i)];
    POS[15 + i] = [edge(i), edge(5)];
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  POS.C = [200, 200];
  [['a1', 5, 1 / 3], ['a2', 5, 2 / 3]].forEach(([k, n, t]) => POS[k] = mix(POS[n], POS.C, t));
  [['b1', 10, 1 / 3], ['b2', 10, 2 / 3]].forEach(([k, n, t]) => POS[k] = mix(POS[n], POS.C, t));
  POS.a3 = mix(POS.C, POS[15], 1 / 3); POS.a4 = mix(POS.C, POS[15], 2 / 3);
  POS.b3 = mix(POS.C, POS[20], 1 / 3); POS.b4 = mix(POS.C, POS[20], 2 / 3);

  let state, selected, pieceId, busy, note, again, noticeTimer;
  const COLORS = ['#e8590c', '#7b2cbf', '#0a8754', '#c2185b', '#00798c'];

  function notify(title, text) {
    clearTimeout(noticeTimer);
    const el = $('notice');
    el.querySelector('strong').textContent = title || '';
    el.querySelector('span').textContent = text || '';
    el.classList.toggle('show', Boolean(title));
    if (title) {
      noticeTimer = setTimeout(() => el.classList.remove('show'), 1900);
      if (navigator.vibrate) navigator.vibrate(60);
    }
  }
  const thrower = createThrower($('stage'));
  const party = createCelebration($('celebrate'));

  function reset() {
    thrower.reset();
    showResult(null);
    notify(null);
    party.clear();
    again = false;
    state = Yut.createGame();
    selected = null; pieceId = null; busy = false;
    note = '홍팀부터 시작해요. 윷을 던지세요!';
    render();
  }

  function showResult(info) {
    const el = $('result');
    el.className = info ? 'show' + (info.again ? ' big' : '') : '';
    el.textContent = info ? info.name + (info.again ? '!' : '') : '';
  }

  function turnEndNote(end) {
    const lost = end.discarded.length
      ? `${end.discarded.map(k => Yut.RESULTS[k].name).join('·')}: 움직일 말이 없어요. ` : '';
    return `${lost}${NAMES[state.turn]} 차례예요.`;
  }

  function onThrow() {
    if (busy || state.throwsLeft < 1 || state.winner !== null) return;
    busy = true; note = '윷을 던지는 중…'; pieceId = null;
    showResult(null);
    notify(null);
    party.clear();
    again = false;
    render();
    const result = Yut.throwSticks();
    const info = Yut.RESULTS[result.key];
    thrower.play(result.sticks, info.again, () => {
      const { turnEnd } = Yut.addThrow(state, result.key);
      showResult(info);
      note = `${info.name}!` + (info.again ? ' 한 번 더 던지세요.' : '');
      if (turnEnd) note += ' ' + turnEndNote(turnEnd);
      else if (!state.throwsLeft) note += ' 움직일 말을 고르세요.';
      busy = false;
      if (info.again) {
        again = true;
        notify(`${info.name}!`, '윷을 한 번 더 던지세요');
      }
      render();
    });
  }

  function doMove(id) {
    const mover = state.turn; // 이동 후에는 차례가 바뀔 수 있다
    const e = Yut.move(state, selected, id);
    selected = null; pieceId = null;
    const parts = [];
    if (e.captured) parts.push(`상대 말 ${e.captured}개를 잡았어요!` + (e.bonus ? ' 한 번 더!' : ''));
    if (e.stacked) parts.push('말을 업었어요.');
    if (e.finished) parts.push(`말 ${e.finished}개 완주!`);
    if (e.turnEnd) parts.push(turnEndNote(e.turnEnd));
    if (state.winner !== null) parts.push(`🎉 ${NAMES[state.winner]} 승리!`);
    again = e.bonus;
    if (state.winner !== null) { notify(null); party.win(mover, NAMES[mover]); }
    else if (e.finished) { notify(null); party.finish(mover, NAMES[mover], e.finished, state.teams[mover].finished); }
    else if (e.captured) notify('잡았다!', e.bonus ? '윷을 한 번 더 던지세요'
      : state.throwsLeft ? '남은 윷을 던지세요' : '윷·모로 잡으면 추가 던지기는 겹치지 않아요');
    note = parts.join(' ') || (state.throwsLeft ? '윷을 던지세요.' : '이어서 말을 움직이세요.');
    render();
  }

  function svg(tag, attrs, parent = $('board')) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    parent.appendChild(el);
    return el;
  }
  function label(x, y, text, attrs, parent) {
    const el = svg('text', Object.assign({ x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, attrs), parent);
    el.textContent = text;
    return el;
  }
  function clickable(el, name, handler) {
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', name);
    el.addEventListener('click', handler);
    el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); handler(); } });
  }

  // 이동 후보마다 번호와 색을 붙인다
  function describe(moves) {
    const team = state.teams[state.turn];
    return moves.map((m, i) => {
      const group = team.groups.find(g => g.id === m.id);
      const to = m.to.node;
      const enemy = state.teams[1 - state.turn].groups.some(g => g.node === to);
      const friend = team.groups.some(g => g.node === to && g.id !== m.id);
      return Object.assign({}, m, {
        color: COLORS[i % COLORS.length],
        name: group ? String(team.groups.indexOf(group) + 1) : '새',
        from: group ? group.node : null,
        action: to === 'END' ? '완주' : enemy ? '잡기' : friend ? '업기' : '',
      });
    });
  }

  function routePoints(option, index, count) {
    // 새 말은 출발점 바깥(오른쪽 아래)에서 들어온다
    const start = option.from === null ? [POS[20][0] + 18, POS[20][1] + 18] : POS[option.from];
    const points = [start].concat(option.to.path.map(node => POS[node]));
    if (option.to.node === 'END') points.push([POS[20][0] + 4, POS[20][1] + 24]);
    const shift = (index - (count - 1) / 2) * 5; // 겹치는 길은 나란히
    return points.map(([x, y]) => [x + shift, y + shift]);
  }

  // 도착 표시 위치. 같은 칸에 여러 후보가 오면 이름표를 위아래로 나눈다.
  function drawRoutes(options) {
    const used = {};
    const tags = [];
    options.forEach((o, i) => {
      const dim = pieceId !== null && pieceId !== o.id ? ' dim' : '';
      const d = routePoints(o, i, options.length).map((p, n) => (n ? 'L' : 'M') + p.join(' ')).join(' ');
      const g = svg('g', { class: 'preview' + dim });
      svg('path', { d, class: 'route', stroke: '#fff', 'stroke-width': 8, opacity: 0.85 }, g);
      svg('path', { d, class: 'route', stroke: o.color, 'stroke-width': 3 }, g);
      svg('path', { d, class: 'route flow', stroke: o.color, 'stroke-width': 6 }, g);
      tags.push({ o, dim });
    });
    return () => tags.forEach(({ o, dim }) => { // 말보다 위에 그린다
      const key = o.to.node === 'END' ? 'END' : String(o.to.node);
      const order = used[key] = (used[key] || 0) + 1;
      const [x, y] = key === 'END' ? [POS[20][0] - 42, POS[20][1] + 6] : POS[key];
      if (key !== 'END' && order === 1) {
        const target = svg('circle', { cx: x, cy: y, r: 22, class: 'target' + dim, fill: o.color, 'fill-opacity': 0.28, stroke: o.color, 'stroke-width': 4, 'stroke-dasharray': '7 4' });
        clickable(target, `${o.name} 말 이 위치로 이동`, () => pick(o));
      }
      const text = (o.name === '새' ? '새 말' : `${o.name}번`) + (o.action ? ` ${o.action}` : '');
      const width = text.length * 12 + 14;
      const tx = Math.min(396 - width / 2, Math.max(4 + width / 2, x));
      const base = key === 'END' ? y : y < 70 ? y + 30 : y - 30;
      const ty = base + (order - 1) * 24 * (y < 70 ? 1 : -1);
      const tag = svg('g', { class: 'tag' + dim });
      svg('rect', { x: tx - width / 2, y: ty - 11, width, height: 22, rx: 11, fill: o.color, stroke: '#fff', 'stroke-width': 2 }, tag);
      label(tx, ty, text, { 'font-size': 13, 'font-weight': 800, fill: '#fff' }, tag);
      clickable(tag, `${text} 이동`, () => (key === 'END' ? doMove(o.id) : pick(o)));
    });
  }

  // 도착 칸이나 이름표를 누르면 바로 이동
  function pick(option) { doMove(option.id); }

  function drawBoard(moves) {
    const options = describe(moves);
    $('board').innerHTML = '';
    svg('rect', { x: 3, y: 3, width: 394, height: 394, rx: 24, fill: '#c89455', stroke: '#7a4b24', 'stroke-width': 5 });
    svg('rect', { x: 13, y: 13, width: 374, height: 374, rx: 17, fill: '#ead3a0' });
    const line = (a, b) => svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: '#8a5a30', 'stroke-width': 3 });
    [[20, 5], [5, 10], [10, 15], [15, 20], [5, 15], [10, 20]].forEach(([a, b]) => line(POS[a], POS[b]));
    for (const key in POS) {
      const [x, y] = POS[key];
      const big = ['5', '10', '15', '20', 'C'].includes(key);
      svg('circle', { cx: x, cy: y, r: big ? 21 : 12, class: big ? 'station big' : 'station' });
      if (big) svg('circle', { cx: x, cy: y, r: 15, class: 'station-in' });
    }
    label(POS[20][0], POS[20][1], '출발', { 'font-size': 12, 'font-weight': 800, fill: '#6b4423' });

    const drawTargets = drawRoutes(options);

    state.teams.forEach((team, t) => team.groups.forEach(group => {
      const [x, y] = POS[group.node];
      const movable = t === state.turn && moves.some(m => m.id === group.id);
      const g = svg('g', { class: `piece t${t}${movable ? ' movable' : ''}${movable && pieceId === group.id ? ' selected' : ''}`, transform: `translate(${x} ${y})` });
      svg('circle', { r: 23, class: 'halo' }, g);
      svg('circle', { r: 17, class: 'body' }, g);
      label(0, 0, MARKS[t] + (group.count > 1 ? group.count : ''), {}, g);
      const option = movable && options.find(o => o.id === group.id);
      if (option) { // 도착 이름표와 같은 번호·색
        svg('circle', { cx: 15, cy: -15, r: 10, fill: option.color, stroke: '#fff', 'stroke-width': 2 }, g);
        label(15, -15, option.name, { style: 'font-size:12px' }, g);
      }
      if (movable) clickable(g, `${NAMES[t]} 말 ${group.count}개 선택`, () => { pieceId = group.id; render(); });
    }));

    drawTargets();
  }

  function render() {
    const canMove = !busy && state.winner === null && state.throwsLeft === 0;
    if (canMove) {
      if (selected === null || !state.queue[selected] || !Yut.movesFor(state, state.queue[selected]).length) {
        selected = state.queue.findIndex(k => Yut.movesFor(state, k).length);
      }
    } else selected = null;
    const moves = canMove ? Yut.movesFor(state, state.queue[selected]) : [];
    // 처음에는 모든 경로를 보여주고, 말을 고르면 그 경로를 강조한다
    if (!moves.some(m => m.id === pieceId)) pieceId = null;
    const chosen = moves.find(m => m.id === pieceId);

    $('players').innerHTML = state.teams.map((team, t) => `
      <div class="player t${t}${t === state.turn ? ' active' : ''}">
        <strong>${NAMES[t]}${t === state.turn ? ' · 차례' : ''}</strong>
        <div class="row"><span class="dots">${'<i class="dot"></i>'.repeat(team.waiting)}</span><span>대기 ${team.waiting} · 완주 ${team.finished}</span></div>
      </div>`).join('');
    $('message').textContent = chosen
      ? (chosen.to.node === 'END' ? '‘완주하기’를 누르세요.' : '표시된 도착 칸을 누르면 이동해요.')
      : moves.length ? `${note} (도착 칸을 누르면 이동)` : note;

    $('queue').innerHTML = '';
    state.queue.forEach((key, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === selected ? ' selected' : '');
      b.textContent = Yut.RESULTS[key].name;
      b.disabled = !canMove || !Yut.movesFor(state, key).length;
      b.onclick = () => { selected = i; pieceId = null; render(); };
      $('queue').appendChild(b);
    });

    const fresh = moves.find(m => m.id === 'new');
    $('newPiece').disabled = !fresh;
    $('newPiece').textContent = pieceId === 'new' ? '새 말 선택됨' : '새 말 내기';
    $('finish').hidden = !(chosen && chosen.to.node === 'END');
    $('throw').disabled = busy || state.winner !== null || state.throwsLeft === 0;
    const bonus = again && !$('throw').disabled;
    $('throw').classList.toggle('again', bonus);
    $('throw').textContent = bonus ? '한 번 더 던지기!' : '윷 던지기';
    drawBoard(moves);
  }

  $('throw').onclick = onThrow;
  $('newPiece').onclick = () => { pieceId = 'new'; render(); };
  $('finish').onclick = () => doMove(pieceId);
  let armed;
  $('restart').onclick = () => { // 실수 방지: 두 번 눌러야 새 게임
    const button = $('restart');
    const confirmed = Boolean(armed);
    clearTimeout(armed);
    armed = confirmed ? null : setTimeout(() => { armed = null; button.textContent = '새 게임'; }, 2500);
    button.textContent = confirmed ? '새 게임' : '한 번 더 누르면 초기화';
    if (confirmed) reset();
  };
  $('again').onclick = reset;
  $('closeCheer').onclick = () => party.clear();
  reset();
})();
