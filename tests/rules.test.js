const test = require('node:test');
const assert = require('node:assert');
const Y = require('../js/rules.js');

const at = (node, trail = []) => ({ node, trail });
const to = (g, k) => Y.destination(g, k).node;

test('지름길과 중앙 통과', () => {
  assert.equal(to(at(5), 'geol'), 'C');
  assert.equal(to(at(5), 'mo'), 'a4');   // 중앙을 지나치면 직진
  assert.equal(to(at('C'), 'geol'), 20); // 중앙에서 출발하면 출구 방향
  assert.equal(to(at(10), 'mo'), 'b4');
  assert.equal(to(at(4), 'gae'), 6);     // 모서리를 지나치면 바깥길
});
test('완주는 출발점을 지나야 함', () => {
  assert.equal(to(at(19), 'do'), 20);
  assert.equal(to(at(19), 'gae'), 'END');
  assert.equal(to(at(20), 'do'), 'END');
});
test('빽도', () => {
  assert.equal(Y.destination(null, 'backdo'), null);
  assert.equal(to(at(1), 'backdo'), 20);
  assert.equal(to(at(20), 'backdo'), 19);
  const g = Y.destination(at(5), 'geol');
  assert.equal(to(g, 'backdo'), 'a2');
});
test('말이 없을 때 빽도면 차례가 넘어감', () => {
  const s = Y.createGame();
  Y.addThrow(s, 'backdo');
  assert.equal(s.turn, 1);
});
test('윷·모는 모두 던진 뒤 이동', () => {
  const s = Y.createGame();
  Y.addThrow(s, 'yut');
  assert.throws(() => Y.move(s, 0, 'new'));
  Y.addThrow(s, 'do');
  Y.move(s, 1, 'new');
  assert.equal(s.turn, 0);
});
test('잡기 추가 기회, 윷으로 잡으면 중복 없음', () => {
  for (const [key, bonus] of [['gae', true], ['yut', false]]) {
    const s = Y.createGame();
    s.teams[1].groups = [{ id: 99, count: 2, node: Y.RESULTS[key].steps, trail: [] }];
    s.teams[1].waiting = 2;
    Y.addThrow(s, key);
    if (key === 'yut') Y.addThrow(s, 'do');
    const e = Y.move(s, 0, 'new');
    assert.equal(e.captured, 2);
    assert.equal(e.bonus, bonus);
    assert.equal(s.teams[1].waiting, 4);
    assert.equal(s.throwsLeft, bonus ? 1 : 0);
  }
});
test('무작위 대국: 말 수 보존, 항상 승부가 남', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 1000; n++) {
    const s = Y.createGame();
    let steps = 0;
    while (s.winner === null) {
      assert.ok(++steps < 5000);
      if (s.throwsLeft) Y.addThrow(s, Y.throwSticks(rnd).key);
      else {
        const i = s.queue.findIndex(k => Y.movesFor(s, k).length);
        const m = Y.movesFor(s, s.queue[i]);
        Y.move(s, i, m[Math.floor(rnd() * m.length)].id);
      }
      for (const t of s.teams) assert.equal(t.waiting + t.finished + t.groups.reduce((a, g) => a + g.count, 0), 4);
    }
  }
});
test('이동 경로를 칸 순서대로 반환', () => {
  assert.deepEqual(Y.destination(null, 'geol').path, [1, 2, 3]);
  assert.deepEqual(Y.destination(at(5), 'geol').path, ['a1', 'a2', 'C']);
  assert.deepEqual(Y.destination(at(19), 'geol').path, [20]);
  assert.deepEqual(Y.destination(at(1), 'backdo').path, [20]);
});
