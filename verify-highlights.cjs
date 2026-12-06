const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('cheerleader.js', 'utf8') + '\n' + fs.readFileSync('group-challenge.js', 'utf8').replace(/init\(\);\s*$/, '');
function fixture(month, now, test = true) {
  const nodes = new Map();
  function element() {
    const classes = new Set();
    return {children: [], textContent: '', events: {},
      classList: {toggle(name, hidden) {hidden ? classes.add(name) : classes.delete(name);}, contains: name => classes.has(name)},
      appendChild(child) {this.children.push(child);}, append(...children) {this.children.push(...children);},
      replaceChildren() {this.children = [];}, addEventListener(name, fn) {this.events[name] = fn;},
      showModal() {this.open = true;}, close() {this.open = false;}};
  }
  const document = {getElementById(id) {if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id);}, createElement: element};
  const ctx = vm.createContext({assert, Date, Intl, URL, URLSearchParams, document,
    window: {location: {hostname: test ? 'localhost' : 'example.test', protocol: 'https:', search: `?month=${month}${test ? '&now=' + now : ''}`}},
    localStorage: {getItem: () => null}});
  vm.runInContext(source, ctx);
  return {run: code => vm.runInContext(code, ctx), nodes};
}
const october = fixture('2026-10', '2026-12-07T20:00:00Z');
october.run(`
  participants = [{uid:'a',name:'Ann'}, {uid:'b',name:'Beth'}, {uid:'c',name:'Cam'}];
  entriesByUid = {a:{},b:{},c:{}};
  for (let d=1;d<=31;d++) entriesByUid.a[challengeKey(d)]={selected:['squats'],values:{squats:10}};
  for (const uid of ['b','c']) for (const d of [1,2]) entriesByUid[uid][challengeKey(d)]={selected:['strength','walking','squats'],values:{strength:100,walking:40,squats:100}};
  loadState='ready';
  const result=computeChallengeHighlights();
  assert.equal(result.finalScore,1900);
  assert.equal(result.finalGoal,20250);
  assert.equal(result.goalPercent,9.3);
  assert.equal(result.participantCount,3);
  assert.equal(result.allDays,1); // Ann includes four required rest days
  assert.equal(result.scorer.value,800);
  assert.equal(result.scorer.rows.map(row=>row.name).join(','),'Beth,Cam');
  assert.equal(result.club.value,2);
  assert.equal(result.club.rows.map(row=>row.key).join(','),'2026-10-01,2026-10-02');
  assert.equal(result.team.value,810);
  assert.equal(result.team.rows.length,2);
  assert.equal(result.popular.rows[0].name,'Squats/Lunges');
  assert.equal(result.popular.value,700);
  assert.equal(result.least.value,0);
  assert.equal(result.least.rows.some(row=>row.id==='pullups'),true);
  assert.equal(entriesByUid.a[challengeKey(7)].values.squats,10); // read-only calculations
  cacheElements(); bindEvents(); renderHighlights();
  assert.equal(document.getElementById('highlightsCard').classList.contains('hidden'),false);
  assert.equal(document.getElementById('highlightsContent').children.length,10);
  document.getElementById('highlightsButton').events.click();
  assert.equal(document.getElementById('highlightsDialog').open,true);
  document.getElementById('closeHighlightsButton').events.click();
  assert.equal(document.getElementById('highlightsDialog').open,false);
  participants=[]; entriesByUid={}; renderHighlights();
  assert.equal(document.getElementById('highlightsContent').children.at(-1).textContent,'No participants were recorded for this challenge.');
  participants=[{uid:'a',name:'Ann'}]; entriesByUid={a:{}}; renderHighlights();
  assert.equal(document.getElementById('highlightsContent').children.at(-1).textContent,'No activity points were recorded for this challenge.');
`);
for (const [month, now, completed] of [
  ['2026-10','2026-11-01T06:59:59Z',false],
  ['2026-10','2026-11-01T07:00:00Z',true],
  ['2026-11','2026-12-01T07:59:59Z',false],
  ['2026-11','2026-12-01T08:00:00Z',true],
  ['2026-12','2026-12-20T20:00:00Z',false],
  ['2026-12','2026-12-21T08:00:00Z',true]
]) {
  const check=fixture(month,now);
  check.run(`loadState='ready'; assert.equal(isCompletedChallenge(),${completed}); renderHighlights(); assert.equal(document.getElementById('highlightsCard').classList.contains('hidden'),${!completed});`);
}
const november=fixture('2026-11',null,false);
november.run(`
  getChallengeDateParts=()=>({year:2026,month:12,day:7});
  participants=[{uid:'a',name:'Ann',returning:true,startDate:'2026-11-01'},{uid:'b',name:'Beth',returning:true,startDate:'2026-11-01'}];
  const entry={selected:['squats','situps','plank'],values:{squats:100,situps:100,plank:300}};
  entriesByUid={a:{'2026-11-05':entry},b:{'2026-11-05':entry}};
  teamCheerTotals={'2026-11-05':100}; bonusClubMembers={'2026-11-05':{b:true}};
  ownedUid='b'; cheerSchedule={'2026-11-05':{uid:'b'}}; cheerClaims={'2026-11-05':{uid:'b',status:'claimed'}};
  const mine=computeChallengeHighlights();
  assert.equal(mine.scorer.value,300); assert.equal(mine.scorer.rows.length,2);
  assert.equal(mine.finalScore,700); assert.equal(mine.participantCount,2);
  assert.equal(mine.team.value,700); assert.equal(mine.club.value,1);
  ownedUid='a'; cheerSchedule={}; cheerClaims={};
  const other=computeChallengeHighlights();
  assert.equal(JSON.stringify(mine),JSON.stringify(other)); // private bonus visibility cannot bias awards
`);
console.log('PASS: highlights totals, ties, full participation/rests, unused activities, Pacific completion boundaries, private-bonus fairness, empty history, and dialog controls.');

const december = fixture('2026-12', '2026-12-21T20:00:00Z');
december.run(`
  participants=[{uid:'a',name:'Ann',returning:true,startDate:'2026-12-07'}, {uid:'b',name:'Beth'}, {uid:'c',name:'Cam'}];
  entriesByUid={a:{'2026-12-07':{selected:['walking'],values:{walking:40}}}, b:{'2026-12-14':{rest:true}}, c:{}};
  const result=computeChallengeHighlights();
  assert.equal(result.participantCount,2); // chosen Rest counts, an unused registration does not
  assert.equal(result.finalGoal,4500);
  assert.equal(result.finalScore,100);
  assert.equal(result.goalPercent,2.2);
  participants=[]; entriesByUid={};
  const empty=computeChallengeHighlights();
  assert.equal(empty.goalPercent,null); assert.equal(empty.finalScore,0); assert.equal(empty.participantCount,0);
  participants=[{uid:'a',name:'Ann'}];
  entriesByUid={a:{'2026-12-20':{selected:['walking','squats','strength'],values:{walking:40,squats:100,strength:100},doubleActivity:'walking'}}};
  const exceeded=computeChallengeHighlights();
  assert.equal(exceeded.finalScore,400); assert.equal(exceeded.finalGoal,300); assert.equal(exceeded.goalPercent,133.3);
`);
