/** Editor tools. September migration is one-time; runPrivateCopyTests is repeatable. */
function previewStaffRepairNovember22() { staffRepairNovember22_(false); }
function applyStaffRepairNovember22() { staffRepairNovember22_(true); }
function staffRepairNovember22_(apply) {
  return locked_(function(){
    const c=getConfig(),p=props_(),now=new Date();
    if(calendar_(now).today!=='2026-11-22')throw new Error('STAFF_REPAIR_DATE_INVALID');
    if(apply&&(c.enabled||p.getProperty('IDENTITY_TESTED')!==BOT_VERSION))throw new Error('STAFF_REPAIR_PREREQUISITES');
    const journalKey='IDENTITY_REPAIR_'+c.usersId+'_'+encodeURIComponent(identityKey_('Sir & Staff','Sir'));
    if(p.getProperty(journalKey)){console.log(JSON.stringify(renameMember_(c,'Sir & Staff','Sir','Sir1',now,apply)));return;}
    const store=stateStore_(c),target=store.members[identityKey_('Sir & Staff','Sir1')];
    if(target){
      const row=store.sheet.getRange(target.row,1,1,7).getValues()[0],old=store.members[identityKey_('Sir & Staff','Sir')];
      // The normal timer may already have enrolled Sir1. Only its untouched automatic baseline may be superseded.
      if(!old||old.status!=='READY'||target.status!=='READY'||row[5]!=='NEW_MEMBER_COLUMN_COPY')throw new Error('STAFF_REPAIR_STATE_REVIEW');
    }
    if(!apply){
      console.log(JSON.stringify({staffRepair:'PREVIEW',from:'Sir',to:'Sir1',automaticBaseline:!!target,mealWrites:0}));return;
    }
    if(!p.getProperty('STAFF_REPAIR_BACKUP_20261122'))p.setProperty('STAFF_REPAIR_BACKUP_20261122',SpreadsheetApp.openById(c.usersId).copy('BECBH PRIVATE BACKUP USERS 2026-11-22 staff identity repair').getId());
    if(target)store.sheet.getRange(target.row,1,1,7).clearContent();
    console.log(JSON.stringify(renameMember_(c,'Sir & Staff','Sir','Sir1',now,true)));
  });
}
function backupColumnCopyRelease() {
  const c=getConfig(),p=props_();if(c.enabled)throw new Error('DISABLE_BEFORE_BACKUP');
  ['MEAL','USERS'].forEach(function(kind){const key='COLUMN_COPY_BACKUP_'+kind;if(!p.getProperty(key))p.setProperty(key,SpreadsheetApp.openById(kind==='MEAL'?c.mealId:c.usersId).copy('BECBH PRIVATE BACKUP '+kind+' 2026-11-02 previous day copying').getId());});
  console.log('Fresh previous-day-copy workbook backups preserved. No meal cells changed.');
}
function columnCopyIntegrationTests_(c) {
  assertPrivateTestConfig_(c);
  const book=SpreadsheetApp.openById(c.mealId),users=SpreadsheetApp.openById(c.usersId),p=props_();
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!users.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  if(matchingMonths_(book,'11/2033').length)throw new Error('TEST_MONTH_ALREADY_EXISTS');
  const store=stateStore_(c),saved=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues(),prefix='KNOWN_'+encodeURIComponent(c.usersId)+'_',known={};
  Object.keys(p.getProperties()).filter(function(k){return k.startsWith(prefix);}).forEach(function(k){known[k]=p.getProperty(k);});
  const accounts=JSON.stringify(users.getSheetByName('Main').getDataRange().getValues());let sheet;
  function check(ok,name){if(!ok)throw new Error('TEST_COLUMN_COPY_'+name);}
  try{
    sheet=book.insertSheet('11/2033');sheet.getRange(1,1,1,40).setValues([['S.L','ROLL','NAME'].concat(Array.from({length:31},function(_,i){return i+1;}),['Total ON','Total OFF','PAYABLE','Status','Egg/Fish','Mutton/Beef'])]);sheet.getRange(2,4).setValue('BATCH 99');
    const values=[0,1,2,0.5,'','manual',1,1,1];
    values.forEach(function(value,i){sheet.getRange(i+3,1,1,3).setValues([[i+1,'COPY-'+i,'Example member']]);sheet.getRange(i+3,38).setValue(i===7?'Full OFF':'ON');sheet.getRange(i+3,6).setValue(value);});
    sheet.getRange(9,6).setFormula('=1');sheet.getRange(11,7).setValue(0);
    const clock=Object.assign({},c,{testNow:'2033-11-02T16:30:00Z'}),now=new Date(clock.testNow),person={batch:'BATCH 99',roll:'COPY-0'};
    writeMemberState_(stateStore_(c),person,1,'2033-11-03',now,'TEST_STALE_CACHE','READY');
    const source=JSON.stringify(formulaOrValue_(sheet.getRange(1,6,11,1))),before=JSON.stringify(formulaOrValue_(sheet.getRange(1,1,11,6)));
    let result=initializeTomorrow_(now,clock,false);
    check(result.source==='2033-11-03'&&result.target==='2033-11-04'&&result.count===4&&result.review.length===3,'COUNTS');
    [0,1,2,0.5].forEach(function(value,i){const cell=sheet.getRange(i+3,7);check(cell.getValue()===value&&cell.getFontSize()===10&&cell.getFontWeight()==='normal','NUMBER_'+i);});
    check(sheet.getRange(10,7).getValue()===''&&sheet.getRange(11,7).getValue()===0,'PERMISSION_EXISTING');
    check(source===JSON.stringify(formulaOrValue_(sheet.getRange(1,6,11,1)))&&before===JSON.stringify(formulaOrValue_(sheet.getRange(1,1,11,6))),'SOURCE_UNCHANGED');
    check(initializeTomorrow_(now,clock,false).count===0,'REPEAT');
    const daytime=new Date('2033-11-03T04:00:00Z'),prepared=prepareMealChange_(person,1,daytime,clock);
    check(!prepared.reply&&commitMealChange_(prepared,daytime,'TEST_COPY_ON').result==='MEAL_ON_SUCCESS','DATED_ON');
    clock.testNow='2033-11-03T16:30:00Z';result=initializeTomorrow_(new Date(clock.testNow),clock,false);check(sheet.getRange(3,8).getValue()===1,'NEXT_DAY');
    check(accounts===JSON.stringify(users.getSheetByName('Main').getDataRange().getValues()),'ACCOUNTS_D');
  }finally{
    if(sheet)book.deleteSheet(sheet);
    store.sheet.getRange(1,1,Math.max(saved.length,store.sheet.getLastRow()),7).clearContent();store.sheet.getRange(1,1,saved.length,7).setValues(saved);
    Object.keys(p.getProperties()).filter(function(k){return k.startsWith(prefix)&&!known[k];}).forEach(function(k){p.deleteProperty(k);});p.setProperties(known);
  }
  console.log('Private previous-day copy PASSED: 0/1/2/fraction, stale cache, source review, AL, existing targets, formatting, repeat, next-day confirmation and continuation; fixture/state restored.');
}
function armAdvanceRecovery() {
  const c=getConfig(),p=props_(),now=new Date(),date=calendar_(now),key=catchupKey_(c);
  if(c.enabled||date.today!=='2026-11-02'||date.target!=='2026-11-03'||now.getTime()>=Date.parse('2026-11-02T09:30:00+06:00'))throw new Error('DEFAULT_RECOVERY_NOT_ALLOWED');
  if(p.getProperty('SCHEDULE_TESTED')!==BOT_VERSION||p.getProperty('CALENDAR_TESTED')!==BOT_VERSION||!p.getProperty('ADVANCE_BACKUP_MEAL')||!p.getProperty('ADVANCE_BACKUP_USERS'))throw new Error('DEFAULT_RECOVERY_VALIDATION_REQUIRED');
  const raw=p.getProperty(key);if(raw&&JSON.parse(raw).status==='COMPLETE')throw new Error('DEFAULT_RECOVERY_ALREADY_COMPLETE');
  const preview=initializeMealDefaults_(now,c,true,date);
  p.setProperty(key,JSON.stringify({release:BOT_VERSION,usersId:c.usersId,target:date.target,status:'PENDING',deadline:'2026-11-02T09:30:00+06:00'}));
  console.log(JSON.stringify({automaticRecovery:'ARMED',target:date.target,eligibleBlanks:preview.count,off:preview.off,deadline:'09:30 Asia/Dhaka',mealWrites:0}));
}
function backupAdvanceRelease() {
  if(getConfig().enabled)throw new Error('DISABLE_BEFORE_BACKUP');
  const c=getConfig(),p=props_(),result={};
  ['MEAL','USERS'].forEach(function(kind){const key='ADVANCE_BACKUP_'+kind;if(!p.getProperty(key))p.setProperty(key,SpreadsheetApp.openById(kind==='MEAL'?c.mealId:c.usersId).copy('BECBH PRIVATE BACKUP '+kind+' 2026-11-02 advance preparation').getId());result[kind]=p.getProperty(key);});
  console.log(JSON.stringify(result));
}

function backupRetryRelease() {
  if (getConfig().enabled) throw new Error('DISABLE_BEFORE_BACKUP');
  const c=getConfig(),p=props_();
  ['MEAL','USERS'].forEach(function(kind){
    const key='RETRY_BACKUP_'+kind;
    if(!p.getProperty(key))p.setProperty(key,SpreadsheetApp.openById(kind==='MEAL'?c.mealId:c.usersId).copy('BECBH PRIVATE BACKUP '+kind+' 2026-11-02 automatic retry').getId());
  });
  console.log('Fresh automatic-retry workbook backups preserved. No production meal cells changed.');
}
function retryIntegrationTests_(c) {
  assertPrivateTestConfig_(c);
  const book=SpreadsheetApp.openById(c.mealId),usersBook=SpreadsheetApp.openById(c.usersId),p=props_();
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!usersBook.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  if(matchingMonths_(book,'08/2032').length)throw new Error('TEST_MONTH_ALREADY_EXISTS');
  const store=stateStore_(c),saved=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues();
  const prefix='KNOWN_'+encodeURIComponent(c.usersId)+'_',known={};
  Object.keys(p.getProperties()).filter(function(k){return k.startsWith(prefix);}).forEach(function(k){known[k]=p.getProperty(k);});
  const mainBefore=JSON.stringify(usersBook.getSheetByName('Main').getDataRange().getValues());
  let sheet;
  try {
    sheet=book.insertSheet('08/2032');
    const header=['S.L','ROLL','NAME'].concat(Array.from({length:31},function(_,i){return i+1;}),['Total ON','Total OFF','PAYABLE','Status','Egg/Fish','Mutton/Beef']);
    sheet.getRange(1,1,1,40).setValues([header]);sheet.getRange(2,4).setValue('BATCH 99');
    for(let i=0;i<6;i++){
      sheet.getRange(i+3,1,1,3).setValues([[i+1,'FICTIONAL-'+i,'Example member']]);
      sheet.getRange(i+3,38).setValue(i===5?'Full OFF':'ON');
    }
    const clock=Object.assign({},c,{testNow:'2032-08-29T17:30:00Z'}),now=new Date(clock.testNow);
    writeMemberState_(stateStore_(c),{batch:'BATCH 99',roll:'FICTIONAL-0'},0,'2032-08-31',now,'TEST_RETRY','READY');
    sheet.getRange(3,33,6,1).setValues([[0],[1],[1],[1],[1],[1]]);
    sheet.getRange(5,34).setValue(0);sheet.getRange(6,34).setFormula('=1');sheet.getRange(7,34).setValue(0.35);
    let result=initializeTomorrow_(now,clock,false);
    if(result.count!==2||sheet.getRange(3,34).getValue()!==0||sheet.getRange(4,34).getValue()!==1)throw new Error('TEST_RETRY_LATE_EVENING');
    sheet.getRange(3,34).clearContent();clock.testNow='2032-08-29T18:30:00Z';
    result=initializeTomorrow_(new Date(clock.testNow),clock,false);
    if(result.target!=='2032-08-31'||result.count!==1||sheet.getRange(3,34).getValue()!==0)throw new Error('TEST_RETRY_MIDNIGHT_TARGET');
    if(initializeTomorrow_(new Date(clock.testNow),clock,false).count!==0||sheet.getRange(5,34).getValue()!==0||sheet.getRange(6,34).getFormula()!=='=1'||sheet.getRange(7,34).getValue()!==0.35||sheet.getRange(8,34).getValue()!=='')throw new Error('TEST_RETRY_PRESERVATION');
    const studentNow=new Date('2032-08-30T04:00:00Z'),identity={batch:'BATCH 99',roll:'FICTIONAL-0'};
    [1,0].forEach(function(desired){const prepared=prepareMealChange_(identity,desired,studentNow,clock);if(prepared.reply||prepared.calendar.target!=='2032-08-31'||commitMealChange_(prepared,studentNow,'TEST_ADVANCE_'+desired).result!==(desired?'MEAL_ON_SUCCESS':'MEAL_OFF_SUCCESS'))throw new Error('TEST_ADVANCE_DAYTIME_CHANGE');});
    clock.testNow='2032-08-29T20:00:00Z';
    if(initializeTomorrow_(new Date(clock.testNow),clock,false).skipped!=='OUTSIDE_NIGHT_WINDOW')throw new Error('TEST_RETRY_CUTOFF');
    if(mainBefore!==JSON.stringify(usersBook.getSheetByName('Main').getDataRange().getValues()))throw new Error('TEST_RETRY_ACCOUNTS_CHANGED');
  } finally {
    if(sheet)book.deleteSheet(sheet);
    store.sheet.getRange(1,1,Math.max(saved.length,store.sheet.getLastRow()),7).clearContent();
    store.sheet.getRange(1,1,saved.length,7).setValues(saved);
    Object.keys(p.getProperties()).filter(function(k){return k.startsWith(prefix)&&!known[k];}).forEach(function(k){p.deleteProperty(k);});
    p.setProperties(known);
  }
  console.log('Private advance/retry tests PASSED: day +2 evening target, stable midnight date, next-day ON/OFF confirmation, protected values, 2 AM stop, repeat, account column D; fixture and saved choices restored.');
}
function assertPrivateTestConfig_(c) {
  const p = props_();
  const meal = p.getProperty('TEST_MEAL'), users = p.getProperty('TEST_USERS');
  const forbidden = [
    p.getProperty('MEAL_SHEET_ID'), p.getProperty('USERS_SHEET_ID'),
    p.getProperty('BACKUP_MEAL'), p.getProperty('BACKUP_USERS'),
    p.getProperty('CONTINUATION_BACKUP_MEAL'), p.getProperty('CONTINUATION_BACKUP_USERS'),
    p.getProperty('CALENDAR_BACKUP_MEAL'), p.getProperty('CALENDAR_BACKUP_USERS'),
    p.getProperty('SCHEDULE_BACKUP_MEAL'), p.getProperty('SCHEDULE_BACKUP_USERS'),
    p.getProperty('RETRY_BACKUP_MEAL'), p.getProperty('RETRY_BACKUP_USERS'),
    p.getProperty('ADVANCE_BACKUP_MEAL'), p.getProperty('ADVANCE_BACKUP_USERS'),
    p.getProperty('COLUMN_COPY_BACKUP_MEAL'), p.getProperty('COLUMN_COPY_BACKUP_USERS'),
    p.getProperty('STATE_LOG_RESET_BACKUP_20261031'),
    p.getProperty('IDENTITY_REPAIR_BACKUP_USERS'),
    p.getProperty('STAFF_REPAIR_BACKUP_20261122'),
    'example-production-meal',
    'example-production-users'
  ];
  if (!meal || !users || meal === users || c.mealId !== meal || c.usersId !== users ||
      forbidden.indexOf(meal) !== -1 || forbidden.indexOf(users) !== -1) {
    throw new Error('PRIVATE_TEST_COPIES_REQUIRED');
  }
}
function recoveryIntegrationTests_(c) {
  assertPrivateTestConfig_(c);
  const p=props_(),book=SpreadsheetApp.openById(c.mealId),usersBook=SpreadsheetApp.openById(c.usersId);
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!usersBook.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  if(matchingMonths_(book,'11/2026').length)throw new Error('TEST_MONTH_ALREADY_EXISTS');
  const store=stateStore_(c),saved=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues();
  const key=catchupKey_(c),prior=p.getProperty(key),prefix='KNOWN_'+encodeURIComponent(c.usersId)+'_',known={};
  Object.keys(p.getProperties()).filter(function(k){return k.startsWith(prefix);}).forEach(function(k){known[k]=p.getProperty(k);});
  let sheet;
  try {
    sheet=book.insertSheet('11/2026');
    sheet.getRange(1,1,1,40).setValues([['S.L','ROLL','NAME'].concat(Array.from({length:31},function(_,i){return i+1;}),['Total ON','Total OFF','PAYABLE','Status','Egg/Fish','Mutton/Beef'])]);
    sheet.getRange(2,4).setValue('BATCH 99');
    for(let i=0;i<6;i++){sheet.getRange(i+3,1,1,3).setValues([[i+1,'RECOVERY-'+i,'Example member']]);sheet.getRange(i+3,38).setValue(i===5?'Full OFF':'ON');}
    const clock=Object.assign({},c,{testNow:'2026-11-02T01:00:00Z'}),now=new Date(clock.testNow);
    writeMemberState_(stateStore_(c),{batch:'BATCH 99',roll:'RECOVERY-0'},0,'2026-11-03',now,'TEST_RECOVERY','READY');
    sheet.getRange(3,5,6,1).setValues([[0],[1],[1],[1],[1],[1]]);
    sheet.getRange(5,6).setValue(0);sheet.getRange(6,6).setFormula('=1');sheet.getRange(7,6).setValue(0.35);
    p.setProperty(key,JSON.stringify({release:BOT_VERSION,usersId:c.usersId,target:'2026-11-03',status:'PENDING'}));
    const filled=initializeTomorrow_(now,clock,false);
    if(filled.target!=='2026-11-03'||filled.count!==2||filled.off!==1||sheet.getRange(3,6).getValue()!==0||sheet.getRange(4,6).getValue()!==1)throw new Error('TEST_RECOVERY_FILL');
    if(initializeTomorrow_(now,clock,false).count!==0||sheet.getRange(5,6).getValue()!==0||sheet.getRange(6,6).getFormula()!=='=1'||sheet.getRange(7,6).getValue()!==0.35||sheet.getRange(8,6).getValue()!=='')throw new Error('TEST_RECOVERY_PRESERVE');
    sheet.getRange(3,6).clearContent();clock.testNow='2026-11-02T03:30:00Z';
    if(initializeTomorrow_(new Date(clock.testNow),clock,false).skipped!=='OUTSIDE_NIGHT_WINDOW'||sheet.getRange(3,6).getValue()!=='')throw new Error('TEST_RECOVERY_DEADLINE');
  } finally {
    if(sheet)book.deleteSheet(sheet);
    store.sheet.getRange(1,1,Math.max(saved.length,store.sheet.getLastRow()),7).clearContent();store.sheet.getRange(1,1,saved.length,7).setValues(saved);
    Object.keys(p.getProperties()).filter(function(k){return k.startsWith(prefix)&&!known[k];}).forEach(function(k){p.deleteProperty(k);});p.setProperties(known);
    if(prior)p.setProperty(key,prior);else p.deleteProperty(key);
  }
  console.log('Private automatic recovery PASSED: saved OFF/ON, blank-only, protected values, repeat safety, strict 09:30 cutoff; copied state and fixtures restored.');
}
function runPrivateCopyTests() {
  const p = props_();
  // This runner never changes the production switch, webhook, activation time, or triggers.
  const c = {mealId: p.getProperty('TEST_MEAL'), usersId: p.getProperty('TEST_USERS'), timezone: 'Asia/Dhaka', enabled: true};
  assertPrivateTestConfig_(c);
  const meal = SpreadsheetApp.openById(c.mealId), users = SpreadsheetApp.openById(c.usersId);
  if (!meal.getName().startsWith('BECBH PRIVATE TEST MEAL ') ||
      !users.getName().startsWith('BECBH PRIVATE TEST USERS ')) throw new Error('TEST_COPY_NAMES_INVALID');
  try {
    spreadsheetIntegrationTests_(c);
    calendarIntegrationTests_(c);
    p.setProperty('CONTINUATION_TESTED', BOT_VERSION);
    p.setProperty('CALENDAR_TESTED', BOT_VERSION);
    console.log(JSON.stringify({privateCopyTests: 'PASSED', checkedAt: new Date().toISOString(), accounts: users_(c).length}));
  } finally {
    ['SESSION_TEST_A', 'SESSION_TEST_B', 'AUTH_TEST_A', 'AUTH_TEST_B'].forEach(function (key) { p.deleteProperty(key); });
  }
}
/** Focused wording check; changes and restores only a guarded private-copy member. */
function runPrivateReplyLinkTest(){
  const p=props_(),c={mealId:p.getProperty('TEST_MEAL'),usersId:p.getProperty('TEST_USERS'),enabled:true};assertPrivateTestConfig_(c);
  const book=SpreadsheetApp.openById(c.mealId),usersBook=SpreadsheetApp.openById(c.usersId);
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!usersBook.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  const sheet=monthSheet_(book,'09/2026'),store=stateStore_(c),person=roster_(sheet).find(function(r){const s=store.members[identityKey_(r.batch,r.roll)];return r.status==='ON'&&s&&s.status==='READY';});
  if(!person)throw new Error('TEST_STATE_REQUIRED');
  const now=new Date('2026-09-26T04:00:00Z'),cell=sheet.getRange(person.row,dayColumn_(sheet,calendar_(now))),value=cell.getValue(),formula=cell.getFormula();
  const style=[cell.getFontSize(),cell.getFontWeight(),cell.getFontColor()],saved=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues(),known=knownMemberKey_(c,person),knownBefore=p.getProperty(known);
  try{
    cell.setValue(1);writeMemberState_(store,person,1,'2026-09-27',now,'TEST_LINK','READY');
    [0,1].forEach(function(desired){const prepared=prepareMealChange_(person,desired,now,c);if(prepared.reply)throw new Error('TEST_LINK_PREPARE');const reply=commitMealChange_(prepared,now,'TEST_LINK_'+desired);if(reply.result!==(desired?'MEAL_ON_SUCCESS':'MEAL_OFF_SUCCESS')||!reply.text.endsWith('\n\nPlease check the meal sheet:\nhttps://docs.google.com/spreadsheets/d/'+encodeURIComponent(c.mealId)+'/edit?usp=sharing'))throw new Error('TEST_LINK_REPLY');});
  }finally{
    if(formula)cell.setFormula(formula);else cell.setValue(value);cell.setFontSize(style[0]).setFontWeight(style[1]).setFontColor(style[2]);
    store.sheet.getRange(1,1,saved.length,7).setValues(saved);if(knownBefore)p.setProperty(known,knownBefore);else p.deleteProperty(known);
  }
  p.setProperty('REPLY_LINK_TESTED','2026-11-01');console.log('Private reply-link test PASSED: confirmed OFF and ON include the configured meal workbook; copied meal, style and preference restored.');
}
/** November release backup; never overwrites an earlier release backup. */
function backupScheduleRelease() {
  const c = getConfig(), p = props_();
  if (c.enabled) throw new Error('DISABLE_BEFORE_BACKUP');
  locked_(function () {
    ['MEAL', 'USERS'].forEach(function (kind) {
      const key = 'SCHEDULE_BACKUP_' + kind;
      if (!p.getProperty(key)) {
        const original = SpreadsheetApp.openById(kind === 'MEAL' ? c.mealId : c.usersId);
        const copy = original.copy('BECBH PRIVATE BACKUP ' + kind + ' 2026-11-01 schedule repair');
        p.setProperty(key, copy.getId());
      }
    });
    console.log(JSON.stringify({mealBackup:p.getProperty('SCHEDULE_BACKUP_MEAL'),usersBackup:p.getProperty('SCHEDULE_BACKUP_USERS')}));
  });
}
function digest_(value) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(value)).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join(''); }
/** One-time reviewed repair. Date and columns are deliberate; never run as daily maintenance. */
function novemberRepairPlan_(c, backup) {
  const date=validDate_(2026,11,2), book=SpreadsheetApp.openById(c.mealId), sheet=monthSheet_(book,date.month);
  const col=dayColumn_(sheet,date), entries=roster_(sheet), store=stateStore_(c), prior=backup.members?backup:stateStore_(backup);
  const n=sheet.getLastRow(), values=sheet.getRange(1,4,n,2).getValues(), formulas=sheet.getRange(1,4,n,2).getFormulas();
  const mergedBaseline=mergedDayRows_(sheet,4,n),mergedTarget=mergedDayRows_(sheet,5,n);
  const accounts=users_(c), ids={}, passwords={};
  accounts.forEach(function(u){const key=identityKey_(u.batch,u.roll);if(ids[key]||passwords[u.password])throw new Error('DUPLICATE_USER_IDENTITY');ids[key]=true;passwords[u.password]=true;if(entries.filter(function(r){return identityKey_(r.batch,r.roll)===key;}).length!==1)throw new Error('UNMAPPED_USER');});
  const log=logSheet_(c), logs=log.getRange(1,1,log.getLastRow(),10).getValues(), confirmed={};
  logs.slice(1).forEach(function(r){if(r[5]===date.target&&/^MEAL_(ON|OFF)_SUCCESS$/.test(r[8])&&(r[7]===0||r[7]===1))confirmed[identityKey_(r[3],r[4])]=r[7];});
  const problems=[], states=[], cells=[], fonts=[];
  entries.forEach(function(r){
    const key=identityKey_(r.batch,r.roll), current=store.members[key], old=prior.members[key], v=values[r.row-1], f=formulas[r.row-1];
    if(!ids[key]) {problems.push('ACCOUNT_MISSING_ROW_'+r.row);return;}
    let desired,source;
    if(Object.prototype.hasOwnProperty.call(confirmed,key)){desired=confirmed[key];source='CONFIRMED';}
    else if(current&&current.effective===date.target&&current.status==='READY'&&current.revision.indexOf('REPAIR_NOV2_STATE')===-1){desired=current.state;source='CURRENT';}
    else if(!mergedBaseline[r.row]&&!f[0]&&(v[0]===0||v[0]===1)){desired=v[0];source='NOVEMBER_1';}
    else if(old&&old.status==='READY'&&old.effective<=date.target){desired=old.state;source='BACKUP';}
    else {problems.push('STATE_UNRESOLVED_ROW_'+r.row);return;}
    if(current&&current.status!=='READY'&&current.revision.indexOf('REPAIR_NOV2_STATE')===-1){problems.push('PENDING_STATE_ROW_'+r.row);return;}
    if(!current||current.effective<=date.target){
      if(!current||current.state!==desired||current.effective!==date.target||current.status!=='READY')states.push({batch:r.batch,roll:r.roll,desired:desired,source:source,before:current?current.revision:null});
    }
    // Preserve existing zeros and all protected values. Only the reviewed erroneous ones or genuine blanks can change.
    if(!mergedTarget[r.row]&&r.status==='ON'&&!f[1]&&(v[1]===''||(v[1]===1&&desired===0)))cells.push({row:r.row,batch:r.batch,roll:r.roll,before:v[1],after:desired});
    if(!mergedTarget[r.row]&&!f[1]&&(v[1]===0||v[1]===1))fonts.push(r.row);
  });
  return {target:date.target,roster:entries.length,states:states,cells:cells,fonts:fonts,problems:problems};
}
function novemberRepairConfig_(){const p=props_();return {c:getConfig(),backup:{usersId:p.getProperty('STATE_LOG_RESET_BACKUP_20261031')}};}
function previewNovemberRepair(){
  const x=novemberRepairConfig_(),plan=novemberRepairPlan_(x.c,x.backup),p=props_();
  if(!p.getProperty('NOV2_REPAIR_COMPLETE')){
    const current=monthSheet_(SpreadsheetApp.openById(x.c.mealId),'11/2026'),before=monthSheet_(SpreadsheetApp.openById(p.getProperty('SCHEDULE_BACKUP_MEAL')),'11/2026'),n=current.getLastRow();
    const a=formulaOrValue_(before.getRange(1,4,n,30)),b=formulaOrValue_(current.getRange(1,4,n,30)),diffs=[],events=logSheet_(x.c).getRange(1,1,logSheet_(x.c).getLastRow(),10).getValues();
    a.forEach(function(row,i){row.forEach(function(v,j){if(JSON.stringify(v)!==JSON.stringify(b[i][j])&&!(j===1&&events.some(function(e){return e[1]==='REPAIR_NOV2_E'+(i+1)&&['PREPARED','REPAIRED'].indexOf(e[8])!==-1;})))diffs.push({row:i+1,column:j+4,before:v,after:b[i][j]});});});
    const recorded=JSON.stringify(diffs);if(recorded.length>8000)throw new Error('REPAIR_FRESH_BACKUP_REQUIRED');p.setProperty('NOV2_PREEXISTING_DIFFS',recorded);
  }
  p.setProperty('NOV2_REPAIR_PREVIEW',digest_(plan));console.log(JSON.stringify({target:plan.target,roster:plan.roster,states:plan.states.length,changes:plan.cells.length,off:plan.cells.filter(function(r){return r.after===0;}).length,cells:plan.cells.map(function(r){return 'E'+r.row;}),preexistingChanges:JSON.parse(p.getProperty('NOV2_PREEXISTING_DIFFS')||'[]').map(function(r){return columnLetter_(r.column)+r.row;}),problems:plan.problems}));
}
function inspectNovemberRepairExclusions(){
  const x=novemberRepairConfig_(),plan=novemberRepairPlan_(x.c,x.backup),sheet=monthSheet_(SpreadsheetApp.openById(x.c.mealId),'11/2026');
  const data=sheet.getRange(1,4,sheet.getLastRow(),2).getValues();
  const excluded=roster_(sheet).filter(function(r){return r.status==='ON'&&data[r.row-1][0]===0&&data[r.row-1][1]===1&&!plan.cells.some(function(p){return p.row===r.row;});});
  console.log(JSON.stringify(excluded.map(function(r){return {row:r.row,baselineFormula:!!sheet.getRange(r.row,4).getFormula(),targetFormula:!!sheet.getRange(r.row,5).getFormula(),baselineMerges:sheet.getRange(r.row,4).getMergedRanges().map(function(m){return m.getA1Notation();}),targetMerges:sheet.getRange(r.row,5).getMergedRanges().map(function(m){return m.getA1Notation();})};})));
}
function applyNovemberRepair_(c,backup,now,expected){
  if(c.enabled)throw new Error('DISABLE_BEFORE_REPAIR');
  let plan=novemberRepairPlan_(c,backup);
  if(plan.problems.length||digest_(plan)!==expected)throw new Error('REPAIR_PREVIEW_CHANGED');
  const sheet=monthSheet_(SpreadsheetApp.openById(c.mealId),'11/2026'), log=logSheet_(c), store=stateStore_(c);
  // All source cells, preferences, mappings and successful confirmations are re-read immediately before mutation.
  if(digest_(novemberRepairPlan_(c,backup))!==expected)throw new Error('REPAIR_PREVIEW_CHANGED');
  const stateRows=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues(), known={};
  plan.states.forEach(function(r){const old=store.members[identityKey_(r.batch,r.roll)],index=old?old.row-1:stateRows.length;stateRows[index]=[r.batch,r.roll,r.desired,plan.target,now.toISOString(),'REPAIR_NOV2_STATE','PENDING'];known[knownMemberKey_(c,r)]='1';});
  if(plan.states.length){
    props_().setProperties(known);
    store.sheet.getRange(2,1,stateRows.length-1,2).setNumberFormat('@');store.sheet.getRange(2,4,stateRows.length-1,1).setNumberFormat('@');
    store.sheet.getRange(2,1,stateRows.length-1,7).setValues(stateRows.slice(1));
  }
  SpreadsheetApp.flush();
  const freshRoster=roster_(sheet),n=sheet.getLastRow(),freshValues=sheet.getRange(1,5,n,1).getValues(),freshFormulas=sheet.getRange(1,5,n,1).getFormulas();
  const freshMerged=mergedDayRows_(sheet,5,n);
  if(plan.cells.some(function(r){return freshMerged[r.row]||!freshRoster.some(function(p){return p.row===r.row&&p.status==='ON'&&identityKey_(p.batch,p.roll)===identityKey_(r.batch,r.roll);})||freshFormulas[r.row-1][0]||freshValues[r.row-1][0]!==r.before;}))throw new Error('REPAIR_CELL_CHANGED');
  const history=log.getRange(1,1,log.getLastRow(),10).getValues(),audit=[];
  plan.cells.forEach(function(r){const id='REPAIR_NOV2_E'+r.row;if(!history.some(function(h){return h[1]===id;}))audit.push([now,id,'REPAIR',r.batch,r.roll,plan.target,r.before,r.after,'PREPARED','N/A']);});
  if(audit.length)log.getRange(log.getLastRow()+1,1,audit.length,10).setValues(audit);
  SpreadsheetApp.flush();
  [0,1].forEach(function(value){const addresses=plan.cells.filter(function(r){return r.after===value;}).map(function(r){return 'E'+r.row;});if(addresses.length)formatMeal_(sheet.getRangeList(addresses)).setValue(value);});
  SpreadsheetApp.flush();
  const afterValues=sheet.getRange(1,5,n,1).getValues();
  const mismatches=plan.cells.filter(function(r){return afterValues[r.row-1][0]!==r.after;});
  if(mismatches.length){console.log(JSON.stringify({repairValueMismatches:mismatches.slice(0,5).map(function(r){return {row:r.row,expected:r.after,actual:afterValues[r.row-1][0],type:typeof afterValues[r.row-1][0]};}),count:mismatches.length}));throw new Error('REPAIR_VERIFY_FAILED');}
  const auditRows=log.getRange(1,1,log.getLastRow(),10).getValues(),finished=[];
  auditRows.forEach(function(r,i){const m=/^REPAIR_NOV2_E(\d+)$/.exec(String(r[1]));if(m&&r[8]==='PREPARED'&&afterValues[Number(m[1])-1][0]===r[7])finished.push('I'+(i+1));});
  if(finished.length)log.getRangeList(finished).setValue('REPAIRED');
  const current=stateStore_(c);
  const ready=[];plan.states.forEach(function(r){const saved=current.members[identityKey_(r.batch,r.roll)];if(!saved||saved.state!==r.desired)throw new Error('STATE_NEEDS_REVIEW');ready.push('G'+saved.row);});
  if(ready.length)current.sheet.getRangeList(ready).setValue('READY');
  if(plan.fonts.length)formatMeal_(sheet.getRangeList(plan.fonts.map(function(r){return 'E'+r;})));
  SpreadsheetApp.flush();
  const after=novemberRepairPlan_(c,backup);
  if(after.cells.length||after.states.length||after.problems.length){console.log(JSON.stringify({repairRemainingCells:after.cells.length,repairRemainingStates:after.states.length,repairProblems:after.problems.slice(0,5),stateSample:after.states.slice(0,2).map(function(r){return {source:r.source,desired:r.desired,before:r.before};})}));throw new Error('REPAIR_VERIFY_FAILED');}
  return {repair:'COMPLETE',statesRestored:plan.states.length,cellsChanged:plan.cells.length,remaining:0};
}
function applyNovemberRepair(){
  const x=novemberRepairConfig_(),p=props_();
  if(p.getProperty('SCHEDULE_TESTED')!==BOT_VERSION||!p.getProperty('SCHEDULE_BACKUP_MEAL')||!p.getProperty('SCHEDULE_BACKUP_USERS'))throw new Error('REPAIR_PREREQUISITES_REQUIRED');
  locked_(function(){if(p.getProperty('NOV2_REPAIR_COMPLETE')){const remaining=novemberRepairPlan_(x.c,x.backup);if(remaining.cells.length||remaining.states.length||remaining.problems.length)throw new Error('REPAIR_ALREADY_COMPLETE');console.log('Repair already complete; no data changed.');return;}const result=applyNovemberRepair_(x.c,x.backup,new Date(),p.getProperty('NOV2_REPAIR_PREVIEW'));p.setProperty('NOV2_REPAIR_COMPLETE',new Date().toISOString());console.log(JSON.stringify(result));});
}
/** Set CHECKER_PREFERENCE to {"batch":"BATCH 10","roll":"example","state":0}; preview, then apply. No dated meal cell is written. */
function checkerPreferencePlan_(){
  const c=getConfig(), input=JSON.parse(props_().getProperty('CHECKER_PREFERENCE')||'null');
  if(!input||typeof input.batch!=='string'||typeof input.roll!=='string'||[0,1].indexOf(input.state)===-1)throw new Error('CHECKER_INPUT_INVALID');
  const now=new Date(), record=mealRecord_(input,now,c), matches=users_(c).filter(function(u){return identityKey_(u.batch,u.roll)===identityKey_(input.batch,input.roll);});
  if(matches.length!==1||record.sheet.getRange(record.row,38).getValue()!=='ON')throw new Error('CHECKER_MEMBER_INVALID');
  const store=stateStore_(c),old=store.members[identityKey_(input.batch,input.roll)];
  if(old&&old.status!=='READY')throw new Error('STATE_NEEDS_REVIEW');
  return {batch:input.batch,roll:input.roll,state:input.state,target:record.calendar.target,before:old?old.revision:null};
}
function previewCheckerPreference(){const plan=checkerPreferencePlan_();props_().setProperty('CHECKER_PREVIEW',digest_(plan));console.log(JSON.stringify(plan));}
function applyCheckerPreference(){locked_(function(){const plan=checkerPreferencePlan_();if(digest_(plan)!==props_().getProperty('CHECKER_PREVIEW'))throw new Error('CHECKER_PREVIEW_CHANGED');const c=getConfig(),store=stateStore_(c),now=new Date();writeMemberState_(store,plan,plan.state,plan.target,now,'CHECKER_PREFERENCE','READY');logSheet_(c).appendRow([now,'CHECKER_'+now.getTime(),'PREFERENCE',plan.batch,plan.roll,plan.target,'',plan.state,'PREFERENCE_ONLY','N/A']);props_().deleteProperty('CHECKER_PREFERENCE');props_().deleteProperty('CHECKER_PREVIEW');console.log('Continuing preference saved. Dated meal cells unchanged.');});}
function runPrivateScheduleTests(){
  const p=props_(),c={mealId:p.getProperty('TEST_MEAL'),usersId:p.getProperty('TEST_USERS'),timezone:'Asia/Dhaka',enabled:true};assertPrivateTestConfig_(c);
  p.deleteProperty('SCHEDULE_CORE_TESTED');
  const book=SpreadsheetApp.openById(c.mealId),users=SpreadsheetApp.openById(c.usersId);
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!users.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  spreadsheetIntegrationTests_(c);
  columnCopyIntegrationTests_(c);
  retryIntegrationTests_(c);
  recoveryIntegrationTests_(c);
  if(matchingMonths_(book,'11/2026').length)throw new Error('TEST_MONTH_ALREADY_EXISTS');
  const state=stateStore_(c),saved=state.sheet.getRange(1,1,state.sheet.getLastRow(),7).getValues(),knownPrefix='KNOWN_'+encodeURIComponent(c.usersId)+'_',knownBefore={};
  Object.keys(p.getProperties()).filter(function(k){return k.startsWith(knownPrefix);}).forEach(function(k){knownBefore[k]=p.getProperty(k);});
  let fixture;
  try{
    fixture=book.insertSheet('11/2026',{template:monthSheet_(book,'09/2026')});
    const testAccounts=users_(c).map(function(u){return identityKey_(u.batch,u.roll);});
    roster_(fixture).forEach(function(r){if(testAccounts.indexOf(identityKey_(r.batch,r.roll))===-1)fixture.getRange(r.row,3).clearContent();});
    const person=roster_(fixture).find(function(r){return r.status==='ON';});
    fixture.getRange(person.row,4).setValue(0);fixture.getRange(person.row,5).setValue(1);
    state.sheet.getRange(2,1,state.sheet.getLastRow()-1,7).clearContent();
    const repairConfig=Object.assign({},c,{enabled:false}),baseline={members:{}};
    // Fictional backup preferences make this fixture independent of old disposable-copy state.
    roster_(fixture).forEach(function(r){baseline.members[identityKey_(r.batch,r.roll)]={state:1,effective:'2026-09-27',status:'READY'};});
    let plan=novemberRepairPlan_(repairConfig,baseline);
    if(plan.problems.length||!plan.cells.some(function(r){return r.row===person.row&&r.after===0;})){console.log(JSON.stringify({privateRepairProblems:plan.problems.slice(0,10),problemCount:plan.problems.length,roster:plan.roster,changes:plan.cells.length}));throw new Error('TEST_REPAIR_PLAN');}
    applyNovemberRepair_(repairConfig,baseline,new Date(),digest_(plan));
    plan=novemberRepairPlan_(repairConfig,baseline);
    if(plan.cells.length||plan.states.length||fixture.getRange(person.row,5).getValue()!==0||fixture.getRange(person.row,5).getFontSize()!==10||fixture.getRange(person.row,5).getFontWeight()!=='normal')throw new Error('TEST_REPAIR_RESULT');
    const after=stateStore_(c),savedPerson=after.members[identityKey_(person.batch,person.roll)];
    after.sheet.getRange(savedPerson.row,1,1,7).clearContent();
    let blocked=false;try{memberState_(stateStore_(c),person,'2026-11-03');}catch(e){blocked=e.message==='STATE_NEEDS_REVIEW';}
    if(!blocked)throw new Error('TEST_DELETED_STATE');
  }finally{
    if(fixture)book.deleteSheet(fixture);
    state.sheet.getRange(1,1,state.sheet.getLastRow(),7).clearContent();
    state.sheet.getRange(1,1,saved.length,7).setValues(saved);
    Object.keys(p.getProperties()).filter(function(k){return k.startsWith(knownPrefix);}).forEach(function(k){if(!knownBefore[k])p.deleteProperty(k);});p.setProperties(knownBefore);
    ['SESSION_TEST_A','SESSION_TEST_B','AUTH_TEST_A','AUTH_TEST_B'].forEach(function(k){p.deleteProperty(k);});
  }
  p.setProperty('SCHEDULE_CORE_TESTED',BOT_VERSION);
  console.log('Private schedule and recovery tests PASSED: login, confirmation, defaults, protected values, column D, recovery, formatting, repeat safety, deleted-state guard; test cleanup completed.');
}
function finishScheduleValidation(){const p=props_();if(p.getProperty('SCHEDULE_CORE_TESTED')!==BOT_VERSION||[0,1,2,3].some(function(i){return p.getProperty('SCHEDULE_CALENDAR_'+i)!==BOT_VERSION;}))throw new Error('PRIVATE_SCHEDULE_TESTS_REQUIRED');p.setProperties({SCHEDULE_TESTED:BOT_VERSION,CALENDAR_TESTED:BOT_VERSION});console.log('All private schedule, repair and four calendar cases PASSED.');}
function verifyScheduleRelease(){
  const c=getConfig(),p=props_(),beforeBook=SpreadsheetApp.openById(p.getProperty('SCHEDULE_BACKUP_MEAL')),book=SpreadsheetApp.openById(c.mealId),beforeUsers=SpreadsheetApp.openById(p.getProperty('SCHEDULE_BACKUP_USERS')),usersBook=SpreadsheetApp.openById(c.usersId);
  function same(a,b,label){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error('VERIFY_'+label);}
  const main=usersBook.getSheetByName('Main'),oldMain=beforeUsers.getSheetByName('Main');
  same(formulaOrValue_(oldMain.getRange(1,1,oldMain.getLastRow(),5)),formulaOrValue_(main.getRange(1,1,main.getLastRow(),5)),'ACCOUNTS_CHANGED');
  const sheet=monthSheet_(book,'11/2026'),old=monthSheet_(beforeBook,'11/2026'),roster=roster_(sheet),n=sheet.getLastRow();
  same(formulaOrValue_(old.getRange(1,1,n,3)),formulaOrValue_(sheet.getRange(1,1,n,3)),'IDENTITY');
  same(formulaOrValue_(old.getRange(1,35,n,8)),formulaOrValue_(sheet.getRange(1,35,n,8)),'TOTALS_STATUS_FOOD');
  const a=formulaOrValue_(old.getRange(1,4,n,30)),b=formulaOrValue_(sheet.getRange(1,4,n,30)),events=logSheet_(c).getRange(1,1,logSheet_(c).getLastRow(),10).getValues(),changed=[],preserved=JSON.parse(p.getProperty('NOV2_PREEXISTING_DIFFS')||'[]');
  a.forEach(function(row,i){row.forEach(function(value,j){if(JSON.stringify(value)!==JSON.stringify(b[i][j])){
    if(preserved.some(function(r){return r.row===i+1&&r.column===j+4&&JSON.stringify(r.before)===JSON.stringify(value)&&JSON.stringify(r.after)===JSON.stringify(b[i][j]);}))return;
    const member=roster.find(function(r){return r.row===i+1;});
    if(j!==1||!member||member.status!=='ON'||value.formula||b[i][j].formula||!events.some(function(r){return r[1]==='REPAIR_NOV2_E'+(i+1)&&r[6]===value.value&&r[7]===b[i][j].value&&r[8]==='REPAIRED';}))throw new Error('VERIFY_UNRELATED_MEAL_CHANGE');
    changed.push('E'+(i+1));
  }});});
  beforeBook.getSheets().filter(function(s){return s.getName()!=='11/2026';}).forEach(function(s){const target=book.getSheetByName(s.getName());if(!target)throw new Error('VERIFY_TAB_MISSING');same(formulaOrValue_(s.getDataRange()),formulaOrValue_(target.getDataRange()),'OTHER_TAB');});
  const values=sheet.getRange(1,5,n,1).getValues(),formulas=sheet.getRange(1,5,n,1).getFormulas(),sizes=sheet.getRange(1,5,n,1).getFontSizes(),weights=sheet.getRange(1,5,n,1).getFontWeights(),colors=sheet.getRange(1,5,n,1).getFontColors();
  const numeric=roster.filter(function(r){return !formulas[r.row-1][0]&&[0,1].indexOf(values[r.row-1][0])!==-1;});
  if(numeric.some(function(r){return sizes[r.row-1][0]!==10||weights[r.row-1][0]!=='normal'||colors[r.row-1][0].toLowerCase()!=='#000000';}))throw new Error('VERIFY_FONT');
  const store=stateStore_(c);roster.forEach(function(r){if(memberState_(store,r,'2026-11-02').status!=='READY')throw new Error('STATE_NEEDS_REVIEW');});
  console.log(JSON.stringify({verified:'PASSED',accounts:users_(c).length,roster:roster.length,changedCells:changed.length,cells:changed,preservedPreexistingChanges:preserved.map(function(r){return columnLetter_(r.column)+r.row;}),formattedCells:numeric.length,manualD319:sheet.getRange(319,4).getValue(),accountColumnD:'UNCHANGED',otherTabs:'UNCHANGED',totalsStatusFood:'UNCHANGED'}));
}
function verifyDirectAcknowledgment(){
  const c=getConfig();
  // Valid route secret, deliberately unsupported update: tests transport without creating a meal/login event.
  let response;try{response=UrlFetchApp.fetch(c.webappUrl+'?key='+encodeURIComponent(c.webhookSecret),{method:'post',contentType:'application/json',payload:JSON.stringify({probe:'ACK_ONLY'}),followRedirects:false,muteHttpExceptions:true});}catch(_){throw new Error('DIRECT_ACK_NETWORK_FAILED');}
  const headers=response.getAllHeaders(),redirect=Object.keys(headers).some(function(k){return k.toLowerCase()==='location';}),code=response.getResponseCode();
  console.log(JSON.stringify({directWebhookStatus:code,redirect:redirect}));
  if(code!==200||redirect)throw new Error('DIRECT_ACK_FAILED');
}
/** Identity-only maintenance. Caller holds the script lock for production. */
function renameMember_(c,batch,oldRoll,newRoll,now,apply){
  if(apply&&c.enabled)throw new Error('DISABLE_BEFORE_IDENTITY_REPAIR');
  if(!str_(batch)||!str_(oldRoll)||!str_(newRoll)||oldRoll===newRoll)throw new Error('IDENTITY_INPUT_INVALID');
  const book=SpreadsheetApp.openById(c.usersId),main=book.getSheetByName('Main'),before=main.getRange(1,1,main.getLastRow(),5).getValues();
  users_(c);const oldId={batch:batch,roll:oldRoll},newId={batch:batch,roll:newRoll},store=stateStore_(c),oldKey=identityKey_(batch,oldRoll),newKey=identityKey_(batch,newRoll);
  const target=calendar_(now),meal=monthSheet_(SpreadsheetApp.openById(c.mealId),target.month),matches=roster_(meal).filter(function(r){return identityKey_(r.batch,r.roll)===newKey;});
  if(matches.length!==1)throw new Error('NEW_ROLL_MEAL_MATCH_REQUIRED');
  const journalKey='IDENTITY_REPAIR_'+c.usersId+'_'+encodeURIComponent(oldKey),raw=props_().getProperty(journalKey);let journal=raw?JSON.parse(raw):null;
  if(journal&&journal.newRoll!==newRoll)throw new Error('IDENTITY_REPAIR_CONFLICT');
  if(journal&&journal.phase==='READY'){
    const s=store.members[newKey],row=before[journal.accountRow-1];if(!s||s.status!=='READY'||s.state!==journal.state[2]||str_(row[1])!==newRoll||str_(row[4])!==batch)throw new Error('IDENTITY_REPAIR_CONFLICT');
    return {renamed:false,alreadyComplete:true,batch:batch,roll:newRoll,preference:s.state};
  }
  if(!journal){
    const oldAccounts=[],newAccounts=[];before.slice(1).forEach(function(r,i){if(str_(r[4])===batch&&str_(r[1])===oldRoll)oldAccounts.push(i+2);if(str_(r[4])===batch&&str_(r[1])===newRoll)newAccounts.push(i+2);});
    const old=store.members[oldKey];if(oldAccounts.length!==1||newAccounts.length||!old||old.status!=='READY'||store.members[newKey])throw new Error('IDENTITY_REPAIR_CONFLICT');
    journal={accountRow:oldAccounts[0],stateRow:old.row,state:store.sheet.getRange(old.row,1,1,7).getValues()[0],oldRoll:oldRoll,newRoll:newRoll,batch:batch,phase:'PREPARED'};
  }
  const currentState=store.sheet.getRange(journal.stateRow,1,1,7).getValues()[0],currentAccount=before[journal.accountRow-1];
  if(str_(currentAccount[4])!==batch||[oldRoll,newRoll].indexOf(str_(currentAccount[1]))===-1||[oldRoll,newRoll].indexOf(str_(currentState[1]))===-1||currentState.some(function(v,i){return i!==1&&i!==6&&JSON.stringify(v)!==JSON.stringify(journal.state[i]);})||['READY','PENDING'].indexOf(currentState[6])===-1)throw new Error('IDENTITY_REPAIR_CONFLICT');
  if(!apply)return {batch:batch,oldRoll:oldRoll,newRoll:newRoll,accountRow:journal.accountRow,stateRow:journal.stateRow,preference:journal.state[2],mealRow:matches[0].row};
  props_().setProperty(journalKey,JSON.stringify(journal));props_().setProperty(knownMemberKey_(c,newId),'1');props_().setProperty(knownMemberKey_(c,oldId),'1');
  store.sheet.getRange(journal.stateRow,7).setValue('PENDING');SpreadsheetApp.flush();
  store.sheet.getRange(journal.stateRow,2).setNumberFormat('@').setValue(newRoll);
  main.getRange(journal.accountRow,2).setNumberFormat('@').setValue(newRoll);SpreadsheetApp.flush();
  const expected=before.map(function(r){return r.slice();});expected[journal.accountRow-1][1]=newRoll;
  if(JSON.stringify(main.getRange(1,1,main.getLastRow(),5).getValues())!==JSON.stringify(expected))throw new Error('IDENTITY_ACCOUNT_VERIFY_FAILED');
  const saved=store.sheet.getRange(journal.stateRow,1,1,7).getValues()[0];
  if(saved[1]!==newRoll||saved.some(function(v,i){return i!==1&&i!==6&&JSON.stringify(v)!==JSON.stringify(journal.state[i]);}))throw new Error('IDENTITY_STATE_VERIFY_FAILED');
  store.sheet.getRange(journal.stateRow,7).setValue('READY');SpreadsheetApp.flush();
  const log=logSheet_(c),event='IDENTITY_'+digest_([batch,oldRoll,newRoll]);if(!findEvent_(log,event))log.appendRow([now,event,'IDENTITY',batch,newRoll,target.target,oldRoll,newRoll,'IDENTITY_RENAMED','N/A']);
  Object.keys(props_().getProperties()).filter(function(k){return k.startsWith('SESSION_');}).forEach(function(k){let session;try{session=JSON.parse(props_().getProperty(k));}catch(_){return;}if(session.identity&&[oldKey,newKey].indexOf(identityKey_(session.identity.batch,session.identity.roll))!==-1){props_().deleteProperty(k);props_().deleteProperty('CONFIRM_'+k.slice(8));}});
  journal.phase='READY';props_().setProperty(journalKey,JSON.stringify(journal));
  return {renamed:true,batch:batch,oldRoll:oldRoll,newRoll:newRoll,preference:journal.state[2],passwordAndColumnD:'UNCHANGED',mealValues:'UNCHANGED'};
}
function previewExampleRollRepair(){console.log(JSON.stringify(renameMember_(getConfig(),'BATCH 08','example-old','example-new',new Date(),false)));}
function applyExampleRollRepair(){
  const c=getConfig(),p=props_();if(c.enabled||p.getProperty('IDENTITY_TESTED')!==BOT_VERSION)throw new Error('IDENTITY_REPAIR_PREREQUISITES');
  locked_(function(){if(!p.getProperty('IDENTITY_REPAIR_BACKUP_USERS')){const copy=SpreadsheetApp.openById(c.usersId).copy('BECBH PRIVATE BACKUP USERS 2026-11-01 before roll correction');p.setProperty('IDENTITY_REPAIR_BACKUP_USERS',copy.getId());}console.log(JSON.stringify(renameMember_(c,'BATCH 08','example-old','example-new',new Date(),true)));console.log(JSON.stringify({identityBackup:p.getProperty('IDENTITY_REPAIR_BACKUP_USERS')}));});
}
function runPrivateIdentityTest(){
  const p=props_(),c={mealId:p.getProperty('TEST_MEAL'),usersId:p.getProperty('TEST_USERS'),enabled:false};assertPrivateTestConfig_(c);
  const book=SpreadsheetApp.openById(c.mealId),usersBook=SpreadsheetApp.openById(c.usersId);
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!usersBook.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  if(matchingMonths_(book,'11/2026').length)throw new Error('TEST_MONTH_ALREADY_EXISTS');
  const store=stateStore_(c),source=monthSheet_(book,'09/2026'),person=roster_(source).find(function(r){const s=store.members[identityKey_(r.batch,r.roll)];return s&&s.status==='READY';});
  if(!person)throw new Error('TEST_STATE_REQUIRED');const main=usersBook.getSheetByName('Main'),mainBefore=main.getRange(1,1,main.getLastRow(),5).getValues(),stateBefore=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues();
  const newRoll='fictional-rename-009',newId={batch:person.batch,roll:newRoll},known=knownMemberKey_(c,newId),knownBefore=p.getProperty(known),oldKnown=knownMemberKey_(c,person),oldKnownBefore=p.getProperty(oldKnown),journal='IDENTITY_REPAIR_'+c.usersId+'_'+encodeURIComponent(identityKey_(person.batch,person.roll));
  const accountRow=mainBefore.findIndex(function(r){return str_(r[1])===person.roll&&str_(r[4])===person.batch;})+1;
  if(accountRow<2)throw new Error('TEST_ACCOUNT_FOUND');const rollFormat=main.getRange(accountRow,2).getNumberFormat();let fixture;
  try{
    fixture=book.insertSheet('11/2026',{template:source});fixture.getRange(person.row,2).setNumberFormat('@').setValue(newRoll);
    const cells=JSON.stringify([fixture.getDataRange().getValues(),fixture.getDataRange().getFormulas()]);
    const now=new Date('2026-11-01T09:00:00Z'),result=renameMember_(c,person.batch,person.roll,newRoll,now,true);
    if(!result.renamed||memberState_(stateStore_(c),newId,'2026-11-02').state!==store.members[identityKey_(person.batch,person.roll)].state||!renameMember_(c,person.batch,person.roll,newRoll,now,true).alreadyComplete)throw new Error('TEST_IDENTITY_REPAIR');
    if(cells!==JSON.stringify([fixture.getDataRange().getValues(),fixture.getDataRange().getFormulas()]))throw new Error('TEST_IDENTITY_MEALS_CHANGED');
    const after=main.getRange(1,1,main.getLastRow(),5).getValues();mainBefore.forEach(function(r,i){[0,2,3,4].forEach(function(j){if(JSON.stringify(r[j])!==JSON.stringify(after[i][j]))throw new Error('TEST_IDENTITY_CREDENTIAL_CHANGED');});});
  }finally{
    if(fixture)book.deleteSheet(fixture);main.getRange(accountRow,2).setNumberFormat(rollFormat).setValue(mainBefore[accountRow-1][1]);store.sheet.getRange(1,1,stateBefore.length,7).setValues(stateBefore);p.deleteProperty(journal);if(knownBefore)p.setProperty(known,knownBefore);else p.deleteProperty(known);if(oldKnownBefore)p.setProperty(oldKnown,oldKnownBefore);else p.deleteProperty(oldKnown);
  }
  p.setProperty('IDENTITY_TESTED',BOT_VERSION);console.log('Private identity transfer PASSED: preference retained, password and column D unchanged, dated meals unchanged, repeated operation safe; copies restored.');
}
function backupCalendarRelease() {
  const c = getConfig();
  if (c.enabled) throw new Error('DISABLE_BEFORE_CALENDAR_RELEASE');
  locked_(function () {
    const stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd HHmm');
    [['MEAL', c.mealId], ['USERS', c.usersId]].forEach(function (item) {
      const key = 'CALENDAR_BACKUP_' + item[0];
      if (!props_().getProperty(key)) props_().setProperty(key, SpreadsheetApp.openById(item[1]).copy('BECBH PRIVATE BACKUP V3 ' + item[0] + ' ' + stamp).getId());
    });
    console.log(JSON.stringify({backupMeal: props_().getProperty('CALENDAR_BACKUP_MEAL'), backupUsers: props_().getProperty('CALENDAR_BACKUP_USERS')}));
  });
}
function verifyCalendarRelease() {
  // Read-only comparison with the private upgrade backups. No credentials enter the report.
  const c = getConfig(), date = calendar_(new Date());
  const backupMeal = props_().getProperty('CALENDAR_BACKUP_MEAL'), backupUsers = props_().getProperty('CALENDAR_BACKUP_USERS');
  if (!backupMeal || !backupUsers) throw new Error('CALENDAR_BACKUPS_REQUIRED');
  const live = monthSheet_(SpreadsheetApp.openById(c.mealId), date.month);
  const old = monthSheet_(SpreadsheetApp.openById(backupMeal), date.month);
  const entries = validateMonth_(live), state = stateStore_(c), byRow = {};
  entries.forEach(function (r) { byRow[r.row] = r; });
  const currentMain = SpreadsheetApp.openById(c.usersId).getSheetByName('Main');
  const oldMain = SpreadsheetApp.openById(backupUsers).getSheetByName('Main');
  const report = {enabled: c.enabled, target: date.target, structureUnchanged: structureSnapshot_(live) === structureSnapshot_(old), accountsUnchanged: JSON.stringify(formulaOrValue_(currentMain.getDataRange())) === JSON.stringify(formulaOrValue_(oldMain.getDataRange())), defaultChanges: [], unexpected: []};
  // Every included day is valid; no inactive day column is read even during acceptance.
  const n = Math.max(live.getLastRow(), old.getLastRow());
  const oldValues = old.getRange(1, 4, n, date.daysInMonth).getValues(), values = live.getRange(1, 4, n, date.daysInMonth).getValues();
  const oldFormulas = old.getRange(1, 4, n, date.daysInMonth).getFormulas(), formulas = live.getRange(1, 4, n, date.daysInMonth).getFormulas();
  values.forEach(function (row, i) { row.forEach(function (value, j) {
    if (formulas[i][j] === oldFormulas[i][j] && (formulas[i][j] || JSON.stringify(value) === JSON.stringify(oldValues[i][j]))) return;
    const address = columnLetter_(j + 4) + (i + 1), member = byRow[i + 1];
    if (j + 1 === date.day && oldValues[i][j] === '' && !formulas[i][j] && !oldFormulas[i][j] && member && live.getRange(i + 1, 38).getValue() === 'ON' && memberState_(state, member, date.target).state === value) report.defaultChanges.push({cell: address, before: '', after: value});
    else report.unexpected.push(address);
  }); });
  console.log(JSON.stringify(report));
  return report;
}
function recoverCalendarTestCopies() {
  const p = props_(), c = {mealId: p.getProperty('TEST_MEAL'), usersId: p.getProperty('TEST_USERS')};
  assertPrivateTestConfig_(c);
  const book = SpreadsheetApp.openById(c.mealId);
  if (!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')) throw new Error('TEST_COPY_NAMES_INVALID');
  const prefix = 'MONTH_BUILD_' + c.mealId + '_';
  let removed = 0;
  Object.keys(p.getProperties()).filter(function (key) { return key.startsWith(prefix); }).forEach(function (key) {
    const job = JSON.parse(p.getProperty(key));
    const source = book.getSheets().find(function (s) { return s.getSheetId() === job.sourceId; });
    // These are the runner's explicit disposable fixtures; never remove September or unknown tabs.
    if (!source || ['01/2027', '01/2028', '03/2027', '12/2026'].indexOf(source.getName()) === -1 || !/^_BECBH_BUILD_\d{6}_/.test(job.name)) throw new Error('TEST_RECOVERY_REVIEW_REQUIRED');
    const stage = book.getSheets().find(function (s) { return s.getSheetId() === job.sheetId; });
    if (stage) { book.deleteSheet(stage); removed++; }
    book.deleteSheet(source); removed++; p.deleteProperty(key);
  });
  console.log(JSON.stringify({privateTestRecovery: 'COMPLETE', removedOwnedTestTabs: removed}));
}
function calendarIntegrationTests_(config, caseIndex) {
  assertPrivateTestConfig_(config);
  const c = Object.assign({}, config), book = SpreadsheetApp.openById(c.mealId);
  const source = monthSheet_(book, '09/2026');
  const before = JSON.stringify([source.getDataRange().getValues(), source.getDataRange().getFormulas()]);
  const store = stateStore_(c), person = roster_(source).find(function (r) { return r.status === 'ON'; });
  const originalState=store.sheet.getRange(1,1,store.sheet.getLastRow(),7).getValues(),knownPrefix='KNOWN_'+encodeURIComponent(c.usersId)+'_',knownBefore={};
  Object.keys(props_().getProperties()).filter(function(k){return k.startsWith(knownPrefix);}).forEach(function(k){knownBefore[k]=props_().getProperty(k);});
  const oldState = store.members[identityKey_(person.batch, person.roll)];
  if (!oldState) throw new Error('TEST_STATE_REQUIRED');
  const owned = [], jobs = [];
  function check(value, name) { if (!value) throw new Error('TEST_FAILED_CALENDAR_' + name); }
  try {
    // Only these temporary, explicitly owned tabs in the guarded private copy may be removed.
    const cases = [
      ['01/2027', '2027-01-29T19:00:00Z', '02/2027', 28],
      ['01/2028', '2028-01-29T19:00:00Z', '02/2028', 29],
      ['03/2027', '2027-03-29T19:00:00Z', '04/2027', 30],
      ['12/2026', '2026-12-29T19:00:00Z', '01/2027', 31]
    ];
    cases.filter(function (_, i) { return caseIndex == null || i === caseIndex; }).forEach(function (item) {
      if (matchingMonths_(book, item[0]).length || matchingMonths_(book, item[2]).length) throw new Error('TEST_MONTH_ALREADY_EXISTS');
      const template = book.insertSheet(item[0], {template: source}); owned.push(template.getSheetId());
      // Deliberately protect a range and seed daily formulas/invalid-day values in the template.
      template.getRange(person.row, 4).setFormula('=1');
      template.getRange(person.row, 34).setValue(0.35);
      const protection = template.getRange(person.row, 35).protect().setDescription('FICTIONAL COPY TEST').setWarningOnly(true);
      const lastSource=monthDate_(item[0]).daysInMonth;
      roster_(template).forEach(function(r){template.getRange(r.row,lastSource+3).setValue(r.row===person.row?0:1);});
      const templateBefore = JSON.stringify([template.getDataRange().getValues(), template.getDataRange().getFormulas()]);
      c.testNow = item[1];
      const now = new Date(item[1]), date = monthPreparationCalendar_(now), job = monthBuildKey_(c, date); jobs.push(job);
      writeMemberState_(stateStore_(c), person, 0, '2026-09-27', now, 'TEST_CALENDAR', 'READY');
      // Guarded copies are isolated; do not hold the production lock during a long integration fixture.
      const result = ensureTomorrowMonth_(now, c);
      owned.push(result.sheet.getSheetId());
      check(result.created && result.month === item[2] && date.daysInMonth === item[3], 'CREATION');
      check(structureSnapshot_(template) === structureSnapshot_(result.sheet), 'STRUCTURE');
      check(JSON.stringify(protectionRules_(template)) === JSON.stringify(protectionRules_(result.sheet)), 'PROTECTIONS');
      const fresh = result.sheet.getRange(person.row, 4, 1, 31);
      check(fresh.getValues()[0].every(function (v) { return v === ''; }) && fresh.getFormulas()[0].every(function (v) { return !v; }), 'EMPTY_GRID');
      c.testNow = item[1].slice(0,10);
      const evening = new Date(now.getTime()+21.5*3600000); c.testNow=evening.toISOString();
      initializeTomorrow_(evening, c, false);
      c.testNow=item[1];
      check(result.sheet.getRange(person.row, 4).getValue() === 0, 'OFF_CONTINUES');
      const filled = JSON.stringify(result.sheet.getDataRange().getValues());
      check(!ensureTomorrowMonth_(now, c).created, 'REUSE');
      check(filled === JSON.stringify(result.sheet.getDataRange().getValues()), 'REUSE_PRESERVES');
      check(templateBefore === JSON.stringify([template.getDataRange().getValues(), template.getDataRange().getFormulas()]), 'SOURCE_UNCHANGED');
      for (let day = item[3] + 1; day <= 31; day++) check(result.sheet.getRange(person.row, day + 3).getValue() === '', 'INVALID_BLANK');
      // Clean only the two IDs just created, so the next synthetic case starts independently.
      const resultId = result.sheet.getSheetId(), templateId = template.getSheetId();
      book.deleteSheet(result.sheet); book.deleteSheet(template);
      owned.splice(owned.indexOf(resultId), 1); owned.splice(owned.indexOf(templateId), 1);
      props_().deleteProperty(job);
      console.log('Calendar private case passed: ' + item[2]);
    });
    check(before === JSON.stringify([source.getDataRange().getValues(), source.getDataRange().getFormulas()]), 'SEPTEMBER_UNCHANGED');
    [1900, 2100].forEach(function (year) { check(validDate_(year, 2, 28).daysInMonth === 28, 'CENTURY_COMMON'); });
    [2000, 2400].forEach(function (year) { check(validDate_(year, 2, 29).daysInMonth === 29, 'CENTURY_LEAP'); });
    console.log('Calendar private-copy tests passed: creation, blank grids, AL/formulas/protections, OFF continuation, retries, valid days, source preservation.');
  } finally {
    store.sheet.getRange(1,1,store.sheet.getLastRow(),7).clearContent();
    store.sheet.getRange(1,1,originalState.length,7).setValues(originalState);
    Object.keys(props_().getProperties()).filter(function(k){return k.startsWith(knownPrefix);}).forEach(function(k){if(!knownBefore[k])props_().deleteProperty(k);});props_().setProperties(knownBefore);
    // Recover known in-progress stage IDs too; never touch an unrecorded or existing monthly tab.
    jobs.forEach(function (key) {
      const raw = props_().getProperty(key), job = raw ? JSON.parse(raw) : null;
      if (job && job.sheetId && owned.indexOf(job.sheetId) === -1) owned.push(job.sheetId);
    });
    book.getSheets().filter(function (s) { return owned.indexOf(s.getSheetId()) !== -1; }).forEach(function (s) { book.deleteSheet(s); });
    jobs.forEach(function (key) { props_().deleteProperty(key); });
  }
}
function runPrivateCalendarCase_(caseIndex) {
  const p = props_(), c = {mealId: p.getProperty('TEST_MEAL'), usersId: p.getProperty('TEST_USERS'), timezone: 'Asia/Dhaka', enabled: true};
  assertPrivateTestConfig_(c);
  if (!SpreadsheetApp.openById(c.mealId).getName().startsWith('BECBH PRIVATE TEST MEAL ') || !SpreadsheetApp.openById(c.usersId).getName().startsWith('BECBH PRIVATE TEST USERS ')) throw new Error('TEST_COPY_NAMES_INVALID');
  calendarIntegrationTests_(c, caseIndex);
  props_().setProperty('SCHEDULE_CALENDAR_'+caseIndex,BOT_VERSION);
}
function runPrivateCalendar0() { runPrivateCalendarCase_(0); }
function runPrivateCalendar1() { runPrivateCalendarCase_(1); }
function runPrivateCalendar2() { runPrivateCalendarCase_(2); }
function runPrivateCalendar3() { runPrivateCalendarCase_(3); }
function recoverPrivateCalendarPreferences(){
  const p=props_(),c={mealId:p.getProperty('TEST_MEAL'),usersId:p.getProperty('TEST_USERS')};assertPrivateTestConfig_(c);
  if(!SpreadsheetApp.openById(c.usersId).getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  const s=stateStore_(c),values=s.sheet.getRange(1,1,s.sheet.getLastRow(),7).getValues(),rows=[];
  values.slice(1).forEach(function(r,i){if(r[5]==='NEW_MEMBER_DEFAULT'&&String(r[3])>'2026-12-31'){rows.push('A'+(i+2)+':G'+(i+2));p.deleteProperty(knownMemberKey_(c,{batch:r[0],roll:r[1]}));}});
  if(rows.length)s.sheet.getRangeList(rows).clearContent();console.log('Removed only synthetic future defaults from private calendar fixtures: '+rows.length);
}
function inspectPendingMonthDifferences() {
  const c = getConfig(), date = calendar_(new Date());
  const book = SpreadsheetApp.openById(c.mealId), raw = props_().getProperty(monthBuildKey_(c, date));
  if (!raw) throw new Error('MONTH_BUILD_MISSING');
  const job = JSON.parse(raw);
  const source = book.getSheets().find(function (s) { return s.getSheetId() === job.sourceId; });
  const stage = book.getSheets().find(function (s) { return s.getSheetId() === job.sheetId; });
  if (!source || !stage || stage.getName() !== job.name || !/^_BECBH_BUILD_\d{6}_/.test(job.name)) throw new Error('MONTH_BUILD_CONFLICT');
  const n = Math.max(source.getLastRow(), stage.getLastRow());
  const a = formulaOrValue_(source.getRange(1, 35, n, 6)), b = formulaOrValue_(stage.getRange(1, 35, n, 6));
  const differences = [];
  a.forEach(function (row, i) { row.forEach(function (value, j) { if (JSON.stringify(value) !== JSON.stringify(b[i][j])) differences.push({row:i+1, column:columnLetter_(j+35), sourceKind:value.formula?'formula':typeof value.value, stageKind:b[i][j].formula?'formula':typeof b[i][j].value}); }); });
  console.log(JSON.stringify({phase:job.phase, sourceRows:source.getLastRow(), stageRows:stage.getLastRow(), differences:differences}));
}
function retirePendingMonthForRepair() {
  const c = getConfig(), now = new Date(), date = calendar_(now);
  if (c.enabled) throw new Error('DISABLE_BEFORE_MONTH_REPAIR');
  locked_(function () {
    const book = SpreadsheetApp.openById(c.mealId), key = monthBuildKey_(c, date), raw = props_().getProperty(key);
    if (!raw || matchingMonths_(book, date.month).length) throw new Error('MONTH_BUILD_CONFLICT');
    const job = JSON.parse(raw), source = monthSheet_(book, previousMonth_(date).month), stage = book.getSheetByName(job.name);
    if (job.phase !== 'PREPARING' || job.sourceId !== source.getSheetId() || !stage || stage.getSheetId() !== job.sheetId || !/^_BECBH_BUILD_\d{6}_/.test(job.name)) throw new Error('MONTH_BUILD_CONFLICT');
    const archiveKey = 'MONTH_RETIRED_' + c.mealId + '_' + date.target.slice(0, 7) + '_' + job.sheetId;
    const saved = props_().getProperty(archiveKey);
    if (saved && saved !== raw) throw new Error('MONTH_BUILD_CONFLICT');
    props_().setProperty(archiveKey, raw);
    props_().deleteProperty(key);
    console.log('Unpublished staging copy and its record preserved; next maintenance may create a fresh copy.');
  });
}
function repairMissingMonthStructure() {
  // Explicit editor-only incident repair. Never called by maintenance or the webhook.
  const c = getConfig(), date = calendar_(new Date());
  if (c.enabled) throw new Error('DISABLE_BEFORE_MONTH_REPAIR');
  locked_(function () {
    const book = SpreadsheetApp.openById(c.mealId);
    if (matchingMonths_(book, date.month).length) throw new Error('MONTH_BUILD_CONFLICT');
    const key = monthBuildKey_(c, date);
    if (props_().getProperty(key)) throw new Error('MONTH_BUILD_CONFLICT');
    const source = monthSheet_(book, previousMonth_(date).month), entries = validateMonth_(source);
    const before = structureSnapshot_(source), protections = JSON.stringify(protectionRules_(source));
    const name = '_BECBH_BUILD_' + date.target.slice(0,7).replace('-', '') + '_' + Utilities.getUuid();
    const job = {sourceId:source.getSheetId(), name:name, phase:'NEW', repair:true};
    props_().setProperty(key, JSON.stringify(job));
    const stage = book.insertSheet(name, {template:source});
    job.sheetId=stage.getSheetId(); job.phase='PREPARING'; props_().setProperty(key,JSON.stringify(job)); stage.hideSheet();
    assertStructure_(before,stage);
    stage.getRangeList(entries.map(function(r){return 'D'+r.row+':AH'+r.row;})).clearContent();
    copyProtectionRules_(source,stage); SpreadsheetApp.flush(); validateMonth_(stage);
    const values=stage.getRange(1,4,stage.getLastRow(),31).getValues(), formulas=stage.getRange(1,4,stage.getLastRow(),31).getFormulas();
    if(entries.some(function(r){return values[r.row-1].some(function(v){return v!=='';})||formulas[r.row-1].some(Boolean);})) throw new Error('MONTH_GRID_NOT_EMPTY');
    assertStructure_(before,source); assertStructure_(before,stage);
    if(JSON.stringify(protectionRules_(stage))!==protections||matchingMonths_(book,date.month).length) throw new Error('MONTH_BUILD_CONFLICT');
    job.phase='READY'; props_().setProperty(key,JSON.stringify(job)); stage.setName(date.month); stage.showSheet();
    console.log(JSON.stringify({manualStructureRepair:'READY',month:date.month,roster:entries.length,mealGrid:'BLANK',defaultsWritten:0}));
  });
}
function inspectPreparation() {
  const p = props_();
  const result = {};
  ['BACKUP_MEAL', 'BACKUP_USERS', 'TEST_MEAL', 'TEST_USERS'].forEach(function (key) { result[key] = p.getProperty(key); });
  if (result.TEST_USERS) result.userHeaders = SpreadsheetApp.openById(result.TEST_USERS).getSheetByName('Main').getRange(1, 1, 1, 5).getDisplayValues()[0];
  console.log(JSON.stringify(result));
}
function clearStateAndLogForOctoberLaunch() {
  // Explicit user-requested reset, not routine maintenance or session cleanup.
  const c=getConfig(),p=props_(),now=new Date();
  if(calendar_(now).today!=='2026-10-31'||c.enabled||p.getProperty('STATE_LOG_RESET_20261031'))throw new Error('RESET_NOT_ALLOWED');
  locked_(function(){
    const book=SpreadsheetApp.openById(c.usersId),state=book.getSheetByName('BOT_STATE'),log=book.getSheetByName('BOT_LOG');
    if(!state||!log||JSON.stringify(state.getRange(1,1,1,7).getValues()[0])!==JSON.stringify(STATE_HEADERS)||JSON.stringify(log.getRange(1,1,1,10).getValues()[0])!==JSON.stringify(LOG_HEADERS))throw new Error('RESET_HEADERS_INVALID');
    const sheets=[state,log],snapshots=sheets.map(function(s){return s.getRange(1,1,s.getLastRow(),s.getName()==='BOT_STATE'?7:10).getValues();});
    const backup=SpreadsheetApp.create('BECBH PRIVATE STATE AND LOG before requested reset 2026-10-31');
    const copies=sheets.map(function(s){return s.copyTo(backup).setName(s.getName());});
    copies.forEach(function(s,i){if(JSON.stringify(s.getRange(1,1,snapshots[i].length,snapshots[i][0].length).getValues())!==JSON.stringify(snapshots[i]))throw new Error('RESET_BACKUP_MISMATCH');});
    sheets.forEach(function(s,i){if(JSON.stringify(s.getRange(1,1,snapshots[i].length,snapshots[i][0].length).getValues())!==JSON.stringify(snapshots[i]))throw new Error('RESET_SOURCE_CHANGED');});
    p.setProperty('STATE_LOG_RESET_BACKUP_20261031',backup.getId());
    sheets.forEach(function(s,i){if(snapshots[i].length>1)s.getRange(2,1,snapshots[i].length-1,snapshots[i][0].length).clearContent();});
    SpreadsheetApp.flush();
    if(state.getLastRow()!==1||log.getLastRow()!==1)throw new Error('RESET_VERIFY_FAILED');
    Object.keys(p.getProperties()).filter(function(k){return /^(SESSION_|CONFIRM_|REPLY_|UI_)/.test(k);}).forEach(function(k){p.deleteProperty(k);});
    // Old queued messages must expire even after their original deduplication rows are cleared.
    p.setProperties({LIVE_SINCE:String(Date.now()),BOT_ENABLED:'true',STATE_LOG_RESET_20261031:new Date().toISOString()});
    console.log(JSON.stringify({reset:'COMPLETE',stateRowsCleared:snapshots[0].length-1,logRowsCleared:snapshots[1].length-1,headersPreserved:true,backupId:backup.getId(),botEnabled:true}));
  });
}
function novemberCatchup_(c, now, apply) {
  // Explicitly requested one-time repair, not an automatic-fill time exception.
  const date = calendar_(now);
  if (date.today !== '2026-10-31' || date.target !== '2026-11-01') throw new Error('CATCHUP_DATE_INVALID');
  const sheet = monthSheet_(SpreadsheetApp.openById(c.mealId), date.month), col = dayColumn_(sheet,date);
  function candidates() {
    const entries=roster_(sheet), n=sheet.getLastRow(), values=sheet.getRange(1,col,n,1).getValues(), formulas=sheet.getRange(1,col,n,1).getFormulas(), status=sheet.getRange(1,38,n,1).getValues(), state=stateStore_(c);
    return entries.filter(function(r){return status[r.row-1][0]==='ON'&&values[r.row-1][0]===''&&!formulas[r.row-1][0];}).map(function(r){
      const saved=memberState_(state,r,date.target); if(saved.status!=='READY') throw new Error('STATE_NEEDS_REVIEW');
      return {row:r.row,batch:r.batch,roll:r.roll,desired:saved.state,address:columnLetter_(col)+r.row};
    });
  }
  const selected=candidates().sort(function(a,b){return a.desired-b.desired||a.row-b.row;});
  const result={target:date.target,apply:apply,count:selected.length,off:selected.filter(function(r){return r.desired===0;}).length,cells:selected.map(function(r){return r.address;})};
  if(!apply||!selected.length) return result;
  const log=logSheet_(c), start=log.getLastRow()+1;
  log.getRange(start,1,selected.length,10).setValues(selected.map(function(r,i){return [now,'CATCHUP_'+now.getTime()+'_'+i,'MANUAL_DEFAULTS',r.batch,r.roll,date.target,'',r.desired,'PREPARED','N/A'];}));
  [0,1].forEach(function(value){
    const group=selected.filter(function(r){return r.desired===value;}); if(!group.length)return;
    if(calendar_(new Date()).today!==date.today)throw new Error('CATCHUP_DATE_INVALID');
    const fresh=candidates();
    if(group.some(function(r){return !fresh.some(function(s){return s.row===r.row&&identityKey_(s.batch,s.roll)===identityKey_(r.batch,r.roll)&&s.desired===r.desired;});}))throw new Error('DEFAULT_CANDIDATE_CHANGED');
    sheet.getRangeList(group.map(function(r){return r.address;})).setValue(value); SpreadsheetApp.flush();
    const actual=sheet.getRange(1,col,sheet.getLastRow(),1).getValues();
    if(group.some(function(r){return actual[r.row-1][0]!==value;}))throw new Error('CATCHUP_VERIFY_FAILED');
    log.getRange(start+selected.indexOf(group[0]),9,group.length,1).setValues(group.map(function(){return ['FILLED'];}));
  });
  return result;
}
function previewNovemberCatchup() { console.log(JSON.stringify(novemberCatchup_(getConfig(),new Date(),false))); }
function applyNovemberCatchup() { locked_(function(){console.log(JSON.stringify(novemberCatchup_(getConfig(),new Date(),true)));}); }
function runPrivateNovemberCatchupTest() {
  const p=props_(), c={mealId:p.getProperty('TEST_MEAL'),usersId:p.getProperty('TEST_USERS'),enabled:true};
  assertPrivateTestConfig_(c);
  const book=SpreadsheetApp.openById(c.mealId);
  if(!book.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!SpreadsheetApp.openById(c.usersId).getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  if(matchingMonths_(book,'11/2026').length)throw new Error('TEST_MONTH_ALREADY_EXISTS');
  const stage=book.insertSheet('11/2026',{template:monthSheet_(book,'09/2026')});
  try {
    const people=roster_(stage), active=people.filter(function(r){return r.status==='ON';});
    if(active.length<4)throw new Error('TEST_RECORDS_REQUIRED');
    stage.getRangeList(people.map(function(r){return 'D'+r.row;})).setValue(1);
    stage.getRange(active[0].row,4).clearContent();stage.getRange(active[1].row,4).setValue(0);
    stage.getRange(active[2].row,4).setFormula('=1');stage.getRange(active[3].row,4).clearContent();stage.getRange(active[3].row,38).setValue('Full OFF');
    const expected=memberState_(stateStore_(c),active[0],'2026-11-01').state;
    const now=new Date('2026-10-31T02:00:00Z'), preview=novemberCatchup_(c,now,false);
    if(preview.count!==1)throw new Error('TEST_CATCHUP_PREVIEW');
    const applied=locked_(function(){return novemberCatchup_(c,now,true);});
    if(applied.count!==1||stage.getRange(active[0].row,4).getValue()!==expected||stage.getRange(active[1].row,4).getValue()!==0||stage.getRange(active[2].row,4).getFormula()!=='=1'||stage.getRange(active[3].row,4).getValue()!=='')throw new Error('TEST_CATCHUP_PRESERVATION');
    if(novemberCatchup_(c,now,false).count!==0)throw new Error('TEST_CATCHUP_REPEAT');
    console.log('Private November catchup PASSED: saved preference, blank-only, existing zero, formula, AL, repeat.');
  } finally {book.deleteSheet(stage);}
}
function runPrivateFoodWelcomeTest() {
  const p=props_(),c={mealId:p.getProperty('TEST_MEAL'),usersId:p.getProperty('TEST_USERS'),enabled:true};
  assertPrivateTestConfig_(c);
  const meal=SpreadsheetApp.openById(c.mealId),users=SpreadsheetApp.openById(c.usersId);
  if(!meal.getName().startsWith('BECBH PRIVATE TEST MEAL ')||!users.getName().startsWith('BECBH PRIVATE TEST USERS '))throw new Error('TEST_COPY_NAMES_INVALID');
  const account=users_(c)[0],identity={batch:account.batch,roll:account.roll},sheet=monthSheet_(meal,'09/2026');
  const person=roster_(sheet).find(function(r){return identityKey_(r.batch,r.roll)===identityKey_(identity.batch,identity.roll);});
  if(!person)throw new Error('TEST_RECORDS_REQUIRED');
  const range=sheet.getRange(person.row,39,1,2),values=range.getValues(),formulas=range.getFormulas();
  try {
    [[0,0,'Fish (0), Beef (0)'],[0,1,'Fish (0), Mutton (1)'],[1,0,'Egg (1), Beef (0)'],[1,1,'Egg (1), Mutton (1)']].forEach(function(item){
      range.setValues([[item[0],item[1]]]);
      const reply=authenticate_('TEST_FOOD',account.password,new Date('2026-09-26T02:00:00Z'),c);
      if(reply.result!=='LOGIN_SUCCESS'||reply.text.indexOf('\n'+item[2]+'\n\n')===-1)throw new Error('TEST_FOOD_WELCOME_FAILED');
    });
    console.log('Private food welcome PASSED: all four food combinations and matched account.');
  } finally {
    range.setValues(values.map(function(row,i){return row.map(function(v,j){return formulas[i][j]||v;});}));
    ['SESSION_TEST_FOOD','AUTH_TEST_FOOD','CONFIRM_TEST_FOOD'].forEach(function(k){p.deleteProperty(k);});
  }
}
function continuationMigration_(c, now, apply) {
  const meal = SpreadsheetApp.openById(c.mealId), cal = calendar_(now);
  const tomorrow = monthSheet_(meal, cal.month), entries = roster_(tomorrow);
  const tomorrowCol = dayColumn_(tomorrow, cal);
  const todayCal = calendar_(new Date(now.getTime() - 86400000));
  const today = monthSheet_(meal, todayCal.month), todayEntries = roster_(today);
  const todayCol = dayColumn_(today, todayCal);
  const accounts = users_(c), passwords = {}, identities = {};
  accounts.forEach(function (u) {
    const key = identityKey_(u.batch, u.roll);
    if (passwords[u.password] || identities[key]) throw new Error('DUPLICATE_ACCOUNT');
    passwords[u.password] = true; identities[key] = true;
    if (entries.filter(function (r) { return identityKey_(r.batch, r.roll) === key; }).length !== 1) throw new Error('UNMAPPED_USER');
  });
  const existing = SpreadsheetApp.openById(c.usersId).getSheetByName('BOT_STATE') ? stateStore_(c) : null;
  const sources = {tomorrow: 0, today: 0, defaultOn: 0, existing: 0};
  const rows = [];
  entries.forEach(function (r) {
    const key = identityKey_(r.batch, r.roll);
    if (existing && existing.members[key]) { sources.existing++; return; }
    let value = 1, source = 'defaultOn';
    const cell = tomorrow.getRange(r.row, tomorrowCol);
    if (!cell.getFormula() && (cell.getValue() === 0 || cell.getValue() === 1)) { value = cell.getValue(); source = 'tomorrow'; }
    else {
      const match = todayEntries.find(function (p) { return identityKey_(p.batch, p.roll) === key; });
      if (match) {
        const previous = today.getRange(match.row, todayCol);
        if (!previous.getFormula() && (previous.getValue() === 0 || previous.getValue() === 1)) { value = previous.getValue(); source = 'today'; }
      }
    }
    sources[source]++;
    rows.push([r.batch, r.roll, value, cal.target, now.toISOString(), 'MIGRATION_V2', 'READY']);
  });
  if (apply && rows.length) {
    const store = stateStore_(c, true), start = store.sheet.getLastRow() + 1;
    store.sheet.getRange(start, 1, rows.length, 2).setNumberFormat('@');
    store.sheet.getRange(start, 4, rows.length, 1).setNumberFormat('@');
    store.sheet.getRange(start, 1, rows.length, 7).setValues(rows);
    SpreadsheetApp.flush();
    stateStore_(c);
  }
  return {target: cal.target, accounts: accounts.length, roster: entries.length, added: rows.length, off: rows.filter(function (r) { return r[2] === 0; }).length, sources: sources};
}
function previewContinuationMigration() {
  console.log(JSON.stringify(continuationMigration_(getConfig(), new Date(), false)));
}
function migrateContinuationState() {
  const c = getConfig();
  if (c.enabled) throw new Error('DISABLE_BEFORE_STATE_MIGRATION');
  if (props_().getProperty('CONTINUATION_TESTED') !== BOT_VERSION) throw new Error('PRIVATE_TESTS_REQUIRED');
  locked_(function () {
    // Fresh private workbook copies precede this one-time state migration; meal cells are never changed.
    [['MEAL', c.mealId], ['USERS', c.usersId]].forEach(function (item) {
      const key = 'CONTINUATION_BACKUP_' + item[0];
      if (!props_().getProperty(key)) {
        const copy = SpreadsheetApp.openById(item[1]).copy('BECBH PRIVATE BACKUP V2 ' + item[0] + ' ' + Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd HHmm'));
        props_().setProperty(key, copy.getId());
      }
    });
    const meal = SpreadsheetApp.openById(c.mealId), main = SpreadsheetApp.openById(c.usersId).getSheetByName('Main');
    function snapshot_() { return JSON.stringify([meal.getSheets().map(function (sheet) { return [sheet.getName(), sheet.getDataRange().getValues(), sheet.getDataRange().getFormulas()]; }), main.getDataRange().getValues(), main.getDataRange().getFormulas()]); }
    const before = snapshot_();
    const report = continuationMigration_(c, new Date(), true);
    report.mealsAndAccountsUnchanged = before === snapshot_();
    if (!report.mealsAndAccountsUnchanged) throw new Error('MIGRATION_SOURCE_CHANGED');
    console.log(JSON.stringify(report));
  });
}
function backupAndTest() {
  const c = getConfig();
  if (c.enabled) throw new Error('Disable production before setup');
  const p = props_();
  const stamp = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd HHmm');
  [['MEAL', c.mealId], ['USERS', c.usersId]].forEach(function (pair) {
    if (!p.getProperty('BACKUP_' + pair[0])) {
      const copy = SpreadsheetApp.openById(pair[1]).copy('BECBH PRIVATE BACKUP ' + pair[0] + ' ' + stamp);
      p.setProperty('BACKUP_' + pair[0], copy.getId());
    }
    if (!p.getProperty('TEST_' + pair[0])) {
      const copy = SpreadsheetApp.openById(pair[1]).copy('BECBH PRIVATE TEST ' + pair[0] + ' ' + stamp);
      p.setProperty('TEST_' + pair[0], copy.getId());
    }
  });
  const testConfig = Object.assign({}, c, {mealId: p.getProperty('TEST_MEAL'), usersId: p.getProperty('TEST_USERS')});
  const report = migrateSheets_(testConfig);
  spreadsheetIntegrationTests_(testConfig);
  p.setProperty('INTEGRATION_TESTS_PASSED', BOT_VERSION);
  console.log(JSON.stringify({integration: 'PASSED', accounts: report.accounts, backupMeal: p.getProperty('BACKUP_MEAL'), backupUsers: p.getProperty('BACKUP_USERS'), testMeal: testConfig.mealId, testUsers: testConfig.usersId}));
}
function migrateSheets_(c) {
  const meal = SpreadsheetApp.openById(c.mealId);
  meal.setSpreadsheetTimeZone('Asia/Dhaka');
  const initial = meal.getSheetByName('Main');
  if (initial) {
    if (meal.getSheetByName('09/2026')) throw new Error('SEPTEMBER_ALREADY_EXISTS');
    initial.setName('09/2026');
  }
  const sheet = monthSheet_(meal, '09/2026');
  const roster = roster_(sheet);
  const book = SpreadsheetApp.openById(c.usersId);
  book.setSpreadsheetTimeZone('Asia/Dhaka');
  const main = book.getSheetByName('Main');
  if (!main) throw new Error('USERS_MAIN_MISSING');
  if (main.getMaxColumns() < 5) main.insertColumnsAfter(main.getMaxColumns(), 5 - main.getMaxColumns());
  const rows = main.getRange(1, 1, main.getLastRow(), 5).getDisplayValues();
  const batches = [['BATCH']];
  let accounts = 0;
  rows.slice(1).forEach(function (r) {
    if (!str_(r[0]) && !str_(r[1])) { batches.push(['']); return; }
    const matches = roster.filter(function (m) { return m.serial === str_(r[0]) && m.roll === str_(r[1]); });
    if (matches.length !== 1 || !str_(r[2])) throw new Error('ACCOUNT_MAPPING_FAILED');
    if (r[4] && r[4] !== matches[0].batch) throw new Error('EXISTING_BATCH_CONFLICT');
    batches.push([matches[0].batch]);
    accounts++;
  });
  if (accounts !== roster.length) throw new Error('ACCOUNT_COUNT_MISMATCH');
  main.getRange(1, 5, batches.length, 1).setValues(batches);
  main.getRange(1, 5).setFontWeight('bold');
  main.autoResizeColumn(5);
  logSheet_(c);
  SpreadsheetApp.flush();
  return {accounts: accounts};
}
function prepareProductionSheets() {
  const c = getConfig();
  if (c.enabled || props_().getProperty('INTEGRATION_TESTS_PASSED') !== BOT_VERSION) throw new Error('RUN_BACKUP_AND_TEST_FIRST');
  if (!props_().getProperty('BACKUP_MEAL') || !props_().getProperty('BACKUP_USERS')) throw new Error('BACKUPS_MISSING');
  const report = locked_(function () { return migrateSheets_(c); });
  console.log(JSON.stringify({migration: 'COMPLETE', accounts: report.accounts}));
  verifySetup();
}
function spreadsheetIntegrationTests_(c) {
  assertPrivateTestConfig_(c);
  function assert_(value, name) { if (!value) throw new Error('TEST_FAILED_' + name); }
  const now = new Date('2026-09-26T04:00:00Z');
  const night = new Date('2026-09-25T16:30:00Z');
  c.testNow = night.toISOString();
  stateStore_(c, true);
  const sheet = monthSheet_(SpreadsheetApp.openById(c.mealId), '09/2026');
  const entries = roster_(sheet);
  const person = entries.find(function (r) { return r.status === 'ON'; });
  const identity = {batch: person.batch, roll: person.roll};
  const col = dayColumn_(sheet, calendar_(now));
  const cell = sheet.getRange(person.row, col);
  sheet.getRange(person.row,26+3).setValue(1);
  const before = sheet.getDataRange().getValues();
  const formulas = sheet.getDataRange().getFormulas();
  writeMemberState_(stateStore_(c), identity, 1, '2026-09-27', now, 'TEST_SEED', 'READY');
  cell.clearContent();
  const dry = initializeMealDefaults_(night, c, true, fillCalendar_(night));
  const fill = initializeTomorrow_(night, c, false);
  assert_(dry.count === fill.count && cell.getValue() === 1, 'DEFAULTS');
  const changes = new Set(fill.cells);
  const after = sheet.getDataRange().getValues();
  assert_(JSON.stringify(formulas) === JSON.stringify(sheet.getDataRange().getFormulas()), 'ALL_FORMULAS_UNCHANGED');
  before.forEach(function (row, r) { row.forEach(function (v, j) {
    const addr = columnLetter_(j + 1) + (r + 1);
    if (!changes.has(addr) && !formulas[r][j]) assert_(JSON.stringify(v) === JSON.stringify(after[r][j]), 'UNRELATED_CELL_' + addr);
  }); });
  assert_(commitMealChange_(prepareMealOff_(identity, now, c), now, 'TEST_OFF').result === 'MEAL_OFF_SUCCESS', 'CANCEL');
  assert_(prepareMealOff_(identity, now, c).reply.result === 'ALREADY_OFF', 'IDEMPOTENT');
  initializeTomorrow_(night, c, false);
  assert_(cell.getValue() === 0, 'DEFAULTS_PRESERVE_ZERO');
  assert_(memberState_(stateStore_(c), identity, '2026-09-28').state === 0, 'OFF_CONTINUES');
  assert_(commitMealChange_(prepareMealChange_(identity, 1, now, c), now, 'TEST_ON').result === 'MEAL_ON_SUCCESS', 'RESTART');
  assert_(cell.getValue() === 1 && memberState_(stateStore_(c), identity, '2026-09-28').state === 1, 'ON_CONTINUES');
  cell.setValue(0.35);
  assert_(prepareMealOff_(identity, now, c).reply.result === 'MANUAL_VALUE_PROTECTED', 'FRACTION');
  cell.setFormula('=1');
  assert_(prepareMealOff_(identity, now, c).reply.result === 'FORMULA_PROTECTED', 'FORMULA');
  cell.setValue(1);
  ['Full OFF', 'OFF [Fine]', ''].forEach(function (status) {
    sheet.getRange(person.row, 38).setValue(status);
    assert_(prepareMealOff_(identity, now, c).reply.result === 'NOT_ON', 'AL_DENIED');
  });
  sheet.getRange(person.row, 38).setValue('ON');
  const telegramBefore = SpreadsheetApp.openById(c.usersId).getSheetByName('Main').getRange('D:D').getValues();
  const userMain = SpreadsheetApp.openById(c.usersId).getSheetByName('Main');
  const accountRows = userMain.getRange(1, 1, userMain.getLastRow(), 5).getDisplayValues();
  const accountIndex = accountRows.findIndex(function (r) { return str_(r[1]) === identity.roll && str_(r[4]) === identity.batch; });
  assert_(accountIndex > 0, 'TEST_ACCOUNT_FOUND');
  const passwordCell = userMain.getRange(accountIndex + 1, 3);
  const savedPassword = passwordCell.getValue(), savedFormula = passwordCell.getFormula();
  const fictionalPassword = 'FICTIONAL-PRIVATE-COPY-ONLY-' + Utilities.getUuid();
  try {
    // Exercise login with a fictional credential in the guarded private copy only.
    passwordCell.setValue(fictionalPassword);
    ['TEST_A', 'TEST_B'].forEach(function (chat) {
      const login = authenticate_(chat, fictionalPassword, now, c);
      assert_(login.result === 'LOGIN_SUCCESS', 'PASSWORD_ANY_CHAT');
      const expectedName = str_(sheet.getRange(person.row, 3).getDisplayValue());
      assert_(expectedName && login.text.indexOf('Welcome ' + expectedName + ' (' + identity.roll + ').') === 0, 'PERSONAL_WELCOME');
      assert_(readTemporary_('SESSION_' + chat, new Date(now.getTime() + SESSION_MS - 1)), 'SESSION_ACTIVE');
      assert_(!readTemporary_('SESSION_' + chat, new Date(now.getTime() + SESSION_MS)), 'SESSION_EXPIRES');
      props_().deleteProperty('SESSION_' + chat);
      props_().deleteProperty('AUTH_' + chat);
    });
  } finally {
    if (savedFormula) passwordCell.setFormula(savedFormula); else passwordCell.setValue(savedPassword);
  }
  assert_(JSON.stringify(accountRows) === JSON.stringify(userMain.getRange(1, 1, userMain.getLastRow(), 5).getDisplayValues()), 'PRIVATE_CREDENTIALS_RESTORED');
  assert_(JSON.stringify(telegramBefore) === JSON.stringify(SpreadsheetApp.openById(c.usersId).getSheetByName('Main').getRange('D:D').getValues()), 'TELEGRAM_COLUMN_UNTOUCHED');
  assert_(!calendar_(new Date('2026-09-26T16:00:01Z')).allowed, 'CUTOFF');
  assert_(calendar_(new Date('2026-09-26T16:00:00Z')).allowed, 'CUTOFF_INCLUSIVE');
  assert_(calendar_(new Date('2028-02-28T02:00:00Z')).target === '2028-02-29', 'LEAP_DAY');
  assert_(calendar_(new Date('2026-12-31T02:00:00Z')).target === '2027-01-01', 'YEAR');
  console.log('Private spreadsheet integration tests passed.');
}

