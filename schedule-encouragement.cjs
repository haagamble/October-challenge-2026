// A trusted daily job freezes yesterday's cumulative result for every participant.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
function makeEncouragementDay(roster, days, now) {
  const context = vm.createContext({URLSearchParams, URL, Intl, Date,
    window:{location:{hostname:'localhost',protocol:'http:',search:`?month=2026-12&now=${new Date(now).toISOString()}`}},
    localStorage:{getItem:()=>null,setItem(){}}});
  const source = fs.readFileSync(path.join(__dirname,'cheerleader.js'),'utf8') + '\n' +
    fs.readFileSync(path.join(__dirname,'group-challenge.js'),'utf8').replace(/init\(\);\s*$/,'');
  vm.runInContext(source,context);
  context.records = roster || {};
  context.savedDays = days || {};
  return JSON.parse(vm.runInContext(`
    participants = Object.entries(records).filter(([,record])=>record?.name).map(([uid,record])=>({uid,...record}));
    entriesByUid = Object.fromEntries(participants.map(person=>[person.uid,sanitizeEntries(person.entries || {})]));
    encouragementByUid = Object.fromEntries(participants.map(person=>[person.uid,person.encouragement || {}]));
    encouragementDays = savedDays;
    const key = actualTodayKey(), day = Number(key.slice(-2));
    const previousGoal = decemberGoal(day-1), previousScore = computeMonthTotalBeforeDate(key);
    JSON.stringify({date:key,eligible:day>7 && previousGoal>0 && previousScore<previousGoal,previousGoal,previousScore});
  `,context));
}
async function runEncouragementJob({rest, now=Date.now()}) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)).map(part=>[part.type,part.value]));
  const date=`${parts.year}-${parts.month}-${parts.day}`;
  if(date<'2026-12-07' || date>'2026-12-20') return 'Outside December challenge; no encouragement settings changed.';
  const target=`encouragementDecember2026/days/${date}`;
  const existing=await rest(target,{headers:{'X-Firebase-ETag':'true'}});
  if(await existing.json() !== null) return 'Today\'s encouragement eligibility is already saved; left unchanged.';
  const [rosterResponse,daysResponse]=await Promise.all([rest('groupChallengeDecember2026'),rest('encouragementDecember2026/days')]);
  const [roster,days]=await Promise.all([rosterResponse.json(),daysResponse.json()]);
  const result=makeEncouragementDay(roster,days,now);
  const {date:unused,...snapshot}=result;
  const etag=existing.headers.get('etag');
  if(!etag) throw new Error('Missing Firebase ETag; stopped without saving eligibility.');
  const response=await rest(target,{method:'PUT',headers:{'if-match':etag},body:JSON.stringify({...snapshot,generatedAt:now})});
  return response.status===412 ? 'Another run saved eligibility first; left unchanged.' : 'Today\'s December encouragement eligibility is saved.';
}
module.exports={makeEncouragementDay,runEncouragementJob};
