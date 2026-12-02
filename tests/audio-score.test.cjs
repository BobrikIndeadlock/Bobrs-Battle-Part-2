const {test} = require('node:test');
const assert = require('node:assert/strict');
const {mix, priorities, judgmentVariants} = require('../src/code/js/audio-score.js');

test('five draft intensities layer instruments while retaining each lower stem and tempo group', () => {
  const count = pick => mix('draft',pick,null).stems.filter(stem=>stem.bus==='music');
  assert.deepEqual(Array.from({length:11},(_,pick)=>count(pick).length),[1,1,2,2,3,3,4,4,5,5,5]);
  assert.deepEqual(count(0),count(9).slice(0,1));
  assert.equal(mix('draft',9,null).group,'draft');
});

test('one deity motif continues across events and cinematic playback clears every background bus', () => {
  assert.ok(priorities.film > priorities.story && priorities.story > priorities.pick &&
    priorities.pick > priorities.connection);
  const variants = ['reveal',...Object.values(judgmentVariants)];
  for (const variant of variants) {
    const active = {kind:'story',scene:'bananchik-'+variant};
    const result = mix('draft',9,active);
    assert.equal(result.group,'bananchik');
    assert.deepEqual(result.stems.map(stem=>stem.id),['bananchik-motif','bananchik-'+variant]);
  }
  for(const scene of ['intake','draft','approach','deadlock'])
    assert.deepEqual(mix(scene,7,{kind:'film'}).stems,[]);
  assert.deepEqual(mix('draft',3,{kind:'story',scene:'quiet'}).stems,[]);
  assert.ok(mix('draft',9,{kind:'pick'}).stems[0].level < mix('draft',9,{kind:'connection'}).stems[0].level);
});
