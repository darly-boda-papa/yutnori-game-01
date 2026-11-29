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

  let state, selected, pieceId, busy, note, sticks, timer;

  function reset() {
    clearTimeout(timer);
    state = Yut.createGame();
    selected = null; pieceId = null; busy = false; sticks = null;
    note = '홍팀부터 시작해요. 윷을 던지세요!';
    $('sticks').classList.remove('rolling');
    render();
  }

  function turnEndNote(end) {
    const lost = end.discarded.length
      ? `${end.discarded.map(k => Yut.RESULTS[k].name).join('·')}: 움직일 말이 없어요. ` : '';
    return `${lost}${NAMES[state.turn]} 차례예요.`;
  }

  function onThrow() {
    if (busy || state.throwsLeft < 1 || state.winner !== null) return;
    busy = true; note = '윷을 던지는 중…'; pieceId = null;
    $('sticks').classList.add('rolling');
    render();
    timer = setTimeout(() => {
      const result = Yut.throwSticks();
      sticks = result.sticks;
      const info = Yut.RESULTS[result.key];
      const { turnEnd } = Yut.addThrow(state, result.key);
      note = `${info.name}!` + (info.again ? ' 한 번 더 던지세요.' : '');
      if (turnEnd) note += ' ' + turnEndNote(turnEnd);
      else if (!state.throwsLeft) note += ' 움직일 말을 고르세요.';
      busy = false;
      $('sticks').classList.remove('rolling');
      render();
    }, 650);
  }

  function doMove(id) {
    const e = Yut.move(state, selected, id);
    selected = null; pieceId = null;
    const parts = [];
    if (e.captured) parts.push(`상대 말 ${e.captured}개를 잡았어요!` + (e.bonus ? ' 한 번 더!' : ''));
    if (e.stacked) parts.push('말을 업었어요.');
    if (e.finished) parts.push(`말 ${e.finished}개 완주!`);
    if (e.turnEnd) parts.push(turnEndNote(e.turnEnd));
    if (state.winner !== null) parts.push(`🎉 ${NAMES[state.winner]} 승리!`);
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

  function drawBoard(moves) {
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

    state.teams.forEach((team, t) => team.groups.forEach(group => {
      const [x, y] = POS[group.node];
      const movable = t === state.turn && moves.some(m => m.id === group.id);
      const g = svg('g', { class: `piece t${t}${movable ? ' movable' : ''}${movable && pieceId === group.id ? ' selected' : ''}`, transform: `translate(${x} ${y})` });
      svg('circle', { r: 23, class: 'halo' }, g);
      svg('circle', { r: 17, class: 'body' }, g);
      label(0, 0, MARKS[t] + (group.count > 1 ? group.count : ''), {}, g);
      if (movable) clickable(g, `${NAMES[t]} 말 ${group.count}개 선택`, () => { pieceId = group.id; render(); });
    }));

    // 도착 위치는 말 위에 그려서 항상 누를 수 있게 한다
    const chosen = moves.find(m => m.id === pieceId);
    if (chosen && chosen.to.node !== 'END') {
      const [x, y] = POS[chosen.to.node];
      clickable(svg('circle', { cx: x, cy: y, r: 25, class: 'target' }), '이 위치로 이동', () => doMove(chosen.id));
    }
  }

  function render() {
    const canMove = !busy && state.winner === null && state.throwsLeft === 0;
    if (canMove) {
      if (selected === null || !state.queue[selected] || !Yut.movesFor(state, state.queue[selected]).length) {
        selected = state.queue.findIndex(k => Yut.movesFor(state, k).length);
      }
    } else selected = null;
    const moves = canMove ? Yut.movesFor(state, state.queue[selected]) : [];
    if (!moves.some(m => m.id === pieceId)) pieceId = moves.length === 1 ? moves[0].id : null;
    const chosen = moves.find(m => m.id === pieceId);

    $('players').innerHTML = state.teams.map((team, t) => `
      <div class="player t${t}${t === state.turn ? ' active' : ''}">
        <strong>${NAMES[t]}${t === state.turn ? ' · 차례' : ''}</strong>
        <div class="row"><span class="dots">${'<i class="dot"></i>'.repeat(team.waiting)}</span><span>대기 ${team.waiting} · 완주 ${team.finished}</span></div>
      </div>`).join('');
    $('message').textContent = chosen
      ? (chosen.to.node === 'END' ? '‘완주하기’를 누르세요.' : '노란 점선 칸을 누르면 이동해요.') + (note ? ` (${note})` : '')
      : note;

    $('queue').innerHTML = '';
    state.queue.forEach((key, i) => {
      const b = document.createElement('button');
      b.className = 'chip' + (i === selected ? ' selected' : '');
      b.textContent = Yut.RESULTS[key].name;
      b.disabled = !canMove || !Yut.movesFor(state, key).length;
      b.onclick = () => { selected = i; pieceId = null; render(); };
      $('queue').appendChild(b);
    });

    $('sticks').innerHTML = [0, 1, 2, 3].map(i =>
      `<div class="stick${sticks && sticks[i] ? ' flat' : ''}${i === 0 ? ' mark' : ''}"></div>`).join('');

    const fresh = moves.find(m => m.id === 'new');
    $('newPiece').disabled = !fresh;
    $('newPiece').textContent = pieceId === 'new' ? '새 말 선택됨' : '새 말 내기';
    $('finish').hidden = !(chosen && chosen.to.node === 'END');
    $('throw').disabled = busy || state.winner !== null || state.throwsLeft === 0;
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
  reset();
})();
