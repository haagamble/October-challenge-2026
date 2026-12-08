const {pacificMidnight}=require('./challenge-config.cjs');
function addDecemberRules(result) {
  const r=result.rules;
  const old="root.child('groupChallengeOctober2026').child($uid)", nov="root.child('groupChallengeNovember2026').child($uid)";
  const prior=`(${nov}.exists() || ${old}.exists())`;
  const member=JSON.parse(JSON.stringify(r.groupChallengeNovember2026.$uid).replaceAll('November2026','December2026'));
  member['.write']=`auth != null && auth.uid === $uid && !data.exists() && newData.exists() && root.child('settingsDecember2026/joinOpen').val() === true && now < ${pacificMidnight(2026,11,21)} && (now >= ${pacificMidnight(2026,11,7)} || ${prior})`;
  member.name['.validate']=`data.exists() ? newData.val() === data.val() : (newData.isString() && newData.val().length >= 1 && newData.val().length <= 30 && newData.val().matches(/^[^ ](.*[^ ])?$/) && (!${prior} || newData.val() === (${nov}.exists() ? ${nov}.child('name').val() : ${old}.child('name').val())))`;
  member.returning['.validate']=`data.exists() ? newData.val() === data.val() : (newData.isBoolean() && newData.val() === ${prior})`;
  const entry=structuredClone(r.groupChallengeOctober2026.$uid.entries.$date);
  entry['.write']=`auth != null && auth.uid === $uid && root.child('groupChallengeDecember2026').child($uid).exists() && (${Array.from({length:14},(_,i)=>{const d=i+7;return `($date === '2026-12-${String(d).padStart(2,'0')}' && now >= ${pacificMidnight(2026,11,d)} && now < ${pacificMidnight(2026,11,d+1)})`;}).join(' || ')}) && (!data.child('rest').exists() || newData.child('rest').val() === true)`;
  entry['.validate']="$date.matches(/^2026-12-(0[7-9]|1[0-9]|20)$/) && (!newData.hasChild('rest') || (!newData.hasChild('selected') && !newData.hasChild('values') && !newData.hasChild('pullupType') && !newData.hasChild('doubleActivity'))) && (!data.child('rest').exists() || newData.child('rest').val() === true)";
  entry.selected=structuredClone(r.groupChallengeNovember2026.$uid.entries.$date.selected);
  entry.selected.$index['.validate']=entry.selected.$index['.validate'].replace('|running','');
  entry.values.$activity['.validate']=entry.values.$activity['.validate'].replace('|running','')+' && newData.val() % 1 === 0';
  entry.rest['.validate']="newData.isBoolean() && newData.val() === true";
  const selected="(newData.val() === newData.parent().child('selected/0').val() || newData.val() === newData.parent().child('selected/1').val() || newData.val() === newData.parent().child('selected/2').val())";
  // Check all six other dates in the appropriate challenge week.
  const unique=[7,14].map(start=>{
    const dates=Array.from({length:7},(_,i)=>`2026-12-${String(start+i).padStart(2,'0')}`);
    return `((${dates.map(d=>`$date === '${d}'`).join(' || ')}) && ${dates.map(d=>`($date === '${d}' || newData.val() !== newData.parent().parent().child('${d}/doubleActivity').val())`).join(' && ')})`;
  }).join(' || ');
  entry.doubleActivity={'.validate':`newData.isString() && ${selected} && (${unique})`};
  const encouragementActive = Array.from({length:13}, (_,i) => {
    const day=i+8, date=`2026-12-${String(day).padStart(2,'0')}`;
    return `($date === '${date}' && now >= ${pacificMidnight(2026,11,day)} && now < ${pacificMidnight(2026,11,day+1)})`;
  }).join(' || ');
  member['.validate'] += " && (data.exists() || !newData.hasChild('encouragement'))";
  member.encouragement = {$date:{
    '.write': `auth != null && auth.uid === $uid && root.child('groupChallengeDecember2026').child($uid).exists() && (${encouragementActive}) && (!newData.exists() || root.child('encouragementDecember2026/days').child($date).child('eligible').val() === true)`,
    '.validate': 'newData.isBoolean() && newData.val() === true'
  }};
  r.encouragementDecember2026 = {'.read':'auth != null','.write':false};
  member.entries={$date:entry};
  r.groupChallengeDecember2026={'.read':'auth != null','$uid':member};
  r.settingsDecember2026={'.read':'auth != null','.write':false};
  r.namesDecember2026=JSON.parse(JSON.stringify(r.namesNovember2026).replaceAll('November2026','December2026').replaceAll('1796112000000',String(pacificMidnight(2026,11,21))));
  return result;
}
module.exports={addDecemberRules};
