const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const source = ['Config.gs', 'Code.gs', 'Setup.gs'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n');
test('dated staff repair refuses enabled writes, wrong date and a confirmed target baseline',()=>{
  const f=fixture();f.setTime('2026-11-22T01:00:00+06:00');assert.throws(()=>f.context.applyStaffRepairNovember22(),/PREREQUISITES/);
  f.data.BOT_ENABLED='false';f.data.IDENTITY_TESTED='BECBH-2026-11-column-copy-v1';
  let store=f.context.stateStore_(f.config);f.context.writeMemberState_(store,{batch:'Sir & Staff',roll:'Sir'},1,'2026-11-22',f.now,'OLD','READY');
  f.context.writeMemberState_(f.context.stateStore_(f.config),{batch:'Sir & Staff',roll:'Sir1'},1,'2026-11-22',f.now,'CONFIRMED','READY');
  assert.throws(()=>f.context.previewStaffRepairNovember22(),/STATE_REVIEW/);assert.equal(f.meal.writes.length,0);
  f.setTime('2026-11-23T01:00:00+06:00');assert.throws(()=>f.context.previewStaffRepairNovember22(),/DATE_INVALID/);
});
test('4 November copies the numeric 3 November column instead of stale saved preferences',()=>{
  const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-02T22:30:00+06:00');
  [0,1,2,0.5].forEach((v,i)=>f.meal.data[[2,4,5,7][i]][5]=v);
  f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,1,'2026-11-03',f.now,'STALE','READY');
  const before=structuredClone(f.meal.data);const result=f.context.initializeTomorrow_(f.now,f.config,false);
  assert.equal(result.source,'2026-11-03');assert.equal(result.target,'2026-11-04');assert.equal(result.count,4);assert.equal(result.review.length,0);
  [0,1,2,0.5].forEach((v,i)=>assert.equal(f.meal.data[[2,4,5,7][i]][6],v));
  f.meal.writes.forEach(w=>{assert.equal(w.c,7);assert.deepEqual(f.meal.styles[`${w.r},7`],{size:10,weight:'normal',color:'#000000'});});
  before.forEach((row,r)=>row.forEach((v,c)=>{if(c!==6)assert.equal(f.meal.data[r][c],v);}));
  assert.equal(f.context.initializeTomorrow_(f.now,f.config,false).count,0);
});
test('confirmed and manual changes in the latest day propagate to the next night only',()=>{
  const f=fixture();f.meal.name='11/2026';[2,4,5,7].forEach(r=>f.meal.data[r][5]=1);
  f.setTime('2026-11-02T10:00:00+06:00');f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.data[2][5],0);
  f.setTime('2026-11-02T22:30:00+06:00');f.context.maintenance();assert.equal(f.meal.data[2][6],0);
  f.meal.data[2][6]=1; // Meal checker correction overrides the old OFF cache for dated copying.
  f.setTime('2026-11-03T10:00:00+06:00');f.request('test-pass-a');assert.match(f.sent.filter(r=>r.text).at(-1).reply_markup.keyboard[0][0],/Meal Off/);
  f.setTime('2026-11-03T22:30:00+06:00');f.context.maintenance();assert.equal(f.meal.data[2][7],1);assert.equal(f.meal.data[2][5],0);
});
test('source blanks, text, formulas and merged cells remain unfilled and report review',()=>{
  const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-02T22:30:00+06:00');
  f.meal.data[4][5]='1';f.meal.data[5][5]=1;f.meal.formulas['6,6']='=1';f.meal.data[7][5]=1;f.meal.merges=[new Range(f.meal,8,6,1,1)];
  f.context.maintenance();assert.equal(f.meal.writes.length,0);const result=f.context.previewAutomaticFill();
  assert.deepEqual(Array.from(result.review,r=>r.reason),['SOURCE_BLANK','SOURCE_NOT_NUMERIC','SOURCE_FORMULA','SOURCE_MERGED']);
  assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).status,'NEEDS_REVIEW');
});
test('previous-column copying preserves filled targets and exact AL permission',()=>{
  for(const value of [0,1,2,0.5,'manual']){const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-02T22:30:00+06:00');f.meal.data[2][5]=1;f.meal.data[2][6]=value;f.context.maintenance();assert.equal(f.meal.data[2][6],value);}
  for(const status of ['Full OFF','','on',' ON ']){const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-02T22:30:00+06:00');f.meal.data[2][5]=1;f.meal.data[2][37]=status;f.context.maintenance();assert.equal(f.meal.data[2][6],'');}
});
test('source values and row identities are rechecked before copying',()=>{
  for(const change of ['value','formula','identity']){
    const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-02T22:30:00+06:00');f.meal.data[2][5]=0;
    const original=f.context.previousMealColumn_;let calls=0;f.context.previousMealColumn_=(...args)=>{if(++calls===2){if(change==='value')f.meal.data[2][5]=1;if(change==='formula')f.meal.formulas['3,6']='=0';if(change==='identity')f.meal.data[2][1]='changed';}return original(...args);};
    assert.throws(()=>f.context.initializeTomorrow_(f.now,f.config,false),/DEFAULT_SOURCE_CHANGED/);assert.equal(f.meal.writes.length,0);
  }
});
test('cross-month copying matches batch plus text roll after rows move and ignores invalid day 31',()=>{
  for(const [sourceMonth,targetMonth,time,last] of [['10/2026','11/2026','2026-10-30T22:30:00+06:00',31],['02/2027','03/2027','2027-02-27T22:30:00+06:00',28],['02/2028','03/2028','2028-02-28T22:30:00+06:00',29],['12/2026','01/2027','2026-12-30T22:30:00+06:00',31]]){
    const f=fixture();f.meal.name=sourceMonth;[2,4,5,7].forEach((r,i)=>f.meal.data[r][last+2]=[0,1,2,0.5][i]);
    const next=new Sheet(targetMonth,structuredClone(f.meal.data));next.data.forEach((row,i)=>{if([2,4,5,7].includes(i))for(let c=3;c<34;c++)row[c]='';});[next.data[4],next.data[5]]=[next.data[5],next.data[4]];
    f.books.meal.sheets.push(next);f.setTime(time);f.context.maintenance();assert.equal(next.data[2][3],0);assert.equal(next.data[4][3],2);assert.equal(next.data[5][3],1);assert.equal(next.data[7][3],0.5);
    f.meal.reads.filter(r=>r.c>=4&&r.c<=34&&r.r>2).forEach(r=>assert.ok(r.c<=last+3));
  }
});
test('blank-target menu uses prior dated 0/1, and a stale confirmation cannot follow a changed source',()=>{
  const f=fixture();f.meal.data[2][28]=0;f.request('test-pass-a');assert.match(f.sent.at(-1).reply_markup.keyboard[0][0],/Meal On/);
  f.request('Meal On');assert.ok(f.data.CONFIRM_123);f.meal.data[2][28]=1;f.confirm();assert.equal(f.meal.data[2][29],'');
  const g=fixture();g.meal.data[2][28]='';g.request('test-pass-a');assert.equal(g.sent.at(-1).reply_markup.remove_keyboard,true);g.request('Meal Off');assert.match(g.sent.at(-1).text,/previous day's meal needs review/);
});
function recoveryFixture(){const f=fixture();f.meal.name='11/2026';[2,4,5,7].forEach(r=>f.meal.data[r][4]=r===2?0:1);f.setTime('2026-11-02T08:00:00+06:00');f.data[f.context.catchupKey_(f.config)]=JSON.stringify({release:'BECBH-2026-11-column-copy-v1',usersId:'users',target:'2026-11-03',status:'PENDING'});return f;}
test('authorized automatic morning recovery fills 3 November once and preserves the regular next-night target',()=>{
  const f=recoveryFixture();f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-11-03',f.now,'TEST','READY');
  f.context.maintenance();assert.equal(f.meal.data[2][5],0);assert.equal(f.meal.data[4][5],1);assert.equal(f.meal.data[2][4],0);assert.equal(f.meal.data[2][6],'');
  assert.equal(JSON.parse(f.data[f.context.catchupKey_(f.config)]).status,'COMPLETE');assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).phase,'CATCHUP');
  const count=f.meal.writes.length;f.context.maintenance();assert.equal(f.meal.writes.length,count);
  f.setTime('2026-11-02T22:30:00+06:00');f.context.maintenance();assert.equal(f.meal.data[2][6],0);assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).target,'2026-11-04');
});
test('morning recovery refuses wrong dates, identities, versions, status and disabled production',()=>{
  for(const patch of [{release:'old'},{usersId:'other'},{target:'2026-11-04'},{status:'COMPLETE'}]){
    const f=recoveryFixture(),key=f.context.catchupKey_(f.config);f.data[key]=JSON.stringify({...JSON.parse(f.data[key]),...patch});f.context.maintenance();assert.equal(f.meal.writes.length,0);
  }
  for(const time of ['2026-11-02T09:30:00+06:00','2026-11-03T08:00:00+06:00']){const f=recoveryFixture();f.setTime(time);f.context.maintenance();assert.equal(f.meal.writes.length,0);}
  const f=recoveryFixture();f.data.BOT_ENABLED='false';f.context.maintenance();assert.equal(f.meal.writes.length,0);
});
test('morning recovery rechecks the 09:30 deadline immediately before writes',()=>{
  const f=recoveryFixture();f.setTime('2026-11-02T09:29:59+06:00');const original=f.meal.getRange.bind(f.meal);let calls=0;
  f.meal.getRange=(...args)=>{const r=original(...args);if(args[1]===6){const read=r.getValues.bind(r);r.getValues=()=>{if(++calls===2)f.advance(2000);return read();};}return r;};
  assert.throws(()=>f.context.initializeTomorrow_(f.now,f.config,false),/NIGHT_WINDOW_ENDED/);assert.equal(f.meal.writes.length,0);
});
test('arming the one-time recovery requires current validation and backups, and writes no meal cells',()=>{
  const f=recoveryFixture();delete f.data[f.context.catchupKey_(f.config)];f.data.BOT_ENABLED='false';
  assert.throws(()=>f.context.armAdvanceRecovery(),/VALIDATION_REQUIRED/);
  Object.assign(f.data,{SCHEDULE_TESTED:'BECBH-2026-11-column-copy-v1',CALENDAR_TESTED:'BECBH-2026-11-column-copy-v1',ADVANCE_BACKUP_MEAL:'backup-a',ADVANCE_BACKUP_USERS:'backup-b'});
  f.context.armAdvanceRecovery();assert.equal(f.meal.writes.length,0);assert.equal(JSON.parse(f.data[f.context.catchupKey_(f.config)]).status,'PENDING');
  f.setTime('2026-11-02T09:30:00+06:00');assert.throws(()=>f.context.armAdvanceRecovery(),/NOT_ALLOWED/);
});
test('morning recovery preserves formulas, manual entries, existing zero and unauthorized rows',()=>{
  const f=recoveryFixture();f.meal.formulas['3,6']='=1';f.meal.data[4][5]=0;f.meal.data[5][5]=0.35;f.meal.data[7][37]='Full OFF';
  f.context.maintenance();assert.equal(f.meal.writes.length,0);assert.equal(f.meal.formulas['3,6'],'=1');assert.equal(f.meal.data[4][5],0);assert.equal(f.meal.data[5][5],0.35);assert.equal(f.meal.data[7][5],'');
});
test('an interrupted recovery stays pending and the next timer resumes only its remaining blanks',()=>{
  const f=recoveryFixture();f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-11-03',f.now,'TEST','READY');
  const original=f.meal.getRangeList.bind(f.meal);let groups=0;f.meal.getRangeList=ranges=>{if(++groups===2)throw Error('service interruption');return original(ranges);};
  assert.throws(()=>f.context.maintenance(),/MAINTENANCE_FAILED/);assert.equal(f.meal.data[2][5],0);assert.equal(f.meal.data[4][5],'');assert.equal(JSON.parse(f.data[f.context.catchupKey_(f.config)]).status,'PENDING');
  f.meal.getRangeList=original;f.advance(5*60000);f.context.maintenance();assert.equal(f.meal.data[2][5],0);assert.equal(f.meal.data[4][5],1);assert.equal(JSON.parse(f.data[f.context.catchupKey_(f.config)]).status,'COMPLETE');
});
test('night of 1-2 November prefills 3 November before daytime changes; next night prepares 4 November',()=>{
  for(const saved of [0,1]){
    const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-01T22:30:00+06:00');
    [2,4,5,7].forEach(r=>f.meal.data[r][4]=r===2?saved:1);f.meal.data[2][3]=0.35;
    f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,saved,'2026-11-02',f.now,'TEST','READY');
    f.context.maintenance();assert.equal(f.meal.data[2][5],saved);assert.equal(f.meal.data[4][5],1);
    assert.equal(f.meal.data[2][3],0.35);assert.equal(f.meal.data[2][6],'');
    f.setTime('2026-11-02T01:00:00+06:00');const count=f.meal.writes.length;f.context.maintenance();assert.equal(f.meal.writes.length,count);
    f.setTime('2026-11-02T10:00:00+06:00');f.request('test-pass-a');
    const desired=1-saved,button=desired?'Meal On':'Meal Off';
    assert.match(f.sent.filter(r=>r.text).at(-1).reply_markup.keyboard[0][0],new RegExp(button));
    f.request(button);assert.match(f.sent.filter(r=>r.text).at(-1).text,/3 November 2026/);
    f.confirm();assert.equal(f.meal.data[2][5],desired);
    f.setTime('2026-11-02T22:30:00+06:00');f.context.maintenance();
    assert.equal(f.meal.data[2][5],desired);assert.equal(f.meal.data[2][6],desired);assert.equal(f.meal.data[4][6],1);
    assert.equal(f.meal.data[2][7],'');
    const writes=f.meal.writes.length;f.setTime('2026-11-03T00:30:00+06:00');f.context.maintenance();
    assert.equal(f.meal.writes.length,writes);assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).target,'2026-11-04');
  }
});
test('automatic retry calendar keeps the evening meal through midnight and real date transitions',()=>{
  const f=fixture();
  for(const [time,target] of [
    ['2026-09-25T22:30:00+06:00','2026-09-27'],['2026-09-26T23:59:59+06:00','2026-09-28'],
    ['2026-09-27T00:00:00+06:00','2026-09-28'],['2026-09-27T01:59:59+06:00','2026-09-28'],
    ['2026-12-31T23:30:00+06:00','2027-01-02'],['2027-01-01T01:00:00+06:00','2027-01-02'],
    ['2028-02-29T00:30:00+06:00','2028-03-01'],['2028-03-01T01:00:00+06:00','2028-03-02']]){
    const date=f.context.fillCalendar_(new Date(time));assert.equal(date.target,target);assert.equal(date.nightly,true);
  }
  assert.equal(f.context.fillCalendar_(new Date('2026-09-27T02:00:00+06:00')).nightly,false);
});
test('failed evening fill retries OFF and ON at midnight, then repeats without writes',()=>{
  const f=fixture();f.setTime('2026-09-25T22:30:00+06:00');f.meal.data[2][28]=0;
  f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-09-27',f.now,'TEST','READY');
  const original=f.meal.getRangeList.bind(f.meal);let fail=true;
  f.meal.getRangeList=ranges=>{if(fail)throw Error('service unavailable with sensitive URL');return original(ranges);};
  assert.throws(()=>f.context.maintenance(),/MAINTENANCE_FAILED/);assert.ok(f.data.MAINTENANCE_ERROR);assert.equal(f.meal.writes.length,0);
  fail=false;f.setTime('2026-09-26T00:10:00+06:00');f.context.maintenance();
  assert.equal(f.meal.data[2][29],0);assert.equal(f.meal.data[4][29],1);assert.equal(f.meal.data[2][30],'');
  assert.equal(f.data.MAINTENANCE_ERROR,undefined);assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).target,'2026-09-27');
  const writes=f.meal.writes.length;f.context.maintenance();assert.equal(f.meal.writes.length,writes);
  assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).filled,0);assert.ok(!f.consoleLines.join('').includes('sensitive URL'));
});
test('partial default writes resume only blanks; failed Telegram cleanup cannot prevent filling',()=>{
  const f=fixture();f.setTime('2026-09-25T22:50:00+06:00');f.meal.data[2][28]=0;
  f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-09-27',f.now,'TEST','READY');
  const original=f.meal.getRangeList.bind(f.meal);let groups=0;
  f.meal.getRangeList=ranges=>{if(++groups===2)throw Error('transient');return original(ranges);};
  assert.throws(()=>f.context.maintenance(),/MAINTENANCE_FAILED/);assert.equal(f.meal.data[2][29],0);assert.equal(f.meal.data[4][29],'');
  f.meal.getRangeList=original;f.context.cleanButtons_=()=>{throw Error('Telegram cleanup outage');};
  f.setTime('2026-09-25T23:10:00+06:00');f.context.maintenance();assert.equal(f.meal.data[4][29],1);assert.equal(f.meal.data[2][29],0);
});
test('automatic preview is read-only and distinguishes retry target from student tomorrow',()=>{
  const f=fixture();f.setTime('2026-09-27T01:00:00+06:00');[2,4,5,7].forEach(r=>f.meal.data[r][29]=1);
  const report=f.context.previewAutomaticFill();assert.equal(report.automaticTarget,'2026-09-28');assert.equal(report.eligibleBlanks,4);
  assert.equal(f.context.initializeTomorrow_(f.now,f.config,true).target,'2026-09-28');assert.equal(f.meal.writes.length,0);
});
test('month-copy failure cannot starve the current meal retry during overlapping morning windows',()=>{
  const f=fixture();f.setTime('2026-09-29T01:00:00+06:00');[2,4,5,7].forEach(r=>f.meal.data[r][31]=r===2?0:1);
  f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-09-27',f.now,'TEST','READY');
  f.context.ensureTomorrowMonth_=()=>{throw Error('MONTH_BUILD_CONFLICT');};
  assert.throws(()=>f.context.maintenance(),/MONTH_BUILD_CONFLICT/);
  assert.equal(f.meal.data[2][32],0);assert.equal(f.meal.data[4][32],1);
  assert.equal(JSON.parse(f.data.LAST_AUTOMATIC_FILL).target,'2026-09-30');
});
test('new monthly structure is ready on the penultimate day, with a last-day retry window',()=>{
  const f=fixture();
  for(const [day,target] of [['2026-09-29','2026-10-01'],['2027-01-30','2027-02-01'],['2027-02-27','2027-03-01'],['2028-02-28','2028-03-01'],['2026-12-30','2027-01-01']]){
    const now=new Date(day+'T01:00:00+06:00');assert.equal(f.context.calendar_(now).preparation,true);
    assert.equal(f.context.monthPreparationCalendar_(now).target,target);
  }
  assert.equal(f.context.calendar_(new Date('2026-09-28T01:00:00+06:00')).preparation,false);
  assert.equal(f.context.calendar_(new Date('2026-09-30T03:59:59+06:00')).preparation,true);
});
test('missing automatic target does not block monthly preparation and the next tick recovers',()=>{
  const f=fixture();f.setTime('2026-09-30T01:00:00+06:00');[2,4,5,7].forEach(r=>f.meal.data[r][32]=1);
  assert.throws(()=>f.context.maintenance(),/MONTH_MISSING_OR_AMBIGUOUS/);
  const month=f.books.meal.getSheetByName('10/2026');assert.ok(month);assert.equal(month.data[2][3],'');
  f.context.maintenance();assert.equal(month.data[2][3],1);assert.equal(f.data.MAINTENANCE_ERROR,undefined);
});
test('advance defaults do not make a new member future-dated for the next student window',()=>{
  const f=fixture();f.setTime('2026-09-25T22:30:00+06:00');f.context.maintenance();
  assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-09-26').state,1);
  assert.doesNotThrow(()=>f.context.verifySetup());
});
class Range {
  constructor(sheet, r, c, nr = 1, nc = 1) { Object.assign(this, {sheet, r, c, nr, nc}); }
  getValues() { this.sheet.reads.push({kind:'values',r:this.r,c:this.c,nr:this.nr,nc:this.nc}); return Array.from({length:this.nr}, (_,i)=>Array.from({length:this.nc},(_,j)=>this.sheet.data[this.r+i-1]?.[this.c+j-1] ?? '')); }
  getDisplayValues() { return this.getValues().map(r=>r.map(String)); }
  getFormulas() { this.sheet.reads.push({kind:'formulas',r:this.r,c:this.c,nr:this.nr,nc:this.nc}); return Array.from({length:this.nr}, (_,i)=>Array.from({length:this.nc},(_,j)=>this.sheet.formulas[`${this.r+i},${this.c+j}`] || '')); }
  clearContent(){return this.setValue('');}
  getNumberFormats(){return Array.from({length:this.nr},()=>Array(this.nc).fill('@'));}
  getBackgrounds(){return Array.from({length:this.nr},()=>Array(this.nc).fill('#ffffff'));}
  getMergedRanges(){return (this.sheet.merges||[]).filter(m=>m.r<this.r+this.nr&&m.r+m.nr>this.r&&m.c<this.c+this.nc&&m.c+m.nc>this.c);}
  isPartOfMerge(){return this.getMergedRanges().length>0;}
  getFormula() { return this.getFormulas()[0][0]; }
  getValue() { return this.getValues()[0][0]; }
  setValue(v) { return this.setValues(Array.from({length:this.nr},()=>Array(this.nc).fill(v))); }
  setValues(values) { values.forEach((row,i)=>row.forEach((v,j)=>{const r=this.r+i,c=this.c+j;this.sheet.data[r-1]??=[];this.sheet.data[r-1][c-1]=v;delete this.sheet.formulas[`${r},${c}`];this.sheet.writes.push({r,c,v});}));return this; }
  getRow() { return this.r; }
  getColumn(){return this.c;}
  getNumRows(){return this.nr;}
  getNumColumns(){return this.nc;}
  getA1Notation(){return `${this.r}:${this.c}:${this.nr}:${this.nc}`;}
  setNumberFormat() { return this; }
  setFontSize(v){this.sheet.styles??={};for(let i=0;i<this.nr;i++)for(let j=0;j<this.nc;j++){const k=`${this.r+i},${this.c+j}`;this.sheet.styles[k]??={};this.sheet.styles[k].size=v;}return this;}
  setFontWeight(v){this.sheet.styles??={};for(let i=0;i<this.nr;i++)for(let j=0;j<this.nc;j++){const k=`${this.r+i},${this.c+j}`;this.sheet.styles[k]??={};this.sheet.styles[k].weight=v;}return this;}
  setFontColor(v){this.sheet.styles??={};for(let i=0;i<this.nr;i++)for(let j=0;j<this.nc;j++){const k=`${this.r+i},${this.c+j}`;this.sheet.styles[k]??={};this.sheet.styles[k].color=v;}return this;}
  createTextFinder(text) { const self=this;return {matchEntireCell(){return this;},findNext(){const i=self.getDisplayValues().findIndex(r=>r[0]===text);return i<0?null:new Range(self.sheet,self.r+i,self.c);}}; }
}
let nextSheetId=1;
class Sheet {
  constructor(name,data) { this.name=name;this.data=data;this.formulas={};this.writes=[];this.reads=[];this.id=nextSheetId++;this.hidden=false; }
  getName(){return this.name;}
  getSheetId(){return this.id;}
  setName(name){this.name=name;return this;}
  hideSheet(){this.hidden=true;return this;}
  showSheet(){this.hidden=false;return this;}
  getMaxRows(){return this.data.length;}
  getMaxColumns(){return Math.max(39,...this.data.map(r=>r.length));}
  getFrozenRows(){return 1;}
  getFrozenColumns(){return 3;}
  getProtections(){return [];}
  getConditionalFormatRules(){return this.rules || [];}
  getLastRow(){return this.data.length;}
  getRange(...args){return new Range(this,...args);}
  appendRow(row){this.data.push([...row]);}
  setFrozenRows(){}
  getRangeList(addresses){const ranges=addresses.map(a=>{const m=/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a);const col=s=>[...s].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0);return this.getRange(+m[2],col(m[1]),m[4]?+m[4]-m[2]+1:1,m[3]?col(m[3])-col(m[1])+1:1);});const list={setValue(v){ranges.forEach(r=>r.setValue(v));return this;},clearContent(){ranges.forEach(r=>r.clearContent());return this;},setFontSize(v){ranges.forEach(r=>r.setFontSize(v));return this;},setFontWeight(v){ranges.forEach(r=>r.setFontWeight(v));return this;},setFontColor(v){ranges.forEach(r=>r.setFontColor(v));return this;}};return list;}
}
class Book {
  constructor(sheets){this.sheets=sheets;}
  getSheets(){return this.sheets;}
  getSheetByName(n){return this.sheets.find(s=>s.name===n)||null;}
  insertSheet(n,options){const s=new Sheet(n,options?.template?structuredClone(options.template.data):[]);if(options?.template){s.formulas=structuredClone(options.template.formulas);s.rules=options.template.rules;}this.sheets.push(s);return s;}
}
function fixture() {
  let clock=Date.parse('2026-09-26T04:00:00Z');
  class Clock extends Date { constructor(...args){super(...(args.length?args:[clock]));} static now(){return clock;} }
  const header=['S.L','ROLL','NAME',...Array.from({length:31},(_,i)=>i+1),'Total ON','Total OFF','PAYABLE','Status','Egg/Fish'];
  const heading=n=>{const r=Array(39).fill('');r[3]=n;return r;};
  const student=(serial,roll,name,status='ON')=>{const r=Array(39).fill('');r[0]=serial;r[1]=roll;r[2]=name;r[37]=status;return r;};
  const meal=new Sheet('09/2026',[header,heading('BATCH 07'),student(1,'519','One'),heading('BATCH 08'),student(2,'519','Two'),student(3,'example-old','Three'),heading('Sir & Staff'),student(4,'Staff','Staff member')]);
  [2,4,5,7].forEach(r=>meal.data[r][28]=1);
  const user=new Sheet('Main',[['S.L','ROLL','PASSWORD','TELEGRAM_ID','BATCH'],[1,'519','test-pass-a','SHOULD_BE_IGNORED','BATCH 07'],[2,'519','test-pass-b','','BATCH 08'],[3,'example-old','test-pass-c','','BATCH 08'],[4,'Staff','test-pass-d','','Sir & Staff']]);
  const books={meal:new Book([meal]),users:new Book([user])};
  const data={BOT_TOKEN:'fixture-token',MEAL_SHEET_ID:'meal',USERS_SHEET_ID:'users',TIMEZONE:'Asia/Dhaka',WEBAPP_URL:'https://example.invalid/exec',WEBHOOK_SECRET:'fixture-secret',BOT_ENABLED:'true',LIVE_SINCE:String(clock-1000)};
  const p={getProperties:()=>({...data}),getProperty:k=>data[k]??null,setProperty(k,v){data[k]=String(v);return this;},setProperties(obj){Object.assign(data,obj);return this;},deleteProperty(k){delete data[k];return this;}};
  const sent=[];let lockHeld=false,failSending=false;const consoleLines=[];
  let nonce=0;const context=vm.createContext({Date:Clock,Utilities:{DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,s)=>[...require('node:crypto').createHash('sha256').update(s).digest()],getUuid:()=> 'test-nonce-'+(++nonce)},console:{log:x=>consoleLines.push(x),error:x=>consoleLines.push(x)},PropertiesService:{getScriptProperties:()=>p},SpreadsheetApp:{ProtectionType:{SHEET:'SHEET',RANGE:'RANGE'},openById:id=>{if(!books[id])throw Error('missing');return books[id];},flush(){}},HtmlService:{createHtmlOutput:text=>({text})},LockService:{getScriptLock:()=>({waitLock(){assert.equal(lockHeld,false,'lock must not be reentered');lockHeld=true;},releaseLock(){assert.equal(lockHeld,true);lockHeld=false;}})},UrlFetchApp:{fetch(url,options){if(failSending)throw Error('SENSITIVE RAW URL '+url);sent.push(JSON.parse(options.payload));return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:true})};}}});
  vm.runInContext(source,context);
  context.stateStore_(context.getConfig(),true);
  let next=1;
  function request(text,chat=123,id=next++,extra={}) {const update={update_id:id,message:{chat:{id:chat,type:'private'},date:Math.floor(clock/1000),text,...extra}};context.doPost({parameter:{key:'fixture-secret'},postData:{contents:JSON.stringify(update)}});return id;}
  function confirm(chat=123,id=next++,nonceOverride,action='confirm') {const pending=JSON.parse(data['CONFIRM_'+chat] || '{}');const update={update_id:id,callback_query:{id:'callback-'+id,from:{id:chat},data:action+':'+(nonceOverride || pending.nonce),message:{message_id:55,chat:{id:chat,type:'private'},date:Math.floor(clock/1000)}}};context.doPost({parameter:{key:'fixture-secret'},postData:{contents:JSON.stringify(update)}});return id;}
  function post(text,chat=123,id=next++,extra={}) {const before=data['CONFIRM_'+chat];request(text,chat,id,extra);if(data['CONFIRM_'+chat] && data['CONFIRM_'+chat]!==before && /Meal (Off|On)/.test(text))return confirm(chat);return id;}

  return {context,meal,user,books,data,sent,consoleLines,post,request,confirm,get config(){return context.getConfig();},get now(){return new Date(clock);},advance:ms=>clock+=ms,setTime:s=>clock=Date.parse(s),fail:v=>failSending=v,identity:{batch:'BATCH 07',roll:'519'}};
}

test('explicit launch reset backs up rows, preserves headers and config, ends sessions and blocks repeats',()=>{
  const f=fixture();f.setTime('2026-10-31T04:00:00Z');f.post('test-pass-a');
  const store=f.context.stateStore_(f.config);f.context.writeMemberState_(store,f.identity,0,'2026-09-27',f.now,'TEST','READY');
  const state=store.sheet,log=f.books.users.getSheetByName('BOT_LOG');
  for(const s of [state,log])s.getLastRow=function(){let i=this.data.length;while(i&&this.data[i-1].every(v=>v===''))i--;return i;};
  const before=[structuredClone(state.data),structuredClone(log.data)],backup=new Book([]);backup.getId=()=> 'private-reset-backup';
  const old=Sheet.prototype.copyTo;Sheet.prototype.copyTo=function(book){return book.insertSheet(this.name,{template:this});};
  f.context.SpreadsheetApp.create=()=>backup;f.data.BOT_ENABLED='false';f.data.REPLY_old='temporary';
  try{f.context.clearStateAndLogForOctoberLaunch();}finally{Sheet.prototype.copyTo=old;}
  assert.deepEqual(backup.sheets.map(s=>s.data),before);assert.equal(state.getLastRow(),1);assert.equal(log.getLastRow(),1);
  assert.equal(f.data.SESSION_123,undefined);assert.equal(f.data.REPLY_old,undefined);assert.equal(f.data.BOT_TOKEN,'fixture-token');assert.equal(f.data.BOT_ENABLED,'true');
  f.data.BOT_ENABLED='false';assert.throws(()=>f.context.clearStateAndLogForOctoberLaunch(),/RESET_NOT_ALLOWED/);
});
test('one-time November catchup preserves cancellations, formulas, and AL while using saved choices',()=>{
  const f=fixture();f.meal.name='11/2026';f.setTime('2026-10-31T04:00:00Z');
  f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-09-27',f.now,'TEST','READY');
  f.meal.data[4][3]=0;f.meal.formulas['6,4']='=1';f.meal.data[7][37]='Full OFF';
  const before=JSON.stringify(f.meal.data);const preview=f.context.novemberCatchup_(f.config,f.now,false);
  assert.equal(preview.count,1);assert.equal(preview.off,1);assert.equal(JSON.stringify(f.meal.data),before);
  f.context.locked_(()=>f.context.novemberCatchup_(f.config,f.now,true));
  assert.equal(f.meal.data[2][3],0);assert.equal(f.meal.data[4][3],0);assert.equal(f.meal.formulas['6,4'],'=1');assert.equal(f.meal.data[7][3],'');
  assert.equal(f.context.novemberCatchup_(f.config,f.now,false).count,0);
  f.setTime('2026-11-01T04:00:00Z');assert.throws(()=>f.context.novemberCatchup_(f.config,f.now,true),/CATCHUP_DATE_INVALID/);
});
test('large consecutive separator blocks are read in batches without reading member days',()=>{
  const f=fixture(); const blank=()=>Array(39).fill('');
  f.meal.data.splice(3,0,...Array.from({length:500},blank));
  f.context.structureSnapshot_(f.meal);
  const reads=f.meal.reads.filter(r=>r.nc===39);
  assert.ok(reads.length < 20, `too many separator reads: ${reads.length}`);
  for(const r of reads) for(const index of [3,505,506,508]) assert.ok(!(r.r<=index && r.r+r.nr>index));
});
test('strict calendar rejects impossible dates before touching a sheet',()=>{
  const f=fixture();
  for(const [y,m,d] of [[2027,4,31],[2027,2,29],[2028,2,30],[2028,2,31],[2100,2,29],[2027,0,1],[2027,13,1],[2027,1,0],[2027,1,1.5]]){
    assert.throws(()=>f.context.dayColumn_(f.meal,{year:y,monthNumber:m,day:d}),/INVALID_CALENDAR_DATE/);
  }
  assert.equal(f.meal.reads.length,0);
  for(const [year,days]of [[1900,28],[2000,29],[2027,28],[2028,29],[2100,28],[2400,29]])assert.equal(f.context.validDate_(year,2,days).daysInMonth,days);
  assert.equal(f.context.validDate_(2027,1,31).column,34);
  assert.equal(f.context.validDate_(2027,4,30).column,33);
});
test('normal defaults and actions never read invalid member day cells',()=>{
  for(const [name,night,daytime,max]of [['02/2027','2027-02-26T16:30:00Z','2027-02-27T04:00:00Z',28],['02/2028','2028-02-27T16:30:00Z','2028-02-28T04:00:00Z',29],['04/2027','2027-04-28T16:30:00Z','2027-04-29T04:00:00Z',30]]){
    const f=fixture();f.meal.name=name;f.setTime(night);f.context.initializeTomorrow_(f.now,f.config,false);f.setTime(daytime);f.post('test-pass-a');f.post('Meal Off');
    for(const row of [3,5,6,8]) for(const read of f.meal.reads){if(read.r<=row&&read.r+read.nr>row) assert.ok(!(read.c<=34&&read.c+read.nc>max+4),JSON.stringify(read));}
    assert.ok(f.meal.writes.every(w=>w.c<=max+3));
  }
});
test('all day headers must stay in fixed order, including inactive headers',()=>{
  const f=fixture();[f.meal.data[0][32],f.meal.data[0][33]]=[31,30];f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.writes.length,0);assert.equal(f.sent.at(-1).reply_markup.remove_keyboard,true);
});
test('last-night creation preserves structure and AL while clearing all new member daily values and formulas',()=>{
  const f=fixture();f.setTime('2026-09-29T19:00:00Z');f.meal.data[2][3]=1;f.meal.data[2][33]='invalid old manual';f.meal.formulas['3,5']='=1';f.meal.formulas['3,35']='=SUM(D3:AH3)';f.meal.formulas['3,38']='="ON"';f.meal.data[4][37]='Full OFF';
  const before=JSON.stringify([f.meal.data,f.meal.formulas]);
  const result=f.context.locked_(()=>f.context.ensureTomorrowMonth_(f.now,f.config));
  assert.equal(result.month,'10/2026');assert.equal(result.created,true);assert.equal(result.sheet.hidden,false);
  assert.ok(result.sheet.data[2].slice(3,34).every(v=>v===''));assert.equal(result.sheet.formulas['3,5'],undefined);assert.equal(result.sheet.formulas['3,35'],'=SUM(D3:AH3)');assert.equal(result.sheet.formulas['3,38'],'="ON"');assert.equal(result.sheet.data[4][37],'Full OFF');
  assert.equal(JSON.stringify([f.meal.data,f.meal.formulas]),before);assert.equal(f.meal.writes.length,0);
  result.sheet.getRange(3,4).setValue(0);const after=JSON.stringify(result.sheet.data);assert.equal(f.context.ensureTomorrowMonth_(f.now,f.config).created,false);assert.equal(JSON.stringify(result.sheet.data),after);assert.equal(f.books.meal.sheets.length,2);
});
test('explicit manual structure repair requires disabled writes and never fills meals',()=>{
  const f=fixture(); f.setTime('2026-09-30T04:00:00Z');
  assert.throws(()=>f.context.repairMissingMonthStructure(),/DISABLE_BEFORE_MONTH_REPAIR/);
  f.data.BOT_ENABLED='false'; const before=JSON.stringify(f.meal.data); f.context.repairMissingMonthStructure();
  const next=f.books.meal.getSheetByName('10/2026'); assert.ok(next); assert.ok(next.data[2].slice(3,34).every(v=>v===''));
  assert.equal(JSON.stringify(f.meal.data),before);
  assert.throws(()=>f.context.repairMissingMonthStructure(),/MONTH_BUILD_CONFLICT/);
});
test('repair retires only the recorded unfinished copy and preserves it',()=>{
  const f=fixture(); f.setTime('2026-09-29T19:00:00Z'); f.context.copyProtectionRules_=()=>{throw Error('INTERRUPT');};
  assert.throws(()=>f.context.ensureTomorrowMonth_(f.now,f.config),/INTERRUPT/);
  const stage=f.books.meal.sheets[1], before=JSON.stringify(stage.data), key=f.context.monthBuildKey_(f.config,f.context.calendar_(f.now));
  f.data.BOT_ENABLED='false'; f.context.retirePendingMonthForRepair();
  assert.equal(f.data[key],undefined); assert.ok(Object.keys(f.data).some(k=>k.startsWith('MONTH_RETIRED_')));
  assert.equal(JSON.stringify(stage.data),before); assert.equal(f.books.meal.sheets.length,2);
  assert.throws(()=>f.context.retirePendingMonthForRepair(),/MONTH_BUILD_CONFLICT/);
});
test('monthly creation resumes a registered interrupted copy and never clears a published tab',()=>{
  const f=fixture();f.setTime('2026-09-29T19:00:00Z');const original=f.context.copyProtectionRules_;let once=true;f.context.copyProtectionRules_=()=>{if(once){once=false;throw Error('INTERRUPTION');}};
  assert.throws(()=>f.context.ensureTomorrowMonth_(f.now,f.config),/INTERRUPTION/);assert.equal(f.books.meal.sheets.length,2);assert.equal(f.books.meal.getSheetByName('10/2026'),null);
  f.context.copyProtectionRules_=original;const result=f.context.ensureTomorrowMonth_(f.now,f.config);assert.equal(f.books.meal.sheets.length,2);assert.equal(result.created,true);
  result.sheet.getRange(3,4).setValue(0.35);result.sheet.hideSheet();f.context.ensureTomorrowMonth_(f.now,f.config);assert.equal(result.sheet.hidden,false);assert.equal(result.sheet.data[2][3],0.35);
});
test('published human-created month is reused and duplicate/source ambiguity stops creation',()=>{
  const f=fixture();f.setTime('2026-09-29T19:00:00Z');const future=f.books.meal.insertSheet('10/2026',{template:f.meal});future.data[2][3]=0;assert.equal(f.context.ensureTomorrowMonth_(f.now,f.config).created,false);assert.equal(future.data[2][3],0);
  f.books.meal.insertSheet('Other 10/2026',{template:f.meal});assert.throws(()=>f.context.ensureTomorrowMonth_(f.now,f.config),/AMBIGUOUS/);
  const g=fixture();g.setTime('2026-09-29T19:00:00Z');g.meal.name='08/2026';assert.throws(()=>g.context.ensureTomorrowMonth_(g.now,g.config),/AMBIGUOUS/);assert.equal(g.books.meal.sheets.length,1);
});
test('month creation and defaults obey disabled and nightly time gates including a run crossing 4 AM',()=>{
  for(const clock of ['2026-09-29T18:59:59Z','2026-09-29T22:00:00Z','2026-09-30T04:00:00Z']){const f=fixture();f.setTime(clock);assert.throws(()=>f.context.ensureTomorrowMonth_(f.now,f.config),/NIGHT_WINDOW_ENDED/);assert.equal(f.books.meal.sheets.length,1);}
  const f=fixture();f.setTime('2026-09-29T19:00:00Z');f.data.BOT_ENABLED='false';assert.throws(()=>f.context.ensureTomorrowMonth_(f.now,f.config),/MONTH_DISABLED/);
  const g=fixture();g.setTime('2026-09-29T21:59:59Z');const copy=g.context.copyProtectionRules_;g.context.copyProtectionRules_=(a,b)=>{copy(a,b);g.advance(1000);};assert.throws(()=>g.context.ensureTomorrowMonth_(g.now,g.config),/NIGHT_WINDOW_ENDED/);assert.equal(g.books.meal.getSheetByName('10/2026'),null);
});
test('maintenance prepares next month early and copies OFF into its first day before the student window',()=>{
  const f=fixture();[2,4,5,7].forEach(r=>f.meal.data[r][32]=r===2?0:1);f.setTime('2026-09-28T19:00:00Z');f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-09-27',f.now,'TEST','READY');f.context.maintenance();
  const next=f.books.meal.getSheetByName('10/2026');assert.ok(next);assert.equal(next.data[2][3],'');assert.equal(next.data[4][3],'');f.setTime('2026-09-29T16:30:00Z');f.context.maintenance();assert.equal(next.data[2][3],0);assert.equal(next.data[4][3],1);assert.equal(next.data[2][4],'');f.context.maintenance();assert.equal(f.books.meal.sheets.length,2);assert.equal(next.data[2][3],0);
  f.setTime('2026-10-01T04:00:00Z');f.post('test-pass-a');assert.equal(f.sent.at(-1).reply_markup.keyboard[0][0],'🍽 Meal On');f.post('Meal On');assert.equal(next.data[2][4],1);
});
test('Expense and Cost tabs are ignored by preview, monthly creation, and defaults',()=>{
  const f=fixture();[2,4,5,7].forEach(r=>f.meal.data[r][32]=1);
  const expense=new Sheet('Expense',[['Date','Cost'],['2026-09-01',100]]);
  const cost=new Sheet('Cost',[['ROLL','Total'],['fictional-roll',100]]);
  cost.formulas['2,2']='=SUM(Expense!B2:B10)';
  const extraSnapshot=JSON.stringify([expense.data,expense.formulas,cost.data,cost.formulas]);
  for(const sheet of [expense,cost]) sheet.getRange=()=>{throw Error('Financial tabs must not be read or written');};
  f.books.meal.sheets=[expense,cost,f.meal]; // Monthly selection must not depend on tab order.
  const sourceSnapshot=JSON.stringify([f.meal.data,f.meal.formulas]);
  const propertiesBefore=JSON.stringify(f.data);
  assert.equal(f.context.previewNextMonth().status,'READY_TO_PREPARE');
  assert.equal(f.books.meal.sheets.length,3);
  assert.equal(JSON.stringify(f.data),propertiesBefore);
  f.setTime('2026-09-29T20:00:00Z'); // 30 September, 02:00: preparation only, after the retry window.
  f.context.maintenance();
  const next=f.books.meal.getSheetByName('10/2026');
  assert.ok(next);
  assert.equal(next.data[2][3],'');
  f.setTime('2026-09-29T16:30:00Z');f.context.maintenance();
  assert.equal(next.data[2][3],1);
  assert.equal(next.data[2][4],'');
  assert.equal(f.data.MAINTENANCE_ERROR,undefined);
  assert.equal(JSON.stringify([f.meal.data,f.meal.formulas]),sourceSnapshot);
  assert.equal(JSON.stringify([expense.data,expense.formulas,cost.data,cost.formulas]),extraSnapshot);
  assert.equal(expense.writes.length+cost.writes.length,0);
  f.context.maintenance();
  assert.deepEqual(f.books.meal.sheets.map(s=>s.name),['Expense','Cost','09/2026','10/2026']);
});
test('monthly previews are read-only, validate next-month mappings and report preparation faults',()=>{
  const f=fixture(),before=JSON.stringify(f.data);const report=f.context.previewNextMonth();assert.equal(report.month,'10/2026');assert.equal(report.status,'READY_TO_PREPARE');assert.equal(report.days,31);assert.equal(f.books.meal.sheets.length,1);assert.equal(JSON.stringify(f.data),before);assert.equal(f.meal.writes.length,0);
  f.user.data[1][4]='MISSING';assert.equal(f.context.previewNextMonth().status,'NEEDS_REVIEW');
});
test('month creation uses real preceding month across December and February boundaries',()=>{
  for(const [source,clock,target,days]of [['12/2026','2026-12-30T19:00:00Z','01/2027',31],['01/2027','2027-01-30T19:00:00Z','02/2027',28],['01/2028','2028-01-30T19:00:00Z','02/2028',29],['02/2027','2027-02-27T19:00:00Z','03/2027',31]]){const f=fixture();f.meal.name=source;f.setTime(clock);const r=f.context.ensureTomorrowMonth_(f.now,f.config);assert.equal(r.month,target);assert.equal(f.context.calendar_(f.now).daysInMonth,days);}
});
test('new release backup IDs are rejected by private integration guard',()=>{
  const f=fixture();Object.assign(f.data,{TEST_MEAL:'backup-v3',TEST_USERS:'test-users',CALENDAR_BACKUP_MEAL:'backup-v3'});assert.throws(()=>f.context.assertPrivateTestConfig_({mealId:'backup-v3',usersId:'test-users'}),/PRIVATE_TEST/);
});
test('changed source AL or unrecognized temporary copy is never published',()=>{
  const f=fixture();f.setTime('2026-09-29T19:00:00Z');f.context.copyProtectionRules_=()=>{f.meal.data[2][37]='Full OFF';};assert.throws(()=>f.context.ensureTomorrowMonth_(f.now,f.config),/MONTH_SOURCE_OR_STAGE_CHANGED/);assert.equal(f.books.meal.getSheetByName('10/2026'),null);
  const g=fixture();g.setTime('2026-09-29T19:00:00Z');const key=g.context.monthBuildKey_(g.config,g.context.calendar_(g.now));g.data[key]=JSON.stringify({sourceId:g.meal.id,sheetId:9999,name:'_BECBH_BUILD_202610_unrecognized',phase:'PREPARING'});assert.throws(()=>g.context.ensureTomorrowMonth_(g.now,g.config),/MONTH_BUILD_CONFLICT/);assert.equal(g.books.meal.sheets.length,1);
});
test('enable requires successful tests for this calendar release',()=>{
  const f=fixture();assert.throws(()=>f.context.enableProduction(),/PRIVATE_CALENDAR_TESTS_REQUIRED/);
  f.data.CALENDAR_TESTED='BECBH-2026-11-column-copy-v1';assert.throws(()=>f.context.enableProduction(),/PRIVATE_SCHEDULE_TESTS_REQUIRED/);
});
test('conditional colours may recalculate on clearing but changing the actual rule is rejected',()=>{
  const f=fixture();f.setTime('2026-09-29T19:00:00Z');let background='#ff0000';
  const condition={getCriteriaType:()=> 'NUMBER_EQUAL_TO',getCriteriaValues:()=> [1],getBackground:()=>background,getFontColor:()=>null,getBold:()=>null,getItalic:()=>null,getStrikethrough:()=>null,getUnderline:()=>null};
  f.meal.rules=[{getRanges:()=>[new Range(f.meal,3,4,1,31)],getBooleanCondition:()=>condition,getGradientCondition:()=>null}];
  const old=Range.prototype.getBackgrounds;Range.prototype.getBackgrounds=function(){const arr=old.call(this);if(this.r===1&&this.c===1&&this.nr>=3)arr[2][3]=this.sheet.data[2][3]===1?'#ff0000':'#ffffff';return arr;};
  try {f.meal.data[2][3]=1;const before=f.context.structureSnapshot_(f.meal);const next=f.context.ensureTomorrowMonth_(f.now,f.config).sheet;assert.equal(f.context.structureSnapshot_(next),before);background='#000000';assert.throws(()=>f.context.assertStructure_(before,next),/MONTH_SOURCE_OR_STAGE_CHANGED/);}finally{Range.prototype.getBackgrounds=old;}
});
test('welcome maps AM and AN independently, without guessing blanks or changing food cells',()=>{
  for(const [egg,meat,expected] of [[0,0,'Fish (0), Beef (0)'],[0,1,'Fish (0), Mutton (1)'],[1,0,'Egg (1), Beef (0)'],['1','1','Egg (1), Mutton (1)'],['','','Egg/Fish: not set, Mutton/Beef: not set']]){
    const f=fixture();f.meal.data[2][38]=egg;f.meal.data[2][39]=meat;const before=JSON.stringify(f.meal.data);f.post('test-pass-a');
    assert.ok(f.sent.at(-1).text.includes('\n'+expected+'\n\n'));assert.equal(JSON.stringify(f.meal.data),before);assert.equal(f.meal.writes.length,0);
  }
});
test('welcome food choices stay with the correct batch when rolls repeat',()=>{
  const f=fixture();f.meal.data[2][38]=0;f.meal.data[2][39]=0;f.meal.data[4][38]=1;f.meal.data[4][39]=1;
  f.post('test-pass-a',123);f.post('test-pass-b',456);assert.match(f.sent[0].text,/Fish \(0\), Beef \(0\)/);assert.match(f.sent[1].text,/Egg \(1\), Mutton \(1\)/);
});
test('welcome uses the matching batch and text roll, even when rolls repeat',()=>{
  const f=fixture(); f.post('test-pass-a',123); f.post('test-pass-b',456); f.post('test-pass-d',789);
  assert.match(f.sent[0].text,/^Welcome One \(519\)\./);
  assert.match(f.sent[1].text,/^Welcome Two \(519\)\./);
  assert.match(f.sent[2].text,/^Welcome Staff member \(Staff\)\./);
  assert.ok(f.sent.every(x=>!x.text.includes('logged in for 30 minutes')));
});
test('login remains available with a generic welcome if the current roster is missing or ambiguous',()=>{
  for(const mode of ['missing','duplicate']) {
    const f=fixture(); if(mode==='missing') f.meal.name='08/2026'; else f.meal.data.splice(3,0,[4,'519','Another',...Array(36).fill('')]);
    f.post('test-pass-a'); assert.match(f.sent.at(-1).text,/^Welcome to the BECBH Dining Management System!/); assert.ok(f.data.SESSION_123);
  }
});
test('password login ignores Telegram-ID column and permits simultaneous chats',()=>{
  const f=fixture(),before=JSON.stringify(f.user.data);f.post('test-pass-a',123);f.post('test-pass-a',456);
  assert.ok(f.data.SESSION_123);assert.ok(f.data.SESSION_456);assert.equal(JSON.stringify(f.user.data),before);
  assert.equal(f.sent.length,2);assert.ok(f.sent.every(x=>x.reply_markup.keyboard[0][0]==='🍽 Meal Off'));
});
test('blank, legacy, or arbitrary column D headers and contents are ignored',()=>{
  for(const header of ['', 'TELEGRAM_ID', 'Unused']) {
    const f=fixture();f.user.data[0][3]=header;const before=JSON.stringify(f.user.data);
    f.post('test-pass-a',123);f.post('test-pass-a',456);
    assert.ok(f.data.SESSION_123);assert.ok(f.data.SESSION_456);
    assert.equal(JSON.stringify(f.user.data),before);assert.equal(f.user.writes.length,0);
  }
});
test('missing required account headers still reject login',()=>{
  for(const column of [0,1,2,4]) {
    const f=fixture();f.user.data[0][column]='';
    assert.throws(()=>f.context.users_(f.config),/USER_HEADERS_INVALID/);
    assert.equal(f.user.writes.length,0);assert.equal(f.meal.writes.length,0);
  }
});
test('session lasts 30 minutes, does not slide, and /start resets login only',()=>{
  const f=fixture();f.post('test-pass-a');const expiry=JSON.parse(f.data.SESSION_123).expires;
  f.advance(29*60000);f.post('hello');assert.equal(JSON.parse(f.data.SESSION_123).expires,expiry);
  f.advance(60000);f.post('Meal Off');assert.match(f.sent.at(-1).text,/Please enter your password/);assert.equal(f.meal.writes.length,0);
  f.post('test-pass-a');f.post('/start');assert.equal(f.data.SESSION_123,undefined);assert.equal(f.data.BOT_TOKEN,'fixture-token');
});
test('five incorrect passwords are rate limited, /start does not reset limit',()=>{
  const f=fixture();for(let i=0;i<5;i++)f.post('wrong');f.post('/start');f.post('test-pass-a');assert.match(f.sent.at(-1).text,/Too many/);
  f.advance(15*60000);f.post('test-pass-a');assert.ok(f.data.SESSION_123);
});
test('duplicate password and missing configuration fail closed',()=>{
  const f=fixture();f.user.data[2][2]='test-pass-a';f.post('test-pass-a');assert.equal(f.data.SESSION_123,undefined);
  delete f.data.USERS_SHEET_ID;f.post('test-pass-a');assert.equal(f.meal.writes.length,0);
});
test('same short roll cancels only the matching batch',()=>{
  const f=fixture();f.post('test-pass-b');f.post('Meal Off');assert.equal(f.meal.getRange(5,30).getValue(),0);assert.equal(f.meal.getRange(3,30).getValue(),'');
  assert.equal(f.meal.writes.filter(x=>x.v===0).length,1);
});
test('text roll and staff identities are supported',()=>{
  const f=fixture();f.post('test-pass-c',123);f.post('Meal Off',123);f.post('test-pass-d',456);f.post('Meal Off',456);
  assert.equal(f.meal.getRange(6,30).getValue(),0);assert.equal(f.meal.getRange(8,30).getValue(),0);
});
test('AL authorization rejects every value other than exact ON',()=>{
  for(const status of ['Full OFF','OFF [Fine]','','on',' ON ']){const f=fixture();f.meal.data[2][37]=status;f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.writes.length,0);assert.match(f.sent.at(-1).text,/not authorized/);}
});
test('manual values and formulas are preserved; numeric zero is already off',()=>{
  for(const value of [0.35,2,4,'F','1']){const f=fixture();f.meal.data[2][29]=value;f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.writes.length,0);assert.equal(f.meal.data[2][29],value);}
  const f=fixture();f.meal.data[2][29]=1;f.meal.formulas['3,30']='=1';f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.writes.length,0);
});
test('blank and numeric one can be cancelled',()=>{
  for(const value of ['',1]){const f=fixture();f.meal.data[2][29]=value;f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.data[2][29],0);}
});
test('defaults preserve zeros, manual values, formulas, non-ON and separators',()=>{
  const f=fixture();f.setTime('2026-09-25T16:30:00Z');f.meal.data[2][29]=0;f.meal.data[4][29]=0.35;f.meal.formulas['6,30']='=""';
  const report=f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(report.count,1);assert.equal(f.meal.data[7][29],1);assert.equal(f.meal.data[2][29],0);assert.equal(f.meal.data[4][29],0.35);assert.equal(f.meal.data[5][29],'');assert.equal(f.meal.writes.length,1);
  assert.equal(f.context.initializeTomorrow_(f.now,f.config,false).count,0);
});
test('default initialization cannot reverse cancellation',()=>{
  const f=fixture();f.setTime('2026-09-25T16:30:00Z');f.context.initializeTomorrow_(f.now,f.config,false);f.setTime('2026-09-26T04:00:00Z');f.post('test-pass-a');f.post('Meal Off');f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.data[2][29],0);
});
test('status or target value changing before commit prevents overwrite',()=>{
  for(const type of ['status','value','formula']){const f=fixture();const prepared=f.context.prepareMealOff_(f.identity,f.now,f.config);if(type==='status')f.meal.data[2][37]='OFF [Fine]';if(type==='value')f.meal.data[2][29]=0.2;if(type==='formula')f.meal.formulas['3,30']='=1';assert.equal(f.context.commitMealOff_(prepared).result,'CHANGED_DURING_REQUEST');assert.equal(f.meal.writes.length,0);}
});
test('duplicate updates do not repeat writes or successful replies',()=>{
  const f=fixture();f.post('test-pass-a');const id=f.post('Meal Off');const sent=f.sent.length,writes=f.meal.writes.length;f.post('Meal Off',123,id);assert.equal(f.sent.length,sent);assert.equal(f.meal.writes.length,writes);
});
test('delivery failure does not undo meal write and retries only delivery',()=>{
  const f=fixture();f.post('test-pass-a');f.fail(true);const id=f.post('Meal Off');assert.equal(f.meal.data[2][29],0);const writes=f.meal.writes.length;assert.ok(f.data['REPLY_'+id]);f.fail(false);f.post('Meal Off',123,id);assert.equal(f.meal.writes.length,writes);assert.equal(f.data['REPLY_'+id],undefined);assert.ok(f.sent.some(x=>/successfully/.test(x.text||'')));
});
test('uncertain prepared operation is not reapplied',()=>{
  const f=fixture();const log=f.context.logSheet_(f.config);log.appendRow([f.now,'77','MEAL_OFF','BATCH 07','519','2026-09-27','',0,'PREPARED','PENDING']);f.post('Meal Off',123,77);assert.equal(f.meal.writes.length,0);assert.match(f.sent.at(-1).text,/needs confirmation/);
});
test('malformed, unauthorized, group and edited updates are ignored',()=>{
  const f=fixture();f.context.doPost({parameter:{key:'wrong'},postData:{contents:'{}'}});f.context.doPost({parameter:{key:'fixture-secret'},postData:{contents:'{'}});f.post('test-pass-a',123,1,{chat:{id:123,type:'group'}});f.context.doPost({parameter:{key:'fixture-secret'},postData:{contents:JSON.stringify({update_id:88,edited_message:{text:'Meal Off'}})}});assert.equal(f.sent.length,0);assert.equal(f.meal.writes.length,0);
});
test('disabled mode and stale messages cannot change meals',()=>{
  const f=fixture();f.post('test-pass-a');f.data.BOT_ENABLED='false';f.post('Meal Off');assert.equal(f.meal.writes.length,0);f.data.BOT_ENABLED='true';f.post('Meal Off',123,99,{date:1});assert.equal(f.meal.writes.length,0);assert.match(f.sent.at(-1).text,/expired/);
});
test('missing/duplicate month, day, or identity fail closed',()=>{
  for(const failure of ['month','duplicate-month','day','duplicate-day','identity']){const f=fixture();if(failure==='month')f.meal.name='Main';if(failure==='duplicate-month')f.books.meal.sheets.push(new Sheet('Copy 09/2026',f.meal.data));if(failure==='day')f.meal.data[0][29]=99;if(failure==='duplicate-day')f.meal.data[0][28]=27;if(failure==='identity')f.meal.data.splice(3,0,[...f.meal.data[2]]);f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.writes.length,0);}
});
test('calendar handles cutoff, midnight, month/year and leap-year boundaries',()=>{
  const f=fixture();const cases=[['2026-09-25T18:00:00Z','2026-09-27',false],['2026-09-26T04:30:59Z','2026-09-27',true],['2026-09-26T16:00:01Z','2026-09-27',false],['2026-09-30T04:00:00Z','2026-10-01',true],['2026-12-31T04:00:00Z','2027-01-01',true],['2027-02-28T04:00:00Z','2027-03-01',true],['2028-02-28T04:00:00Z','2028-02-29',true],['2028-02-29T04:00:00Z','2028-03-01',true]];for(const [date,target,allowed]of cases){const c=f.context.calendar_(new Date(date));assert.equal(c.target,target);assert.equal(c.allowed,allowed);}
});
test('expired temporary cleanup preserves configuration and no permanent chat IDs are logged',()=>{
  const f=fixture();f.post('test-pass-a',987654321);f.post('Meal Off',987654321);const audit=JSON.stringify(f.books.users.getSheetByName('BOT_LOG').data);assert.ok(!audit.includes('987654321'));assert.ok(!audit.includes('test-pass-a'));f.advance(31*60000);f.data.BOT_ENABLED='false';f.context.maintenance();assert.equal(f.data.SESSION_987654321,undefined);assert.equal(f.data.BOT_TOKEN,'fixture-token');assert.ok(!f.consoleLines.join('').includes('fixture-token'));
});

test('new yearly batch can join using matching records without code changes',()=>{
  const f=fixture();const heading=Array(39).fill('');heading[3]='BATCH 09';
  const member=Array(39).fill('');Object.assign(member,{0:5,1:'0519',2:'Example Member',28:1,37:'ON'});
  f.meal.data.push(heading,member);f.user.data.push([5,'0519','fictional-new-member','','BATCH 09']);
  assert.equal(f.context.verifySetup().accounts,5);f.post('fictional-new-member');f.post('Meal Off');
  assert.equal(f.meal.data[9][29],0);assert.equal(f.meal.data[2][29],'');
});
test('departing member is blocked by AL even with an existing session',()=>{
  const f=fixture();f.post('test-pass-a');f.meal.data[2][37]='Full OFF';f.user.data.splice(1,1);
  f.post('Meal Off');assert.equal(f.meal.writes.length,0);assert.match(f.sent.at(-1).text,/not authorized/);
  f.post('/start');f.post('test-pass-a');assert.match(f.sent.at(-1).text,/Wrong password/);
});
test('whole-row movement within the same batch preserves identity matching',()=>{
  const f=fixture();[f.meal.data[4],f.meal.data[5]]=[f.meal.data[5],f.meal.data[4]];
  f.post('test-pass-b');f.post('Meal Off');assert.equal(f.meal.data[5][29],0);assert.equal(f.meal.data[4][29],'');
});
test('changing AL blocks actions but does not erase an existing meal entry',()=>{
  const f=fixture();f.meal.data[2][29]=1;f.meal.data[2][37]='Full OFF';
  f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.data[2][29],1);
});
test('private runner rejects missing, identical, production, cross-production, and backup IDs before opening books',()=>{
  const pairs=[['','test-users'],['same','same'],['meal','test-users'],['users','test-users'],['test-meal','meal'],['test-meal','users'],['backup-meal','test-users'],['test-meal','backup-users'],['example-production-meal','test-users'],['test-meal','example-production-users']];
  for(const [mealId,usersId]of pairs){const f=fixture();Object.assign(f.data,{TEST_MEAL:mealId,TEST_USERS:usersId,BACKUP_MEAL:'backup-meal',BACKUP_USERS:'backup-users'});let opened=0;f.context.SpreadsheetApp.openById=()=>{opened++;throw Error('must not open');};assert.throws(()=>f.context.runPrivateCopyTests(),/PRIVATE_TEST_COPIES_REQUIRED/);assert.equal(opened,0);}
});
test('private integration entrypoint also rejects a production destination',()=>{
  const f=fixture();Object.assign(f.data,{TEST_MEAL:'meal',TEST_USERS:'users'});
  assert.throws(()=>f.context.spreadsheetIntegrationTests_({mealId:'meal',usersId:'users'}),/PRIVATE_TEST_COPIES_REQUIRED/);
  assert.equal(f.meal.writes.length,0);assert.equal(f.user.writes.length,0);
});
test('private runner requires recognizable test-copy names',()=>{
  const f=fixture();Object.assign(f.data,{TEST_MEAL:'test-meal',TEST_USERS:'test-users'});
  f.context.SpreadsheetApp.openById=()=>({getName:()=> 'Unrelated workbook'});
  assert.throws(()=>f.context.runPrivateCopyTests(),/TEST_COPY_NAMES_INVALID/);
});
test('private runner preserves production configuration and cleans only its temporary keys on failure',()=>{
  for(const fail of [false,true]){const f=fixture();Object.assign(f.data,{TEST_MEAL:'test-meal',TEST_USERS:'test-users',SESSION_123:'keep',SESSION_TEST_A:'temporary'});const expected={...f.data};delete expected.SESSION_TEST_A;if(!fail){expected.CONTINUATION_TESTED='BECBH-2026-11-column-copy-v1';expected.CALENDAR_TESTED='BECBH-2026-11-column-copy-v1';}
    f.context.SpreadsheetApp.openById=id=>({getName:()=>id==='test-meal'?'BECBH PRIVATE TEST MEAL 2026-09-26':'BECBH PRIVATE TEST USERS 2026-09-26'});
    f.context.spreadsheetIntegrationTests_=c=>{assert.equal(c.mealId,'test-meal');assert.equal(c.usersId,'test-users');if(fail)throw Error('TEST_FAILURE');};f.context.users_=()=>[];f.context.calendarIntegrationTests_=()=>{};
    if(fail)assert.throws(()=>f.context.runPrivateCopyTests(),/TEST_FAILURE/);else f.context.runPrivateCopyTests();assert.deepEqual(f.data,expected);assert.equal(f.sent.length,0);
  }
});

test('meal actions require explicit confirmation; cancel writes nothing',()=>{
  const f=fixture();f.request('test-pass-a');f.request('Meal Off');
  assert.equal(f.meal.writes.length,0);assert.ok(f.sent.at(-1).reply_markup.inline_keyboard);
  f.confirm(123,undefined,undefined,'cancel');assert.equal(f.meal.writes.length,0);
  assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-09-27').state,1);
});
test('OFF and ON continue across future days and allow same-day correction',()=>{
  const f=fixture();f.post('test-pass-a');f.post('Meal Off');
  assert.equal(f.meal.data[2][29],0);
  assert.equal(f.sent.filter(x=>x.reply_markup?.keyboard).at(-1).reply_markup.keyboard[0][0],'🍽 Meal On');
  f.setTime('2026-09-26T16:30:00Z');f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.data[2][30],0);
  f.setTime('2026-09-27T04:00:00Z');f.post('test-pass-a');f.post('Meal On');assert.equal(f.meal.data[2][30],1);
  f.post('Meal Off');assert.equal(f.meal.data[2][30],0);f.post('Meal On');
  f.setTime('2026-09-27T16:30:00Z');f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.data[2][31],1);
  assert.equal(f.meal.data[2][29],0,'historical cancellation remains');
});
test('exact request and nightly boundaries use Bangladesh seconds',()=>{
  const f=fixture();for(const [time,allowed,nightly] of [['01:00:00',false,false],['04:00:00',false,false],['09:59:59',false,false],['10:00:00',true,false],['22:00:00',true,false],['22:00:01',false,false],['22:29:59',false,false],['22:30:00',false,true],['22:59:59',false,true],['23:00:00',false,false]]){
    const c=f.context.calendar_(new Date('2026-09-26T'+time+'+06:00'));assert.equal(c.allowed,allowed,time);assert.equal(c.nightly,nightly,time);
  }
});
test('outside window hides buttons and rejects even a previously valid confirmation',()=>{
  const f=fixture();f.setTime('2026-09-26T15:59:00Z');f.post('test-pass-a');f.request('Meal Off');
  f.setTime('2026-09-26T16:00:01Z');f.confirm();assert.equal(f.meal.writes.length,0);
  assert.equal(f.sent.filter(x=>x.text && x.reply_markup).at(-1).reply_markup.remove_keyboard,true);
  f.request('Meal Off');assert.match(f.sent.at(-1).text,/closed/);
});
test('five-minute confirmation, nonce, session reset and stale dates are rejected',()=>{
  for(const scenario of ['nonce','timeout','session','date']) {
    const f=fixture();f.post('test-pass-a');f.request('Meal Off');const nonce=JSON.parse(f.data.CONFIRM_123).nonce;
    if(scenario==='timeout')f.advance(5*60000);
    if(scenario==='session'){f.post('/start');f.post('test-pass-a');}
    if(scenario==='date')f.advance(86400000);
    f.confirm(123,99,scenario==='nonce'?'wrong-nonce':nonce);assert.equal(f.meal.writes.length,0,scenario);
  }
});
test('two accounts cannot commit stale competing preferences',()=>{
  const f=fixture();f.post('test-pass-a',123);f.post('test-pass-a',456);f.request('Meal Off',123);f.request('Meal Off',456);
  f.confirm(123);const writes=f.meal.writes.length;f.confirm(456);assert.equal(f.meal.writes.length,writes);
  assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-09-27').state,0);
});
test('confirmation rechecks AL, formulas and human edits',()=>{
  for(const type of ['AL','formula','manual']){const f=fixture();f.post('test-pass-a');f.request('Meal Off');
    if(type==='AL')f.meal.data[2][37]='Full OFF';if(type==='formula')f.meal.formulas['3,30']='=1';if(type==='manual')f.meal.data[2][29]=0.35;
    f.confirm();assert.equal(f.meal.writes.length,0,type);
  }
});
test('Meal On obeys AL and preserves formula, fraction and text cells',()=>{
  for(const blocked of ['AL','formula',0.5,'manual']){const f=fixture();f.post('test-pass-a');f.post('Meal Off');const writes=f.meal.writes.length;
    if(blocked==='AL')f.meal.data[2][37]='OFF';else if(blocked==='formula')f.meal.formulas['3,30']='=0';else f.meal.data[2][29]=blocked;
    f.post('Meal On');assert.equal(f.meal.writes.length,writes);
  }
});
test('automatic writes stop at 2 AM, never when disabled',()=>{
  for(const time of ['02:00:00','04:00:00','10:00:00','22:29:59']){const f=fixture();f.setTime('2026-09-26T'+time+'+06:00');f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.writes.length,0,time);}
  const f=fixture();f.setTime('2026-09-26T01:00:00+06:00');f.data.BOT_ENABLED='false';f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.writes.length,0);
});
test('partial state/meal transaction blocks further writes and remains privately auditable',()=>{
  const f=fixture();f.post('test-pass-a');f.request('Meal Off');const original=f.meal.getRange.bind(f.meal);
  f.meal.getRange=(...args)=>{const range=original(...args);if(args[0]===3&&args[1]===30)range.setValue=()=>{throw Error('WRITE_FAILURE');};return range;};
  f.confirm();assert.equal(f.meal.writes.length,0);assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-09-27').status,'PENDING');
  assert.equal(f.books.users.getSheetByName('BOT_LOG').data.at(-1)[8],'NEEDS_REVIEW');
  f.post('Meal Off');assert.equal(f.meal.writes.length,0);
});
test('state survives month/year rollover, row movements and temporary cleanup',()=>{
  const f=fixture();f.post('test-pass-a');f.post('Meal Off');
  f.meal.name='12/2026';f.meal.data[2][33]=0;const next=new Sheet('01/2027',f.meal.data.map(r=>[...r]));next.data[2][3]='';f.books.meal.sheets.push(next);
  f.setTime('2026-12-30T22:30:00+06:00');f.context.maintenance();assert.equal(next.data[2][3],0);
  assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2028-02-29').state,0);
});
test('migration seeds tomorrow then today then ON without touching any meal or password',()=>{
  const f=fixture();f.meal.data[2][29]=0;f.meal.data[4][28]=0;f.meal.formulas['6,30']='=0';
  const before=JSON.stringify([f.meal.data,f.user.data]);
  const preview=f.context.continuationMigration_(f.config,f.now,false);assert.equal(preview.off,2);
  const result=f.context.continuationMigration_(f.config,f.now,true);assert.equal(result.added,4);
  assert.equal(JSON.stringify([f.meal.data,f.user.data]),before);assert.equal(f.context.continuationMigration_(f.config,f.now,true).added,0);
});

function repairFixture(){
  const f=fixture();f.setTime('2026-11-01T04:00:00Z');f.meal.name='11/2026';f.data.BOT_ENABLED='false';
  const old=new Sheet('BOT_STATE',[['BATCH','ROLL','STATE','EFFECTIVE_DATE','UPDATED_AT','UPDATE_ID','STATUS'],...f.context.roster_(f.meal).map(r=>[r.batch,r.roll,1,'2026-09-28','2026-09-27','OLD','READY'])]);
  f.books.backup=new Book([old]);f.backup={usersId:'backup'};
  f.meal.data[2][3]=0;f.meal.data[2][4]=1;f.meal.data[4][3]=1;f.meal.data[4][4]=0;
  f.meal.data[5][3]=2;f.meal.data[5][4]=1;f.meal.data[7][37]='Full OFF';
  return f;
}
test('November recovery uses reviewed baseline, preserves cancellation/manual values, restores preferences and is repeatable',()=>{
  const f=repairFixture(),before=JSON.stringify(f.user.data),plan=f.context.novemberRepairPlan_(f.config,f.backup);
  assert.equal(plan.cells.length,1);assert.equal(plan.states.length,4);assert.equal(plan.problems.length,0);
  const result=f.context.locked_(()=>f.context.applyNovemberRepair_(f.config,f.backup,f.now,f.context.digest_(plan)));
  assert.equal(result.cellsChanged,1);assert.equal(f.meal.data[2][4],0);assert.equal(f.meal.data[4][4],0);assert.equal(f.meal.data[5][3],2);assert.equal(f.meal.data[7][4],'');
  assert.equal(JSON.stringify(f.user.data),before);assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-11-03').state,0);
  const next=f.context.novemberRepairPlan_(f.config,f.backup);assert.equal(next.cells.length,0);assert.equal(next.states.length,0);
  f.context.applyNovemberRepair_(f.config,f.backup,f.now,f.context.digest_(next));assert.equal(f.context.logSheet_(f.config).data.filter(r=>r[8]==='REPAIRED').length,1);
});
test('repair preserves later confirmed choices, future state, formulas, and rejects a changed preview',()=>{
  const f=repairFixture(),log=f.context.logSheet_(f.config);
  log.appendRow([f.now,'confirmed','MEAL_ON',f.identity.batch,f.identity.roll,'2026-11-02',0,1,'MEAL_ON_SUCCESS','SENT']);
  f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-11-03',f.now,'LATER','READY');
  f.meal.formulas['6,5']='=1';let plan=f.context.novemberRepairPlan_(f.config,f.backup);assert.equal(plan.cells.length,0);assert.ok(!plan.states.some(r=>r.roll===f.identity.roll&&r.batch===f.identity.batch));
  f.meal.data[4][3]=0;assert.throws(()=>f.context.applyNovemberRepair_(f.config,f.backup,f.now,f.context.digest_(plan)),/PREVIEW_CHANGED/);
  assert.equal(f.meal.formulas['6,5'],'=1');
});
test('interrupted preference restoration fails closed and the reviewed repair can resume',()=>{
  const f=repairFixture(),plan=f.context.novemberRepairPlan_(f.config,f.backup),flush=f.context.SpreadsheetApp.flush;let once=true;
  f.context.SpreadsheetApp.flush=()=>{if(once){once=false;throw Error('INTERRUPT');}};
  assert.throws(()=>f.context.applyNovemberRepair_(f.config,f.backup,f.now,f.context.digest_(plan)),/INTERRUPT/);
  assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-11-02').status,'PENDING');
  f.context.SpreadsheetApp.flush=flush;const retry=f.context.novemberRepairPlan_(f.config,f.backup);f.context.applyNovemberRepair_(f.config,f.backup,f.now,f.context.digest_(retry));
  assert.equal(f.meal.data[2][4],0);assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-11-02').status,'READY');
});
test('known members with deleted records are blocked; new members copy their seeded prior day',()=>{
  const f=fixture();f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-09-27',f.now,'TEST','READY');
  f.books.users.getSheetByName('BOT_STATE').data.splice(1);
  assert.throws(()=>f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-09-27'),/STATE_NEEDS_REVIEW/);
  f.setTime('2026-09-25T22:30:00+06:00');assert.throws(()=>f.context.initializeTomorrow_(f.now,f.config,false),/STATE_NEEDS_REVIEW/);assert.equal(f.meal.writes.length,0);
  const g=fixture();g.setTime('2026-09-25T22:30:00+06:00');g.context.initializeTomorrow_(g.now,g.config,false);assert.equal(g.meal.data[2][29],1);
  assert.ok(g.data[g.context.knownMemberKey_(g.config,g.identity)]);
});
test('late maintenance does not write and confirmed/default numeric cells use readable formatting',()=>{
  const f=fixture();f.post('test-pass-a');f.post('Meal Off');assert.deepEqual(f.meal.styles['3,30'],{size:10,weight:'normal',color:'#000000'});
  const g=fixture();g.setTime('2026-09-26T01:59:59+06:00');const original=g.meal.getRange.bind(g.meal);let calls=0;
  g.meal.getRange=(...args)=>{const range=original(...args);if(args[1]===30){const read=range.getValues.bind(range);range.getValues=()=>{if(++calls===2)g.advance(2000);return read();};}return range;};
  assert.throws(()=>g.context.initializeTomorrow_(g.now,g.config,false),/NIGHT_WINDOW_ENDED/);assert.equal(g.meal.writes.length,0);
});
test('checker preview/apply changes only the continuing choice and consumes its input',()=>{
  const f=fixture();f.data.CHECKER_PREFERENCE=JSON.stringify({...f.identity,state:0});f.context.previewCheckerPreference();f.context.applyCheckerPreference();
  assert.equal(f.meal.writes.length,0);assert.equal(f.context.memberState_(f.context.stateStore_(f.config),f.identity,'2026-09-27').state,0);assert.equal(f.data.CHECKER_PREFERENCE,undefined);
});
test('merged daily cells are protected from confirmation, automatic defaults, and repair',()=>{
  const f=fixture();f.meal.merges=[new Range(f.meal,3,29,1,2)];f.post('test-pass-a');f.post('Meal Off');assert.equal(f.meal.writes.length,0);
  f.setTime('2026-09-25T22:30:00+06:00');f.context.initializeTomorrow_(f.now,f.config,false);assert.equal(f.meal.data[2][29],'');
  const g=repairFixture();g.meal.merges=[new Range(g.meal,3,4,1,2)];const plan=g.context.novemberRepairPlan_(g.config,g.backup);assert.ok(!plan.cells.some(r=>r.row===3));
  g.context.applyNovemberRepair_(g.config,g.backup,g.now,g.context.digest_(plan));assert.equal(g.meal.data[2][3],0);assert.equal(g.meal.data[2][4],1);
});
test('repair preview records newer sheet edits separately from an interrupted repair and changes no meal data',()=>{
  const f=repairFixture();f.books['meal-before']=new Book([new Sheet('11/2026',structuredClone(f.meal.data))]);f.data.SCHEDULE_BACKUP_MEAL='meal-before';
  f.meal.data[2][3]=1;f.meal.data[2][4]=0;
  f.context.logSheet_(f.config).appendRow([f.now,'REPAIR_NOV2_E3','REPAIR',f.identity.batch,f.identity.roll,'2026-11-02',1,0,'PREPARED','N/A']);
  f.context.novemberRepairConfig_=()=>({c:f.config,backup:f.backup});const before=JSON.stringify(f.meal.data);
  f.context.previewNovemberRepair();assert.equal(JSON.stringify(f.meal.data),before);
  const differences=JSON.parse(f.data.NOV2_PREEXISTING_DIFFS);assert.equal(differences.length,1);assert.equal(differences[0].column,4);assert.equal(differences[0].before.value,0);assert.equal(differences[0].after.value,1);
});
function identityFixture(){const f=fixture();f.meal.name='11/2026';f.setTime('2026-11-01T09:00:00Z');f.context.writeMemberState_(f.context.stateStore_(f.config),f.identity,0,'2026-11-02',f.now,'CHOICE','READY');f.data.BOT_ENABLED='false';f.meal.data[2][1]='re-519';return f;}
test('confirmed OFF and ON replies include the configured meal sheet link and retain the next action',()=>{
  const f=fixture();f.post('test-pass-a');f.post('Meal Off');
  let sent=f.sent.filter(r=>r.text).at(-1);
  assert.equal(f.meal.data[2][29],0);assert.match(sent.text,/turned OFF/);assert.ok(sent.text.endsWith('\n\nPlease check the meal sheet:\nhttps://docs.google.com/spreadsheets/d/meal/edit?usp=sharing'));assert.equal(sent.reply_markup.keyboard[0][0],'🍽 Meal On');
  f.post('Meal On');sent=f.sent.filter(r=>r.text).at(-1);assert.equal(f.meal.data[2][29],1);assert.match(sent.text,/turned ON/);assert.ok(sent.text.endsWith('\n\nPlease check the meal sheet:\nhttps://docs.google.com/spreadsheets/d/meal/edit?usp=sharing'));assert.equal(sent.reply_markup.keyboard[0][0],'🍽 Meal Off');
  assert.equal(sent.parse_mode,undefined,'Plain URL does not require unsupported HTML attributes');
});
test('approved roll correction preserves password, unused column D, preference and all dated meals',()=>{
  const f=identityFixture(),before=structuredClone(f.user.data),meals=JSON.stringify(f.meal.data),old=f.context.stateStore_(f.config).members[JSON.stringify([f.identity.batch,f.identity.roll])];
  f.context.renameMember_(f.config,f.identity.batch,'519','re-519',f.now,true);
  assert.equal(f.user.data[1][1],'re-519');for(const j of [0,2,3,4])assert.equal(f.user.data[1][j],before[1][j]);assert.equal(JSON.stringify(f.meal.data),meals);
  const state=f.context.memberState_(f.context.stateStore_(f.config),{batch:f.identity.batch,roll:'re-519'},'2026-11-03');assert.equal(state.state,0);assert.equal(state.effective,old.effective);
  assert.equal(f.context.authenticate_(123,'test-pass-a',f.now,f.config).identity.roll,'re-519');assert.ok(f.context.renameMember_(f.config,f.identity.batch,'519','re-519',f.now,true).alreadyComplete);
});
test('interrupted roll correction remains blocked and resumes without resetting the preference',()=>{
  const f=identityFixture(),original=f.user.getRange.bind(f.user);let fail=true;
  f.user.getRange=(...args)=>{const r=original(...args);if(args[0]===2&&args[1]===2&&fail)r.setValue=()=>{fail=false;throw Error('INTERRUPT');};return r;};
  assert.throws(()=>f.context.renameMember_(f.config,f.identity.batch,'519','re-519',f.now,true),/INTERRUPT/);assert.equal(f.context.stateStore_(f.config).members[JSON.stringify([f.identity.batch,'re-519'])].status,'PENDING');
  f.context.renameMember_(f.config,f.identity.batch,'519','re-519',f.now,true);assert.equal(f.context.memberState_(f.context.stateStore_(f.config),{batch:f.identity.batch,roll:'re-519'},'2026-11-03').state,0);assert.equal(f.user.data[1][1],'re-519');
});

