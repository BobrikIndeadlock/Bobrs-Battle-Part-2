const assert = require('node:assert/strict');
const test = require('node:test');
require('../src/code/js/balanced-draft.js');
const {pairs, eligible, create} = require('../src/code/js/character-connections.js');
const names = new Map(BobrsBalance.players.map(card=>[card.id,card.name]));
const cards = (...ids) => ids.map(id=>({id}));

test('only the four requested pairs and their two modes are registered', () => {
  assert.deepEqual(pairs.map(pair=>pair.cards.map(id=>names.get(id))),[
    ['Грит','Аптека'], ['Макарыч','Артемон'], ['Павел','Мишаня'], ['Аптека','Митя'],
  ]);
  assert.equal(new Set(pairs.map(pair=>pair.id)).size,4);
  for(const pair of pairs){
    const [a,b]=pair.cards;
    assert.equal(eligible([cards(a),[]]).length,0);
    for(const teams of [[cards(a,b),[]],[[],cards(a,b)]])
      assert.equal(eligible(teams)[0].animation,pair.alliance);
    for(const teams of [[cards(a),cards(b)],[cards(b),cards(a)]])
      assert.equal(eligible(teams)[0].animation,pair.rivalry);
    assert.ok(pair.duration>=3000&&pair.duration<=5000);
  }
});

test('one Apteka pick can queue two links in registry order without touching rosters', () => {
  const teams=[cards('preset-3','preset-10'),cards('preset-4')];
  const before=JSON.stringify(teams);
  assert.deepEqual(eligible(teams).map(link=>[link.pair.id,link.mode]),[
    ['inseparable','rivalry'], ['right-hand','rivalry'],
  ]);
  assert.equal(JSON.stringify(teams),before);
});

test('settled snapshots suppress redisplay and a new draft clears activation', () => {
  const director=create();
  const teams=[cards('preset-3','preset-4'),cards('preset-10')];
  director.restore(teams);
  assert.equal(director.enqueue(teams),false);
  director.reset();
  assert.equal(director.enqueue(teams),true);
});
