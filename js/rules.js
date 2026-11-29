// 윷놀이 규칙 (화면과 분리된 순수 로직)
(function (root) {
  const RESULTS = {
    backdo: { name: '빽도', steps: -1, again: false },
    do:     { name: '도', steps: 1, again: false },
    gae:    { name: '개', steps: 2, again: false },
    geol:   { name: '걸', steps: 3, again: false },
    yut:    { name: '윷', steps: 4, again: true },
    mo:     { name: '모', steps: 5, again: true },
  };
  const PIECES = 4;
  const FLAT_PROBABILITY = 0.6; // 윷가락 하나가 평평한 면(배)을 보일 확률

  // sticks[i] === true 면 평평한 면. 0번 가락이 빽도 표시 가락.
  function throwSticks(random = Math.random) {
    const sticks = [0, 1, 2, 3].map(() => random() < FLAT_PROBABILITY);
    const flat = sticks.filter(Boolean).length;
    let key = ['mo', 'do', 'gae', 'geol', 'yut'][flat];
    if (flat === 1 && sticks[0]) key = 'backdo';
    return { sticks, key };
  }

  function nextNode(node, prev, first) {
    if (node === 5 && first) return 'a1';
    if (node === 10 && first) return 'b1';
    if (node === 'C') return !first && prev === 'a2' ? 'a3' : 'b3';
    const fixed = { a1: 'a2', a2: 'C', a3: 'a4', a4: 15, b1: 'b2', b2: 'C', b3: 'b4', b4: 20, 20: 'END' };
    return node in fixed ? fixed[node] : node + 1;
  }

  // group: {node, trail} / null 이면 대기 중인 새 말. 이동할 수 없으면 null.
  function destination(group, key) {
    const { steps } = RESULTS[key];
    if (steps < 0) {
      if (!group) return null;
      const trail = group.trail.slice();
      if (group.node === 1) return { node: 20, trail: [], path: [20] };
      const back = trail.length ? trail.pop() : 19; // 20에서 기록이 없으면 19로
      return { node: back, trail, path: [back] };
    }
    let node = group ? group.node : 0;
    let trail = group ? group.trail.slice() : [];
    let prev = null;
    const path = [];
    for (let i = 0; i < steps; i++) {
      const to = node === 0 ? 1 : nextNode(node, prev, i === 0);
      if (to === 'END') return { node: 'END', trail: [], path };
      if (node !== 0) trail.push(node);
      prev = node;
      node = to;
      path.push(node);
    }
    return { node, trail, path };
  }

  function createGame() {
    return {
      turn: 0, throwsLeft: 1, queue: [], winner: null, nextId: 1,
      teams: [0, 1].map(() => ({ waiting: PIECES, finished: 0, groups: [] })),
    };
  }

  // 선택한 결과로 움직일 수 있는 말 목록. id 'new' 는 새 말.
  function movesFor(state, key) {
    const team = state.teams[state.turn];
    const sources = team.groups.slice();
    if (team.waiting > 0) sources.push(null);
    return sources.map(g => {
      const to = destination(g, key);
      return to && { id: g ? g.id : 'new', to };
    }).filter(Boolean);
  }

  function endTurnIfDone(state) {
    if (state.winner !== null || state.throwsLeft > 0) return null;
    if (state.queue.some(k => movesFor(state, k).length)) return null;
    const discarded = state.queue.slice();
    state.turn = 1 - state.turn;
    state.throwsLeft = 1;
    state.queue = [];
    return { discarded };
  }

  function addThrow(state, key) {
    if (state.winner !== null || state.throwsLeft < 1) throw new Error('지금은 던질 수 없습니다');
    state.throwsLeft--;
    state.queue.push(key);
    if (RESULTS[key].again) state.throwsLeft++;
    return { turnEnd: endTurnIfDone(state) };
  }

  function move(state, queueIndex, id) {
    // 던질 기회가 남아 있으면 먼저 모두 던진다
    if (state.winner !== null || state.throwsLeft > 0) throw new Error('지금은 이동할 수 없습니다');
    const key = state.queue[queueIndex];
    const found = key && movesFor(state, key).find(m => m.id === id);
    if (!found) throw new Error('이동할 수 없는 선택입니다');
    const team = state.teams[state.turn];
    const enemy = state.teams[1 - state.turn];
    let group;
    if (id === 'new') {
      team.waiting--;
      group = { id: state.nextId++, count: 1 };
    } else {
      group = team.groups.find(g => g.id === id);
      team.groups = team.groups.filter(g => g !== group);
    }
    state.queue.splice(queueIndex, 1);
    const event = { finished: 0, captured: 0, stacked: false, bonus: false, turnEnd: null };
    const { node, trail } = found.to;

    if (node === 'END') {
      team.finished += group.count;
      event.finished = group.count;
      if (team.finished === PIECES) {
        state.winner = state.turn;
        state.queue = [];
        return event;
      }
    } else {
      const caught = enemy.groups.find(g => g.node === node);
      if (caught) {
        enemy.groups = enemy.groups.filter(g => g !== caught);
        enemy.waiting += caught.count;
        event.captured = caught.count;
        if (!RESULTS[key].again) { // 윷·모로 잡으면 추가 기회 중복 없음
          state.throwsLeft++;
          event.bonus = true;
        }
      }
      const friend = team.groups.find(g => g.node === node);
      if (friend) {
        friend.count += group.count;
        friend.trail = trail;
        event.stacked = true;
      } else {
        team.groups.push(Object.assign(group, { node, trail }));
      }
    }
    event.turnEnd = endTurnIfDone(state);
    return event;
  }

  const api = { RESULTS, PIECES, throwSticks, destination, createGame, movesFor, addThrow, move };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Yut = api;
})(this);
