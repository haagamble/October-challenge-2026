const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {attempt,rules}=require('./rules-test-helper.cjs');
const {pacificMidnight}=require('./challenge-config.cjs');
const source=fs.readFileSync('cheerleader.js','utf8')+'\n'+fs.readFileSync('group-challenge.js','utf8').replace(/init\(\);\s*$/,'');
function context(now='2026-12-07T20:00:00Z') {
  const nodes=new Map();
  function element() {
    const classes=new Set();
    const el={children:[],events:{},value:'',checked:true,style:{},textContent:'',
      classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)},
      addEventListener(name,fn){this.events[name]=fn;},setAttribute(){},getAttribute(){return 'false';},
      appendChild(child){this.children.push(child);},append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},
      querySelectorAll(){return [];},closest(){return {classList:this.classList,nextElementSibling:{classList:this.classList}};}};
    return el;
  }
  const document={createElement:element,querySelector:()=>element(),getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);}};
  const ctx=vm.createContext({assert,document,URLSearchParams,URL,Intl,Date,window:{location:{hostname:'localhost',protocol:'http:',search:`?now=${now}`}},localStorage:{getItem:()=>null,setItem(){}}});
  vm.runInContext(source,ctx); return code=>vm.runInContext(code,ctx);
}
const run=context();
// Tomorrow must not offer Rest after both weekly rest days have been used.
context('2026-12-19T20:00:00Z')(`
  participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'}]; ownedUid='a';
  entriesByUid={a:{}};
  for(const d of [14,16,17,18]) entriesByUid.a[challengeKey(d)]={selected:['squats'],values:{squats:100}};
  entriesByUid.a[challengeKey(15)]={rest:true};
  renderDecemberRest();
  assert.equal(document.getElementById('weekSchedule').children[6].textContent,'Dec 20: Choose one activity to double, or take Rest');
  entriesByUid.a[challengeKey(19)]={rest:true};
  renderDecemberRest();
  const rows=document.getElementById('weekSchedule').children;
  assert.equal(rows[1].textContent,'Dec 15: Rest');
  assert.equal(rows[5].textContent,'Dec 19: Rest');
  assert.equal(rows[6].textContent,'Dec 20: Choose one activity to double');
`);
// Progress counts challenge days, including today, rather than calendar dates.
for (const [date, expected] of [['2026-12-06','0/0'],['2026-12-07','1/1'],['2026-12-19','13/13'],['2026-12-20','14/14'],['2026-12-21','14/14']]) {
  context(`${date}T20:00:00Z`)(`
    participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'}]; ownedUid='a';
    entriesByUid={a:{}};
    for(let d=7;d<=20;d++) entriesByUid.a[challengeKey(d)]={selected:['squats'],values:{squats:100}};
    for(const id of ['historyButton','personalMonth','personalToday','personalAverage','personalParticipation','personalActivities']) els[id]=document.getElementById(id);
    renderPersonalSummary();
    assert.equal(els.personalParticipation.textContent,${JSON.stringify(expected)});
  `);
}
run(`
 assert.equal(MONTH_KEY,'2026-12'); assert.equal(DAILY_PERSON_GOAL,300);
 assert.equal(isChallengeDateKey('2026-12-06'),false); assert.equal(isChallengeDateKey('2026-12-21'),false);
 assert.equal(isChallengeDateKey('2026-12-07'),true); assert.equal(isChallengeDateKey('2026-12-20'),true);
 let day=7; getChallengeDateParts=()=>({year:2026,month:12,day});
 participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'},{uid:'b',name:'B',returning:true,startDate:'2026-12-07'}];
 ownedUid='a'; entriesByUid={a:{},b:{}};
 const points=(id='walking',doubleActivity=id)=>({selected:[id],values:{[id]:40},doubleActivity});
 assert.equal(computeTeamGoalThroughDay(20),6000);
 assert.equal(canChooseRestToday(),true);
 entriesByUid.a[challengeKey(7)]={rest:true};
 assert.equal(isRestDay('a',challengeKey(7)),true); assert.equal(canLogToday(),false);
 day=8; assert.equal(canChooseRestToday(),true);
 entriesByUid.a[challengeKey(8)]={rest:true}; day=9;
 assert.equal(canChooseRestToday(),false); assert.equal(canLogToday(),true);
 assert.equal(computeTeamGoalThroughDay(20),6000);
 entriesByUid.a={}; day=9;
 assert.equal(isRestDay('a',challengeKey(7)),true); assert.equal(isRestDay('a',challengeKey(8)),true);
 assert.equal(isRestDay('a',challengeKey(9)),false); // extra misses count toward goal
 entriesByUid.a={}; day=7;
 for(let d=7;d<=11;d++) entriesByUid.a[challengeKey(d)]=points('squats',null);
 day=12; assert.equal(isRestDay('a',challengeKey(12)),true); assert.equal(canLogToday(),false);
 day=13; assert.equal(isRestDay('a',challengeKey(13)),true);
 day=14; assert.equal(canChooseRestToday(),true); // fresh allowance
 entriesByUid.a={}; day=7; entriesByUid.a[challengeKey(7)]=points();
 assert.equal(computeRawPlayerPoints('a',challengeKey(7)),200);
 day=8; entriesByUid.a[challengeKey(8)]=points();
 assert.equal(computeRawPlayerPoints('a',challengeKey(8)),100); // no repeated double
 entriesByUid.b[challengeKey(8)]=points();
 assert.equal(computeRawPlayerPoints('b',challengeKey(8)),200); // independent choices
 day=14; entriesByUid.a[challengeKey(14)]=points();
 assert.equal(computeRawPlayerPoints('a',challengeKey(14)),200);
 const clean=sanitizeEntries({[challengeKey(14)]:points()}); assert.equal(clean[challengeKey(14)].doubleActivity,'walking');
 assert.equal(cheerBonus('a',challengeKey(14)),0);
 participants=[{uid:'new',name:'New'}]; entriesByUid={new:{}}; ownedUid='new'; day=7;
 assert.equal(computeTeamGoalThroughDay(20),0); assert.equal(canChooseRestToday(),true);
 entriesByUid.new[challengeKey(7)]={rest:true}; assert.equal(computeTeamGoalThroughDay(20),3000);
 entriesByUid.new={}; day=8; entriesByUid.new[challengeKey(8)]=points();
 assert.equal(computeTeamGoalThroughDay(20),2700); // four partial-week days plus five full-week days
`);
// Every late-start date: allowances shrink only when needed to retain one activity day.
run(`
  for (const returning of [true,false]) {
    for (let first=7;first<=20;first++) {
      day=first; ownedUid='late';
      participants=[{uid:'late',name:'Late',returning,startDate:challengeKey(first)}];
      entriesByUid={late:{[challengeKey(first)]:points()}};
      const end=first<14?13:20;
      const allowance=Math.min(2,end-first);
      const expected=(end-first+1-allowance+(first<14?5:0))*300;
      assert.equal(decemberRestWeek('late',first).allowance,allowance);
      assert.equal(computeTeamGoalThroughDay(20),expected,'goal starting '+first);
      assert.equal(computeTeamGoalThroughDay(first-1),0);
      assert.equal(decemberRestWeek('late',first).restDays.every(d=>d>=first),true);
      if (first===12 || first===19) {
        entriesByUid.late[challengeKey(first)]={rest:true};
        assert.equal(isRestDay('late',challengeKey(first)),true);
        day=first+1;
        assert.equal(canChooseRestToday(),false);
        assert.equal(canLogToday(),true);
      }
      if (first===13 || first===20) assert.equal(canChooseRestToday(),false);
    }
  }
  // New members can begin with Rest midweek; it starts their participation there.
  day=10; ownedUid='new'; participants=[{uid:'new',name:'New'}]; entriesByUid={new:{}};
  assert.equal(canChooseRestToday(),true);
  entriesByUid.new[challengeKey(10)]={rest:true};
  assert.equal(getParticipationStartDay('new'),10);
  assert.equal(computeTeamGoalThroughDay(20),2100);
  day=11; assert.equal(canChooseRestToday(),true);
  entriesByUid.new[challengeKey(11)]={rest:true};
  day=12; assert.equal(canChooseRestToday(),false); assert.equal(canLogToday(),true);
  // Automatic rest begins at the late start, never before it.
  participants=[{uid:'late',returning:true,startDate:challengeKey(10)}]; ownedUid='late'; entriesByUid={late:{}};
  assert.equal(isRestDay('late',challengeKey(9)),false);
  assert.equal(isRestDay('late',challengeKey(10)),true);
  assert.equal(isRestDay('late',challengeKey(11)),true);
  assert.equal(isRestDay('late',challengeKey(12)),false);
  assert.equal(computeTeamGoalThroughDay(20),2100);
`);
for(const [now,before,active,day] of [
 ['2026-12-07T07:59:59Z',true,false,7], ['2026-12-07T08:00:00Z',false,true,7],
 ['2026-12-21T07:59:59Z',false,true,20], ['2026-12-21T08:00:00Z',false,false,20]
]) context(now)(`assert.equal(isBeforeChallenge(),${before}); assert.equal(isInChallengeMonth(),${active}); assert.equal(getCurrentDate().getUTCDate(),${day});`);
const root={settingsDecember2026:{joinOpen:true},groupChallengeNovember2026:{a:{name:'Ann'}},groupChallengeOctober2026:{b:{name:'Beth'}}};
const time=pacificMidnight(2026,11,7)+3600000;
let tree=root;
for(const [uid,name]of [['a','Ann'],['b','Beth'],['c','Chris']]) {
 const key=name.toLowerCase(); let result=attempt(tree,{[`namesDecember2026/${key}`]:uid},uid,time); assert.equal(result.allowed,true); tree=result.after;
 const record={name,nameKey:key,returning:uid!=='c',cheerOptIn:false,joinedAt:{'.sv':'timestamp'}};
 result=attempt(tree,{[`groupChallengeDecember2026/${uid}`]:record},uid,time); assert.equal(result.allowed,true,uid+' joining'); tree=result.after;
}
const path='groupChallengeDecember2026/a/entries/2026-12-07';
const entry={selected:['walking','squats','plank'],values:{walking:40,squats:100,plank:300},doubleActivity:'walking'};
let result=attempt(tree,{[path]:entry},'a',time); assert.equal(result.allowed,true); tree=result.after;
assert.equal(attempt(tree,{[path]:entry},'b',time).allowed,false);
assert.equal(attempt(tree,{[path]:entry},'a',pacificMidnight(2026,11,8)).allowed,false);
assert.equal(attempt(tree,{[path]:{...entry,doubleActivity:'stairs'}},'a',time).allowed,false);
assert.equal(attempt(tree,{[path]:{...entry,selected:['walking','walking']}},'a',time).allowed,false);
assert.equal(attempt(tree,{'groupChallengeDecember2026/a/entries/2026-12-08':entry},'a',pacificMidnight(2026,11,8)).allowed,false);
assert.equal(attempt(tree,{'groupChallengeDecember2026/a/entries/2026-12-14':entry},'a',pacificMidnight(2026,11,14)).allowed,true);
assert.equal(attempt(tree,{'groupChallengeDecember2026/a/entries/2026-12-21':entry},'a',pacificMidnight(2026,11,21)).allowed,false);
result=attempt(tree,{[path]:{rest:true}},'a',time);assert.equal(result.allowed,true);
assert.equal(attempt(result.after,{[path]:entry},'a',time).allowed,true);
assert.equal(attempt(result.after,{[path]:null},'a',time).allowed,true);
assert.equal(attempt(result.after,{[path]:null},'a',pacificMidnight(2026,11,8)).allowed,false);
// Check generation is repeatable and historical rules are untouched.
assert.deepEqual(require('./build-month-rules.cjs').buildRules({rules}),{rules});
const ui=context();
ui(`
  cacheElements(); setupMonthView();
  participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'}]; ownedUid='a';
  entriesByUid={a:{'2026-12-07':{selected:['walking'],values:{walking:40},doubleActivity:'walking'}}};
  loadState='ready'; cheerReady=true; render(); renderDailyHistory();
  assert.equal(els.activityGrid.children.length,12); // picker plus 11 existing activities
  assert.equal(els.personalToday.textContent,'200');
  assert.equal(els.goalText.textContent,'200 / 3,000');
  assert.equal(document.getElementById('newCheerOptInLabel').classList.contains('hidden'),true);
  assert.equal(document.getElementById('automaticCheerPanel').classList.contains('hidden'),true);
  assert.equal(els.historyDays.children.length,1);
`);
console.log('PASS: December dates, joining, 3,000-point goals, two weekly rests, forced/automatic rest, weekly double reset, persistence, independent choices, owner/day and duplicate-double rules.');
async function verifyDecemberTransport() {
  const ctx=vm.createContext({assert,URLSearchParams,URL,Intl,Date,window:{location:{hostname:'example.test',protocol:'https:',search:'?month=2026-12'}},localStorage:{getItem:()=>null}});
  vm.runInContext(source,ctx);
  await vm.runInContext(`(async()=>{
    getChallengeDateParts=()=>({year:2026,month:12,day:7});
    authSession={localId:'a'};
    const calls=[];
    firebaseRequest=async(path,options={})=>{
      calls.push({path,options});
      const data=path==='settingsDecember2026/joinOpen'?true:path==='groupChallengeNovember2026/a/name'?'Ann':path==='groupChallengeDecember2026'?{a:{name:'Ann',returning:true,joinedAt:Date.UTC(2026,11,7,8)}}:null;
      return {ok:true,headers:{get:()=>null},json:async()=>data};
    };
    await fetchLiveMonth();
    assert.equal(returningMembers[0].name,'Ann'); assert.equal(ownedUid,'a');
    assert.equal(cheerReady,true); assert.equal(Object.keys(cheerSchedule).length,0);
    assert.equal(calls.some(c=>/cheerleader|club400/.test(c.path)),false);
    entriesByUid.a={'2026-12-07':{selected:['walking'],values:{walking:40},doubleActivity:'walking'}};
    await saveOwnedRecord('2026-12-07');
    const save=calls.at(-1);
    assert.equal(save.path,'groupChallengeDecember2026/a/entries/2026-12-07');
    assert.equal(JSON.parse(save.options.body).doubleActivity,'walking');
    await joinLiveMonth('Ann',true);
    const membership=calls.find(c=>c.options.method==='PUT' && c.path==='groupChallengeDecember2026/a');
    assert.equal(JSON.parse(membership.options.body).cheerOptIn,false);
    assert.equal(calls.filter(c=>c.options.method).every(c=>/December2026/.test(c.path)),true);
  })()`,ctx);
  console.log('PASS: December live-client transport uses December-only writes, existing participant identity, and no cheerleader requests.');
}
verifyDecemberTransport().catch(error=>{console.error(error);process.exitCode=1;});
async function verifyAutomaticDoubles() {
  const auto=context('2026-12-08T20:00:00Z');
  await auto(`(async()=>{
    let autoDay=8;
    getChallengeDateParts=()=>({year:2026,month:12,day:autoDay});
    participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'}]; ownedUid='a';
    entriesByUid={a:{'2026-12-07':{selected:['walking'],values:{walking:40},doubleActivity:'walking'},
      '2026-12-08':{selected:['walking','plank','squats'],values:{walking:0,plank:0,squats:0}}}};
    setOwnedEntry=async(key,entry)=>{entriesByUid.a[key]=entry;return true;};
    await updateActivityValue('plank',0);
    assert.equal(getPlayerEntry('a',challengeKey(8)).doubleActivity,undefined);
    await updateActivityValue('walking',20); // already doubled yesterday
    assert.equal(getPlayerEntry('a',challengeKey(8)).doubleActivity,undefined);
    await updateActivityValue('plank',30);
    assert.equal(getPlayerEntry('a',challengeKey(8)).doubleActivity,'plank');
    assert.equal(computeRawPlayerPoints('a',challengeKey(8)),70); // 50 walking + 20 plank
    getPlayerEntry('a',challengeKey(8)).doubleActivity='squats'; // manual change
    await updateActivityValue('squats',20);
    assert.equal(getPlayerEntry('a',challengeKey(8)).doubleActivity,'squats');
    toggleActivity('squats'); // removing chosen activity picks the remaining eligible logged one
    assert.equal(getPlayerEntry('a',challengeKey(8)).doubleActivity,'plank');
    toggleActivity('plank');
    assert.equal(getPlayerEntry('a',challengeKey(8)).doubleActivity,undefined);
    // Week two resets eligibility, and an amount that earns no base points does not select a double.
    autoDay=14;
    entriesByUid.a[challengeKey(14)]={selected:['walking'],values:{walking:0}};
    await updateActivityValue('walking',1);
    assert.equal(getPlayerEntry('a',challengeKey(14)).doubleActivity,undefined);
    await updateActivityValue('walking',2);
    assert.equal(getPlayerEntry('a',challengeKey(14)).doubleActivity,'walking');
    const clean=sanitizeEntries(entriesByUid.a);
    assert.equal(clean[challengeKey(14)].doubleActivity,'walking');
  })()`);
  console.log('PASS: automatic first eligible logged double, zero-point exclusion, weekly reuse guard/reset, manual override, removal fallback, and saved choice preservation.');
}
verifyAutomaticDoubles().catch(error=>{console.error(error);process.exitCode=1;});
async function verifyDecemberRestUndo() {
  const undo=context('2026-12-10T20:00:00Z');
  await undo(`(async()=>{
    let undoDay=10;
    getChallengeDateParts=()=>({year:2026,month:12,day:undoDay});
    participants=[{uid:'a',name:'A',returning:true,startDate:'2026-12-07'}]; ownedUid='a';
    entriesByUid={a:{}};
    for (const d of [7,8,9]) entriesByUid.a[challengeKey(d)]={selected:['squats'],values:{squats:100}};
    entriesByUid.a[challengeKey(10)]={rest:true};
    encouragementDays={'2026-12-10':{eligible:true}}; encouragementByUid={a:{'2026-12-10':true}};
    let writes=0; render=()=>{}; saveOwnedRecord=async()=>{writes++;}; showToast=()=>{};
    assert.equal(canUndoRestToday(),true); assert.equal(canLogToday(),false);
    renderDecemberRest();
    assert.equal(document.getElementById('restButton').textContent,'Undo rest - log activities instead');
    assert.equal(document.getElementById('restButton').disabled,false);
    const goal=computeTeamGoalThroughDay(20);
    await undoRestToday();
    assert.equal(writes,1); assert.equal(getPlayerEntry('a',challengeKey(10)),null);
    assert.equal(canLogToday(),true); assert.equal(canChooseRestToday(),true);
    assert.equal(computeTeamGoalThroughDay(20),goal);
    assert.equal(encouragementPoints('a',challengeKey(10)),10);
    renderDecemberRest();
    assert.equal(document.getElementById('festiveRestMessage').classList.contains('hidden'),true);
    // Choosing Rest again remains possible; cancelling is saved through the normal guarded path.
    await setOwnedEntry(challengeKey(10),{rest:true,selected:[],values:{}});
    assert.equal(canUndoRestToday(),true);
    saveOwnedRecord=async()=>{throw new Error('offline');}; fetchAll=async()=>{};
    await undoRestToday();
    assert.equal(getPlayerEntry('a',challengeKey(10)).rest,true);
    assert.equal(canLogToday(),false); assert.equal(pendingOwnedSaves,0);
    // Rest is mandatory if the remaining days are needed to use the allowance.
    undoDay=12;
    delete entriesByUid.a[challengeKey(10)];
    for (const d of [10,11]) entriesByUid.a[challengeKey(d)]={selected:['squats'],values:{squats:100}};
    entriesByUid.a[challengeKey(12)]={rest:true};
    assert.equal(canUndoRestToday(),false);
    renderDecemberRest(); assert.equal(document.getElementById('restButton').disabled,true);
    // After two earlier rests, a mistakenly saved third Rest can be removed.
    entriesByUid.a[challengeKey(8)]={rest:true}; entriesByUid.a[challengeKey(9)]={rest:true};
    assert.equal(canUndoRestToday(),true);
    undoDay=21; assert.equal(canUndoRestToday(),false);
  })()`);
  console.log('PASS: December same-button rest undo, goal/bonus preservation, activity reopening, required-rest guard, failed-save rollback, and completion lock.');
}
verifyDecemberRestUndo().catch(error=>{console.error(error);process.exitCode=1;});
