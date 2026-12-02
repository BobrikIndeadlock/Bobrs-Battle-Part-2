const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

const moduleStub = { exports: {} };
vm.runInNewContext(fs.readFileSync('src/code/js/chronos-rebirth.js','utf8'),{
  matchMedia: () => ({}),window:{},module:moduleStub,
});
const { speechPlan, lines } = moduleStub.exports;

test('all written commas get exactly 1500ms, including the comma inside the sentence', () => {
  const pauses = [];
  for (const [part,paragraphs] of lines.entries()) {
    const { cues,duration } = speechPlan(paragraphs.map(line=>line.split(' ')),part===1);
    assert.equal(duration-cues.at(-1).at,2000);
    for(const [index,cue] of cues.slice(0,-1).entries()) {
      if(cue.word.endsWith(',')) {
        assert.equal(cues[index+1].at-cue.at,1500);
        pauses.push(cue.word);
      }
    }
  }
  assert.equal(pauses.join('|'),'Ничтожества,|рекламой,|того,|развлечь,|выйдет,');
});

test('the verdict is slower than the original 340ms word rhythm', () => {
  const {cues}=speechPlan(lines[1].map(line=>line.split(' ')),true);
  assert.equal(cues[1].at-cues[0].at,340);
  assert.equal(cues.at(-2).at-cues.at(-3).at,640);
  assert.equal(cues.at(-1).at-cues.at(-2).at,640);
});
