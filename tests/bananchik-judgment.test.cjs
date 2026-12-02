const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/code/js/balanced-draft.js');
const {events, verdict, speechPlan, create} = require('../src/code/js/bananchik-judgment.js');

test('story pairs refer to the current Balanced Draft cards', () => {
  const name = id => BobrsBalance.players.find(card => card.id === id).name;
  assert.deepEqual(events.slice(0, 2).map(event => event.pair.map(name)),
    [['Грит', 'Аптека'], ['Макарыч', 'Артемон']]);
  assert.deepEqual(events.slice(2).map(event => event.remaining), [2, 0]);
});

test('punctuation sets inter-word gaps, with one hold after the last word', () => {
  const last = events.at(-1);
  for (const event of events) {
    const words = event.line.split(' ');
    const hold = event === last ? 3000 : 2000;
    const {cues, duration} = speechPlan(words, hold);
    assert.deepEqual(cues.map(cue => cue.word), words);
    assert.equal(duration - cues.at(-1).at, hold);
    cues.slice(0,-1).forEach(({word, at}, index) => {
      const expected = word.endsWith('…') ? 2000
        : word.endsWith(',') ? 1500 : word.endsWith('.') ? 1000 : 340;
      assert.equal(cues[index+1].at - at, expected, word);
    });
  }
  assert.deepEqual(speechPlan(verdict.split(' '), 2100, 760).cues.map(cue => cue.at),
    [0, 760, 2260]);
});

test('settled reconnect marks past qualifying scenes and a reset clears them', () => {
  const judgment = create();
  const teams = [['preset-3', 'preset-4'], ['preset-11', 'preset-12']]
    .map(team => team.map(id => ({id})));
  judgment.restore(teams, 1);
  assert.equal(judgment.enqueue(teams, 2), false);
  assert.equal(judgment.enqueue(teams, 0), true);
  judgment.reset();
  assert.equal(judgment.enqueue(teams, 3), true);
});

test('the Deadlock finale uses the Judgment word clock and the last coda', () => {
  const {deadlockFinale, speechPlan} = require('../src/code/js/bananchik-judgment.js');
  const words = deadlockFinale.line.split(' ');
  const {cues, duration} = speechPlan(words, 3000);
  assert.equal(duration - cues.at(-1).at, 3000);
  for (let i=0; i<cues.length-1; i++) {
    const gap = words[i].endsWith('.') ? 1000 : words[i].endsWith(',') ? 1500 : 340;
    assert.equal(cues[i+1].at - cues[i].at, gap);
  }
  assert.equal(deadlockFinale.coda, 'ДА НАЧНЁТСЯ ЗРЕЛИЩЕ');
});
