const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {makeEncouragementDay,runEncouragementJob}=require('./schedule-encouragement.cjs');
const {attempt}=require('./rules-test-helper.cjs');
const {pacificMidnight}=require('./challenge-config.cjs');
const source=fs.readFileSync('cheerleader.js','utf8')+'\n'+fs.readFileSync('group-challenge.js','utf8').replace(/init\(\);\s*$/,'');
const now=pacificMidnight(2026,11,8)+3600000, key='2026-12-08';
const activity={selected:['squats','plank','walking'],values:{squats:100,plank:300,walking:40}};
const roster=Object.fromEntries(Array.from({length:10},(_,i)=>['p'+i,{name:'P'+i,returning:true,joinedAt:pacificMidnight(2026,11,7),entries:{'2026-12-07':activity}}]));
const exact=makeEncouragementDay(roster,{},now);
assert.equal(exact.eligible,false); assert.equal(exact.previousGoal,3000); assert.equal(exact.previousScore,3000);
const behind=structuredClone(roster); behind.p0.entries['2026-12-07'].values.squats=90;
assert.equal(makeEncouragementDay(behind,{},now).eligible,true);
assert.equal(makeEncouragementDay({}, {}, now).eligible,false);
assert.equal(makeEncouragementDay(roster,{},pacificMidnight(2026,11,7)).eligible,false);
// A same-day join must not increase yesterday's goal.
behind.new={name:'New',returning:true,joinedAt:now};
assert.equal(makeEncouragementDay(behind,{},now).previousGoal,3000);
// A missed daily target qualifies even with a cumulative surplus.
const dailyRoster = structuredClone(roster);
for (const person of Object.values(dailyRoster)) {
  person.entries['2026-12-07'].doubleActivity = 'squats';
  person.entries['2026-12-08'] = structuredClone(activity);
}
dailyRoster.p0.entries['2026-12-08'].values.squats = 90;
const nextDay = pacificMidnight(2026,11,9) + 3600000;
const dailyMiss = makeEncouragementDay(dailyRoster,{},nextDay);
assert.equal(dailyMiss.previousDailyGoal,3000);
assert.equal(dailyMiss.previousDailyScore,2990);
assert.ok(dailyMiss.previousScore > dailyMiss.previousGoal);
assert.equal(dailyMiss.eligible,true);
dailyRoster.p0.entries['2026-12-08'].values.squats = 100;
assert.equal(makeEncouragementDay(dailyRoster,{},nextDay).eligible,false);
// Cumulative shortfall still qualifies when yesterday met its daily target.
for (const person of Object.values(dailyRoster)) delete person.entries['2026-12-07'].doubleActivity;
dailyRoster.p0.entries['2026-12-07'].values.squats = 90;
assert.equal(makeEncouragementDay(dailyRoster,{},nextDay).eligible,true);
const nodes=new Map(),storage=new Map();
function element(){const classes=new Set();return {classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name),contains:name=>classes.has(name)},checked:false,disabled:false};}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);}};
const context=vm.createContext({assert,URLSearchParams,URL,Intl,Date,document,window:{location:{hostname:'localhost',protocol:'http:',search:'?month=2026-12&now=2026-12-08T09:00:00Z'}},localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)}});
vm.runInContext(source,context); const run=code=>vm.runInContext(code,context);
async function main(){
 await run(`(async()=>{
  participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'},{uid:'b',name:'B'}]; ownedUid='a'; loadState='ready';
  entriesByUid={a:{'2026-12-07':{selected:['squats'],values:{squats:90}},'2026-12-08':{selected:['walking','plank','squats'],values:{walking:40,plank:300,squats:90},doubleActivity:'walking'}},b:{}};
  encouragementDays={'2026-12-08':{eligible:false}};
  renderEncouragement(); assert.equal(document.getElementById('encouragementCard').classList.contains('hidden'),true);
  encouragementDays['2026-12-08']={eligible:true,previousGoal:6000,previousScore:6500,previousDailyGoal:3000,previousDailyScore:2900};
  renderEncouragement();
  assert.match(document.getElementById('encouragementMessage').textContent,/fell a little short/);
  encouragementDays['2026-12-08'].previousScore=5900;
  renderEncouragement();
  assert.match(document.getElementById('encouragementMessage').textContent,/rally together/);
  encouragementDays['2026-12-08'].previousDailyScore=3000;
  renderEncouragement();
  assert.match(document.getElementById('encouragementMessage').textContent,/help us catch up/);
  delete encouragementDays['2026-12-08'].previousDailyGoal;
  delete encouragementDays['2026-12-08'].previousDailyScore;
  renderEncouragement();
  assert.match(document.getElementById('encouragementMessage').textContent,/help us catch up/);
  render=()=>renderEncouragement(); showToast=()=>{};
  renderEncouragement(); assert.equal(document.getElementById('encouragementClaim').disabled,false);
  const goal=computeTeamGoalThroughDay(20);
  assert.equal(computePlayerTotalsForDate('a','2026-12-08'),390);
  await updateEncouragementClaim(true); await updateEncouragementClaim(true);
  assert.equal(encouragementPoints('a','2026-12-08'),10); // repeated save cannot stack
  assert.equal(computeTeamTotalForDate(new Date('2026-12-08T00:00:00Z')),400);
  assert.equal(is400ClubMember('a','2026-12-08'),false);
  assert.equal(computeTeamGoalThroughDay(20),goal);
  assert.equal(computePlayerDailyAverage('a'),240); // 90 + 390, excludes bonus
  assert.equal(computePlayerMonthTotal('a'),490);
  assert.equal(computeMonthTotalBeforeDate('2026-12-09'),490);
  assert.equal(computeMonthTotalBeforeDate('2026-12-08'),90);
  // Even if today's activity catches up, the original day eligibility persists.
  entriesByUid.a['2026-12-08'].values.squats=100;
  renderEncouragement(); assert.equal(document.getElementById('encouragementCard').classList.contains('hidden'),false);
  assert.equal(is400ClubMember('a','2026-12-08'),true);
  await updateEncouragementClaim(false); assert.equal(encouragementPoints('a','2026-12-08'),0);
  entriesByUid.a['2026-12-08']={rest:true};
  assert.equal(canClaimEncouragement(),true); await updateEncouragementClaim(true);
  assert.equal(computeTeamTotalForDate(new Date('2026-12-08T00:00:00Z')),10);
  assert.equal(is400ClubMember('a','2026-12-08'),false);
  ownedUid='b'; await updateEncouragementClaim(true);
  assert.equal(getParticipationStartDay('b'),null); // bonus cannot start activity participation
  assert.equal(computePlayerParticipationDays('b','2026-12-08'),0);
  assert.equal(computeTeamTotalForDate(new Date('2026-12-08T00:00:00Z')),20);
  const persisted=JSON.parse(localStorage.getItem(TEST_STORAGE_KEY));
  assert.equal(persisted.encouragementByUid.a['2026-12-08'],true);
  // Failure leaves the previous checkbox/score intact.
  const save=saveOwnedRecord; saveOwnedRecord=async()=>{throw new Error('offline');};
  await updateEncouragementClaim(false); assert.equal(encouragementPoints('b','2026-12-08'),10);
  saveOwnedRecord=save;
  encouragementDays['2026-12-09']={eligible:false};
  getChallengeDateParts=()=>({year:2026,month:12,day:9});
  renderEncouragement(); assert.equal(document.getElementById('encouragementCard').classList.contains('hidden'),true);
 })()`);
 let tree={groupChallengeDecember2026:{a:{name:'A',nameKey:'a',returning:true,joinedAt:pacificMidnight(2026,11,7),cheerOptIn:false}},encouragementDecember2026:{days:{[key]:{eligible:true}}}};
 const claim='groupChallengeDecember2026/a/encouragement/'+key;
 let result=attempt(tree,{[claim]:true},'a',now); assert.equal(result.allowed,true); tree=result.after;
 assert.equal(attempt(tree,{[claim]:true},'a',now).allowed,true);
 assert.equal(attempt(tree,{[claim]:10},'a',now).allowed,false);
 assert.equal(attempt(tree,{[claim]:false},'a',now).allowed,false);
 assert.equal(attempt(tree,{[claim]:true},'b',now).allowed,false);
 assert.equal(attempt(tree,{[claim]:null},'a',now).allowed,true);
 assert.equal(attempt(tree,{[claim]:null},'a',pacificMidnight(2026,11,9)).allowed,false);
 assert.equal(attempt(tree,{'encouragementDecember2026/days/2026-12-08/eligible':true},'a',now).allowed,false);
 tree.encouragementDecember2026.days[key].eligible=false;
 assert.equal(attempt(tree,{[claim]:true},'a',now).allowed,false);
 assert.equal(attempt(tree,{[claim]:null},'a',now).allowed,true);
 // Trusted job: create once, concurrent retries cannot change the day's result.
 let saved=null,writes=0;
 const rest=async(path,options={})=>{
  if(options.method==='PUT') {if(saved)return {status:412};writes++;saved=JSON.parse(options.body);return {status:200};}
  const value=path==='groupChallengeDecember2026'?behind:path==='encouragementDecember2026/days'?{}:saved;
  return {json:async()=>value,headers:{get:()=> 'null_etag'}};
 };
 await Promise.all([runEncouragementJob({rest,now}),runEncouragementJob({rest,now})]);
 assert.equal(writes,1); assert.equal(saved.eligible,true);
 await runEncouragementJob({rest,now}); assert.equal(writes,1);
 await runEncouragementJob({rest,now:pacificMidnight(2026,11,21)});assert.equal(writes,1);
 console.log('PASS: yesterday-only encouragement, exact-target/first-day hiding, frozen eligibility, one 10-point claim/undo, rest days, no 400 Club or goal impact, persistence/failure, rule permissions, and scheduled-job concurrency.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
