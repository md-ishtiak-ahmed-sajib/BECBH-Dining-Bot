/** BECBH Dining Bot. Password-only login; no Telegram account binding. */
const BOT_VERSION = 'BECBH-2026-11-column-copy-v1';
const SCHEDULE = {open: 10 * 3600, close: 22 * 3600, fillStart: 22 * 3600 + 30 * 60, fillEnd: 23 * 3600, retryEnd: 2 * 3600, prepareStart: 3600, prepareEnd: 4 * 3600};
const CHANGE_HOURS = 'from 10:00 AM to 10:00 PM Bangladesh time';
const MEAL_BUTTON = '🍽 Meal Off';
const MEAL_ON_BUTTON = '🍽 Meal On';
const STATE_HEADERS = ['BATCH', 'ROLL', 'STATE', 'EFFECTIVE_DATE', 'UPDATED_AT', 'UPDATE_ID', 'STATUS'];
const DENIED_MESSAGE = 'You are not authorized to change your meal status.\nPlease contact the Meal Checker.';
const SESSION_MS = 30 * 60 * 1000;
const ATTEMPT_MS = 15 * 60 * 1000;
const LOG_HEADERS = ['TIME', 'UPDATE_ID', 'ACTION', 'BATCH', 'ROLL', 'TARGET_DATE', 'BEFORE', 'AFTER', 'RESULT', 'DELIVERY'];

function doGet() { return HtmlService.createHtmlOutput('BECBH Bot Running'); }
function ack_() { return HtmlService.createHtmlOutput('OK'); }
function props_() { return PropertiesService.getScriptProperties(); }
function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function str_(value) { return String(value == null ? '' : value).trim(); }
function identityKey_(batch, roll) { return JSON.stringify([str_(batch), str_(roll)]); }
function validDate_(year, month, day) {
  if (!Number.isInteger(year) || year < 1000 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('INVALID_CALENDAR_DATE');
  const leap = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!Number.isInteger(day) || day < 1 || day > days) throw new Error('INVALID_CALENDAR_DATE');
  const mm = String(month).padStart(2, '0'), dd = String(day).padStart(2, '0');
  return {year: year, monthNumber: month, day: day, daysInMonth: days, month: mm + '/' + year, target: year + '-' + mm + '-' + dd, column: day + 3};
}
function monthDate_(month) {
  if (!/^\d{2}\/\d{4}$/.test(month)) throw new Error('INVALID_CALENDAR_DATE');
  return validDate_(Number(month.slice(3)), Number(month.slice(0, 2)), 1);
}
function calendar_(now) {
  // Bangladesh has fixed UTC+06:00. UTC accessors avoid runtime-local date parsing.
  const local = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const tomorrow = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1));
  const second = local.getUTCHours() * 3600 + local.getUTCMinutes() * 60 + local.getUTCSeconds();
  return Object.assign(validDate_(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate()), {
    today: local.toISOString().slice(0, 10),
    allowed: second >= SCHEDULE.open && second <= SCHEDULE.close,
    nightly: second >= SCHEDULE.fillStart && second < SCHEDULE.fillEnd,
    preparation: local.getUTCDate() >= validDate_(local.getUTCFullYear(), local.getUTCMonth() + 1, 1).daysInMonth - 1 && second >= SCHEDULE.prepareStart && second < SCHEDULE.prepareEnd,
    label: tomorrow.getUTCDate() + ' ' + ['January','February','March','April','May','June','July','August','September','October','November','December'][tomorrow.getUTCMonth()] + ' ' + tomorrow.getUTCFullYear()
  });
}
function matchingMonths_(book, month) {
  monthDate_(month);
  const re = new RegExp('(^|[^0-9])' + month + '(?![0-9])');
  return book.getSheets().filter(function (s) { return re.test(s.getName()); });
}
function monthSheet_(book, month) {
  const matches = matchingMonths_(book, month);
  if (matches.length !== 1) throw new Error('MONTH_MISSING_OR_AMBIGUOUS');
  return matches[0];
}
function rowRuns_(indexes) {
  const runs = [];
  indexes.forEach(function (row) {
    const last = runs[runs.length - 1];
    if (last && last.start + last.count === row) last.count++;
    else runs.push({start: row, count: 1});
  });
  return runs;
}
function roster_(sheet) {
  const n = sheet.getLastRow();
  if (n < 2) throw new Error('EMPTY_MEAL_SHEET');
  // Never scan member day cells while reading the roster. Only separator rows may contain headings.
  const values = sheet.getRange(1, 1, n, 3).getDisplayValues();
  const statuses = sheet.getRange(1, 38, n, 1).getDisplayValues();
  if (str_(values[0][1]) !== 'ROLL' || str_(statuses[0][0]) !== 'Status') throw new Error('MEAL_HEADERS_INVALID');
  let batch = '';
  const entries = [];
  const headingRows = {};
  const candidates = [];
  values.slice(1).forEach(function (r, i) { if (!str_(r[0]) && !str_(r[1])) candidates.push(i + 2); });
  rowRuns_(candidates).forEach(function (run) {
    sheet.getRange(run.start, 1, run.count, 39).getDisplayValues().forEach(function (row, i) {
      headingRows[run.start + i] = row.find(function (v) { return /^BATCH\s+\d+$/i.test(str_(v)) || /^Sir\s*&\s*Staff$/i.test(str_(v)); });
    });
  });
  values.slice(1).forEach(function (r, i) {
    const heading = headingRows[i + 2];
    if (heading && !str_(r[0]) && !str_(r[1])) batch = str_(heading);
    if (str_(r[0]) && str_(r[1]) && str_(r[2])) {
      if (!batch) throw new Error('MISSING_BATCH');
      entries.push({row: i + 2, serial: str_(r[0]), roll: str_(r[1]), batch: batch, status: statuses[i + 1][0]});
    }
  });
  const seen = {};
  entries.forEach(function (e) {
    const key = identityKey_(e.batch, e.roll);
    if (seen[key]) throw new Error('DUPLICATE_BATCH_ROLL');
    seen[key] = true;
  });
  return entries;
}
function validateDayHeaders_(sheet) {
  const headers = sheet.getRange(1, 4, 1, 31).getValues()[0];
  if (headers.some(function (v, i) { return !/^\d{1,2}$/.test(str_(v)) || Number(v) !== i + 1; })) throw new Error('DAY_HEADERS_INVALID');
}
function dayColumn_(sheet, date) {
  // Validate before any cell range is requested; a bare day number is intentionally unsupported.
  const checked = validDate_(date && date.year, date && date.monthNumber, date && date.day);
  if (checked.month !== date.month || checked.target !== date.target) throw new Error('INVALID_CALENDAR_DATE');
  validateDayHeaders_(sheet);
  return checked.column;
}
function users_(config) {
  const sheet = SpreadsheetApp.openById(config.usersId).getSheetByName('Main');
  if (!sheet || sheet.getLastRow() < 2) throw new Error('USER_DATABASE_MISSING');
  const data = sheet.getRange(1, 1, sheet.getLastRow(), 5).getDisplayValues();
  [[0, 'S.L'], [1, 'ROLL'], [2, 'PASSWORD'], [4, 'BATCH']].forEach(function (entry) {
    if (str_(data[0][entry[0]]) !== entry[1]) throw new Error('USER_HEADERS_INVALID');
  });
  return data.slice(1).filter(function (r) { return str_(r[0]) && str_(r[1]); }).map(function (r) {
    if (!str_(r[2]) || !str_(r[4])) throw new Error('USER_RECORD_INCOMPLETE');
    // Column D is deliberately neither checked nor written.
    return {serial: str_(r[0]), roll: str_(r[1]), password: str_(r[2]), batch: str_(r[4])};
  });
}
function readTemporary_(key, now) {
  const raw = props_().getProperty(key);
  if (!raw) return null;
  let state;
  try { state = JSON.parse(raw); } catch (_) { props_().deleteProperty(key); return null; }
  if (!(state.expires > now.getTime())) { props_().deleteProperty(key); return null; }
  return state;
}
function reply_(text, result, keyboard, identity) {
  return {text: text, result: result, keyboard: !!keyboard, identity: identity || null};
}
function welcomeProfile_(identity, now, config) {
  // Login must still work when a monthly sheet is unavailable. Never guess a name.
  try {
    const today = calendar_(now).today;
    const sheet = monthSheet_(SpreadsheetApp.openById(config.mealId), today.slice(5, 7) + '/' + today.slice(0, 4));
    const rows = sheet.getRange(1, 1, sheet.getLastRow(), 3).getDisplayValues();
    if (str_(rows[0][1]) !== 'ROLL') return {};
    const matches = [];
    rows.forEach(function (r, i) {
      if (i === 0 || !str_(r[0]) || str_(r[1]) !== identity.roll || !str_(r[2])) return;
      for (let j = i - 1; j > 0; j--) {
        if (str_(rows[j][0]) || str_(rows[j][1])) continue;
        const heading = sheet.getRange(j + 1, 1, 1, 39).getDisplayValues()[0].find(function (v) { return /^BATCH\s+\d+$/i.test(str_(v)) || /^Sir\s*&\s*Staff$/i.test(str_(v)); });
        if (heading) { if (str_(heading) === identity.batch) matches.push({name:str_(r[2]),row:i+1}); break; }
      }
    });
    if (matches.length !== 1) return {};
    const person=matches[0];
    try {
      const food=sheet.getRange(person.row,39,1,2).getDisplayValues()[0].map(str_);
      person.food=(food[0]==='1'?'Egg (1)':food[0]==='0'?'Fish (0)':'Egg/Fish: not set')+', '+(food[1]==='1'?'Mutton (1)':food[1]==='0'?'Beef (0)':'Mutton/Beef: not set');
    } catch (_) { person.food='Food choices unavailable'; }
    return person;
  } catch (_) { return {}; }
}
function welcomeName_(identity, now, config) { return welcomeProfile_(identity,now,config).name || ''; }
function authenticate_(chatId, password, now, config) {
  const key = 'AUTH_' + chatId;
  const attempts = readTemporary_(key, now) || {count: 0, expires: now.getTime() + ATTEMPT_MS};
  if (attempts.count >= 5) return reply_('Too many incorrect attempts. Please try again in 15 minutes.', 'RATE_LIMITED');
  const matches = users_(config).filter(function (u) { return u.password === password; });
  if (matches.length !== 1) {
    attempts.count++;
    props_().setProperty(key, JSON.stringify(attempts));
    return reply_(matches.length > 1 ? 'Account configuration needs attention. Contact meal checker.' : 'Wrong password. Please try again.', matches.length > 1 ? 'DUPLICATE_PASSWORD' : 'WRONG_PASSWORD');
  }
  const identity = {batch: matches[0].batch, roll: matches[0].roll};
  const profile = welcomeProfile_(identity, now, config), name=profile.name;
  props_().setProperty('SESSION_' + chatId, JSON.stringify({identity: identity, expires: now.getTime() + SESSION_MS}));
  props_().deleteProperty(key);
  props_().deleteProperty('CONFIRM_' + chatId);
  return reply_((name ? 'Welcome ' + name + ' (' + identity.roll + ').' : 'Welcome to the BECBH Dining Management System!') + '\n\nYou can change tomorrow\'s meal ' + CHANGE_HOURS + '. During this time, a Meal On or Meal Off button will appear.' + (profile.food?'\n'+profile.food:'') + '\n\nYour choice will continue until you change it.\n\nDeveloped by Md Ishtiak Ahmed Sajib, CE06', 'LOGIN_SUCCESS', true, identity);
}
function mealRecord_(identity, now, config) {
  const cal = calendar_(now);
  const sheet = monthSheet_(SpreadsheetApp.openById(config.mealId), cal.month);
  const column = dayColumn_(sheet, cal);
  const matches = roster_(sheet).filter(function (r) { return identityKey_(r.batch, r.roll) === identityKey_(identity.batch, identity.roll); });
  if (matches.length !== 1) throw new Error('STUDENT_MISSING_OR_AMBIGUOUS');
  const row = matches[0].row;
  return {sheet: sheet, row: row, cell: sheet.getRange(row, column), calendar: cal, identity: identity};
}
function prepareMealChange_(identity, desired, now, config) {
  if (desired !== 0 && desired !== 1) throw new Error('INVALID_STATE');
  const record = mealRecord_(identity, now, config);
  const sheet = record.sheet, row = record.row, cal = record.calendar;
  if (sheet.getRange(row, 38).getValue() !== 'ON') return {reply: reply_(DENIED_MESSAGE, 'NOT_ON', false, identity)};
  if (!cal.allowed) return {reply: reply_('Meal changes are closed. Please return ' + CHANGE_HOURS + '.', 'CLOSED', false, identity)};
  const state = memberState_(stateStore_(config), identity, cal.target);
  if (state.status !== 'READY') return {reply: reply_('Your saved meal preference needs review. Please contact the Meal Checker.', 'STATE_NEEDS_REVIEW', false, identity)};
  const cell = record.cell;
  const value = cell.getValue();
  if (cell.isPartOfMerge()) return {reply: reply_('Meal record already modified.\nContact meal checker.', 'MANUAL_VALUE_PROTECTED', false, identity)};
  if (cell.getFormula()) return {reply: reply_('Meal record already modified.\nContact meal checker.', 'FORMULA_PROTECTED', true, identity)};
  if (value !== 0 && value !== 1 && value !== '') return {reply: reply_('Meal record already modified.\nContact meal checker.', 'MANUAL_VALUE_PROTECTED', true, identity)};
  let basis;
  try { basis=displayedMealState_(record,config,state); }
  catch (_) { return {reply:reply_('The previous day\'s meal needs review. Please contact the Meal Checker.','PREVIOUS_MEAL_NEEDS_REVIEW',false,identity)}; }
  if (basis.value === desired) return {reply: reply_('Your meal is already ' + (desired ? 'ON' : 'OFF') + '.', desired ? 'ALREADY_ON' : 'ALREADY_OFF', true, identity)};
  return Object.assign(record, {before: value, desired: desired, state: state, basis:basis.revision, config: config});
}
function prepareMealOff_(identity, now, config) { return prepareMealChange_(identity, 0, now, config); }
function commitMealChange_(prepared, now, updateId) {
  now = now || new Date();
  const cal = calendar_(now);
  if (!cal.allowed || cal.target !== prepared.calendar.target) return reply_('This meal request has expired.', 'STALE', false, prepared.identity);
  // Re-read immediately before writing; the shared script lock coordinates bot operations.
  const store = stateStore_(prepared.config);
  const state = memberState_(store, prepared.identity, cal.target);
  const currentRecord = mealRecord_(prepared.identity, now, prepared.config);
  let basis;try{basis=displayedMealState_(currentRecord,prepared.config,state).revision;}catch(_){basis=null;}
  if (currentRecord.sheet.getSheetId() !== prepared.sheet.getSheetId() || currentRecord.row !== prepared.row || prepared.sheet.getRange(prepared.row, 38).getValue() !== 'ON' || prepared.cell.isPartOfMerge() || prepared.cell.getFormula() || prepared.cell.getValue() !== prepared.before || state.revision !== prepared.state.revision || state.status !== 'READY' || basis!==prepared.basis) {
    return reply_('The meal record changed. Please try again or contact meal checker.', 'CHANGED_DURING_REQUEST', true, prepared.identity);
  }
  // A partial write leaves PENDING state. Further actions/defaults fail closed for this member.
  const row = writeMemberState_(store, prepared.identity, prepared.desired, cal.target, now, String(updateId || 'EDITOR'), 'PENDING');
  SpreadsheetApp.flush();
  formatMeal_(prepared.cell).setValue(prepared.desired);
  SpreadsheetApp.flush();
  store.sheet.getRange(row, 7).setValue('READY');
  SpreadsheetApp.flush();
  return reply_('Your meal for ' + prepared.calendar.label + ' has been successfully turned ' + (prepared.desired ? 'ON' : 'OFF') + '. This choice continues for future blank days until you change it.\n\nPlease check the meal sheet:\nhttps://docs.google.com/spreadsheets/d/' + encodeURIComponent(prepared.config.mealId) + '/edit?usp=sharing', prepared.desired ? 'MEAL_ON_SUCCESS' : 'MEAL_OFF_SUCCESS', true, prepared.identity);
}
function commitMealOff_(prepared) { return commitMealChange_(prepared); }
function logSheet_(config) {
  const book = SpreadsheetApp.openById(config.usersId);
  let sheet = book.getSheetByName('BOT_LOG');
  if (!sheet) { sheet = book.insertSheet('BOT_LOG'); sheet.appendRow(LOG_HEADERS); sheet.setFrozenRows(1); }
  const headers = sheet.getRange(1, 1, 1, LOG_HEADERS.length).getDisplayValues()[0];
  if (JSON.stringify(headers) !== JSON.stringify(LOG_HEADERS)) throw new Error('AUDIT_HEADERS_INVALID');
  return sheet;
}
function findEvent_(sheet, updateId) {
  if (sheet.getLastRow() < 2) return null;
  const range = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).createTextFinder(String(updateId)).matchEntireCell(true).findNext();
  return range ? {row: range.getRow(), values: sheet.getRange(range.getRow(), 1, 1, 10).getValues()[0]} : null;
}
function appendEvent_(sheet, updateId, action, result, now, prepared) {
  const id = result.identity || (prepared && prepared.identity) || {};
  sheet.appendRow([now, String(updateId), action, id.batch || '', id.roll || '', prepared ? prepared.calendar.target : '', prepared ? prepared.before : '', prepared ? prepared.desired : '', result.result, 'PENDING']);
  SpreadsheetApp.flush();
  return sheet.getLastRow();
}
function doPost(e) {
  let config;
  try { config = getConfig(); } catch (_) { return ack_(); }
  if (!e || !e.parameter || e.parameter.key !== config.webhookSecret || !e.postData) return ack_();
  let update;
  try { update = JSON.parse(e.postData.contents); } catch (_) { return ack_(); }
  const callback = update.callback_query;
  const msg = callback ? callback.message : update.message;
  if (!Number.isSafeInteger(update.update_id) || !msg || !msg.chat || msg.chat.type !== 'private' || !Number.isSafeInteger(msg.chat.id) || !Number.isFinite(msg.date)) return ack_();
  if (callback ? (!callback.from || callback.from.id !== msg.chat.id || typeof callback.id !== 'string' || !/^(confirm|cancel):[a-zA-Z0-9-]{1,40}$/.test(callback.data || '')) : typeof msg.text !== 'string') return ack_();
  const now = new Date();
  const outboxKey = 'REPLY_' + update.update_id;
  try {
    locked_(function () {
      const log = logSheet_(config);
      const prior = findEvent_(log, update.update_id);
      if (prior) {
        if (prior.values[8] === 'PREPARED') {
          const uncertain = reply_('Your previous request needs confirmation. Please contact meal checker.', 'NEEDS_REVIEW', true);
          log.getRange(prior.row, 9).setValue('NEEDS_REVIEW');
          props_().setProperty(outboxKey, JSON.stringify({chatId: msg.chat.id, reply: uncertain, row: prior.row, expires: now.getTime() + SESSION_MS}));
        }
        return;
      }
      const text = callback ? callback.data : msg.text.trim();
      let result, prepared, action = 'MESSAGE', logRow;
      if (!config.enabled) result = reply_('The bot is temporarily unavailable. Please contact meal checker.', 'DISABLED');
      else if (msg.date * 1000 < config.liveSince || calendar_(new Date(msg.date * 1000)).today !== calendar_(now).today || msg.date * 1000 > now.getTime() + 60000) result = reply_('This request has expired. Please send /start again.', 'STALE');
      else if (/^\/start(?:\s|$)/.test(text)) {
        action = 'START';
        props_().deleteProperty('SESSION_' + msg.chat.id);
        props_().deleteProperty('CONFIRM_' + msg.chat.id);
        result = reply_('Welcome to BECBH Dining Management System\n\nPlease enter your assigned password:', 'PASSWORD_REQUESTED');
      } else if (callback || [MEAL_BUTTON, MEAL_ON_BUTTON, 'Meal Off', 'Meal On'].indexOf(text) !== -1) {
        action = callback ? 'CONFIRMATION' : 'MEAL_REQUEST';
        const session = readTemporary_('SESSION_' + msg.chat.id, now);
        if (!session) result = reply_('Please enter your password to log in. Sessions last 30 minutes.', 'LOGIN_REQUIRED');
        else {
          try {
            const pending = callback ? readTemporary_('CONFIRM_' + msg.chat.id, now) : null;
            if (callback && (!pending || text.split(':')[1] !== pending.nonce || pending.sessionExpires !== session.expires || identityKey_(pending.identity.batch, pending.identity.roll) !== identityKey_(session.identity.batch, session.identity.roll) || pending.target !== calendar_(now).target)) {
              result = reply_('This confirmation has expired. Please request your meal change again.', 'STALE_CONFIRMATION', true, session.identity);
            } else if (callback && text.startsWith('cancel:')) {
              props_().deleteProperty('CONFIRM_' + msg.chat.id);
              result = reply_('Request cancelled. Your meal preference has not changed.', 'CANCELLED', true, session.identity);
            } else {
              const desired = callback ? pending.desired : (text === MEAL_ON_BUTTON || text === 'Meal On' ? 1 : 0);
              action = desired ? 'MEAL_ON' : 'MEAL_OFF';
              prepared = prepareMealChange_(session.identity, desired, now, config);
              if (prepared.reply) { result = prepared.reply; prepared = null; }
              else if (!callback) {
                const confirmation = {nonce: Utilities.getUuid(), identity: session.identity, desired: desired, target: prepared.calendar.target, before: prepared.before, revision: prepared.state.revision, basis:prepared.basis, sessionExpires: session.expires, expires: Math.min(session.expires, now.getTime() + 5 * 60000)};
                props_().setProperty('CONFIRM_' + msg.chat.id, JSON.stringify(confirmation));
                result = reply_('Turn your meal ' + (desired ? 'ON' : 'OFF') + ' for ' + prepared.calendar.label + '?\nThis preference will continue for future blank days. Confirm within 5 minutes and before the daily cutoff.', 'CONFIRM_REQUIRED', false, session.identity);
                result.confirmation = confirmation.nonce;
                prepared = null;
              } else if (prepared.before !== pending.before || prepared.state.revision !== pending.revision || prepared.basis!==pending.basis) {
                result = reply_('The meal record or preference changed. Please request again.', 'CHANGED_DURING_REQUEST', true, session.identity);
                prepared = null;
                props_().deleteProperty('CONFIRM_' + msg.chat.id);
              } else {
                logRow = appendEvent_(log, update.update_id, action, reply_('', 'PREPARED', true, session.identity), now, prepared);
                result = session.expires > Date.now() ? commitMealChange_(prepared, new Date(), update.update_id) : reply_('Your session expired. Please log in again.', 'LOGIN_REQUIRED', false, session.identity);
                log.getRange(logRow, 9).setValue(result.result);
                props_().deleteProperty('CONFIRM_' + msg.chat.id);
              }
            }
          } catch (error) {
            result = reply_(error.message === 'MONTH_MISSING_OR_AMBIGUOUS' ? "Tomorrow's meal sheet is unavailable. Please contact the Meal Checker." : error.message === 'STATE_NEEDS_REVIEW' ? 'Your saved meal preference needs review. Please contact the Meal Checker.' : 'Unable to confirm the meal record. Please contact meal checker.', logRow ? 'NEEDS_REVIEW' : 'MEAL_ERROR', false, session.identity);
            if (logRow) log.getRange(logRow, 9).setValue('NEEDS_REVIEW');
          }
        }
      } else if (text && !text.startsWith('/')) {
        action = 'LOGIN';
        const session = readTemporary_('SESSION_' + msg.chat.id, now);
        result = session ? reply_('Choose the available meal button for tomorrow, or /start for a fresh login.', 'MENU', true, session.identity) : authenticate_(msg.chat.id, text, now, config);
      } else result = reply_('Send /start to log in with your assigned password.', 'HELP');
      if (!logRow) logRow = appendEvent_(log, update.update_id, action, result, now, prepared);
      props_().setProperty(outboxKey, JSON.stringify({chatId: msg.chat.id, reply: result, row: logRow, expires: now.getTime() + SESSION_MS, callbackId: callback ? callback.id : null, messageId: callback ? msg.message_id : null}));
    });
    deliverReply_(outboxKey, config);
  } catch (_) {
    // Never include request text, credentials, URLs, or raw service exceptions in logs.
    console.error('BOT_REQUEST_FAILED');
    throw new Error('BOT_REQUEST_FAILED');
  }
  return ack_();
}
function telegram_(method, payload, config) {
  try {
    const response = UrlFetchApp.fetch('https://api.telegram.org/bot' + config.token + '/' + method, {method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true});
    const body = JSON.parse(response.getContentText());
    if (response.getResponseCode() !== 200 || !body.ok) throw new Error('TELEGRAM_FAILED');
    return body.result;
  } catch (_) { throw new Error('TELEGRAM_FAILED'); }
}
function deliverReply_(key, config) {
  return locked_(function () {
    const pending = readTemporary_(key, new Date());
    if (!pending) return;
    try {
      const now = new Date();
      const markup = replyMarkup_(pending.chatId, pending.reply, now, config);
      const delivered = telegram_('sendMessage', {chat_id: pending.chatId, text: pending.reply.text, reply_markup: markup}, config);
      const session = readTemporary_('SESSION_' + pending.chatId, now);
      if (markup.keyboard || markup.inline_keyboard) {
        // Keep only short-lived routing information so the timer can remove expired controls.
        const key = 'UI_' + pending.chatId;
        const previous = readTemporary_(key, now) || {messages: []};
        if (markup.inline_keyboard && delivered && delivered.message_id) previous.messages.push(delivered.message_id);
        props_().setProperty(key, JSON.stringify({messages: previous.messages.slice(-20), sessionExpires: session ? session.expires : now.getTime(), expires: now.getTime() + 60 * 60000}));
      }
      logSheet_(config).getRange(pending.row, 10).setValue('SENT');
      props_().deleteProperty(key);
    } catch (_) { logSheet_(config).getRange(pending.row, 10).setValue('RETRY_PENDING'); }
    if (pending.callbackId) {
      try { telegram_('answerCallbackQuery', {callback_query_id: pending.callbackId}, config); } catch (_) {}
      try { telegram_('editMessageReplyMarkup', {chat_id: pending.chatId, message_id: pending.messageId, reply_markup: {inline_keyboard: []}}, config); } catch (_) {}
    }
  });
}
function fillCalendar_(now) {
  const local = new Date(now.getTime() + 6 * 3600000);
  const second = local.getUTCHours() * 3600 + local.getUTCMinutes() * 60 + local.getUTCSeconds();
  // Evening prepares day +2, before the next day's student window. Midnight retries retain it.
  const date = calendar_(new Date(now.getTime() + (second < SCHEDULE.retryEnd ? 0 : 86400000)));
  return Object.assign({}, date, {nightly: second >= SCHEDULE.fillStart || second < SCHEDULE.retryEnd,
    phase: second >= SCHEDULE.fillStart && second < SCHEDULE.fillEnd ? 'PRIMARY' :
      (second >= SCHEDULE.fillEnd || second < SCHEDULE.retryEnd ? 'RETRY' : 'CLOSED')});
}
function initializeTomorrow_(now, config, dryRun) {
  return initializeMealDefaults_(now, config, dryRun, dryRun ? calendar_(now) : automaticCalendar_(now, config));
}
function catchupKey_(config) { return 'ADVANCE_CATCHUP_' + config.mealId; }
function automaticCalendar_(now, config) {
  const date=fillCalendar_(now);
  if(date.nightly)return date;
  const raw=props_().getProperty(catchupKey_(config));
  if(!raw)return date;
  let job;try{job=JSON.parse(raw);}catch(_){throw new Error('DEFAULT_RECOVERY_INVALID');}
  const student=calendar_(now),deadline=Date.parse('2026-11-02T09:30:00+06:00');
  // Explicitly authorized release recovery only. It can never become a daily time exception.
  if(job.status==='PENDING'&&job.release===BOT_VERSION&&job.usersId===config.usersId&&
      job.target==='2026-11-03'&&student.today==='2026-11-02'&&student.target===job.target&&
      now.getTime()<deadline) return Object.assign({},student,{nightly:true,phase:'CATCHUP',catchupKey:catchupKey_(config)});
  return date;
}
function initializeMealDefaults_(now, config, dryRun, cal) {
  if (!dryRun && (!config.enabled || !cal.nightly)) return {target: cal.target, count: 0, cells: [], skipped: config.enabled ? 'OUTSIDE_NIGHT_WINDOW' : 'DISABLED'};
  const sheet = monthSheet_(SpreadsheetApp.openById(config.mealId), cal.month);
  const col = dayColumn_(sheet, cal);
  const entries = roster_(sheet);
  const n = sheet.getLastRow();
  const cells = sheet.getRange(1, col, n, 1).getValues();
  const formulas = sheet.getRange(1, col, n, 1).getFormulas();
  const statuses = sheet.getRange(1, 38, n, 1).getValues();
  const store = stateStore_(config);
  const merged = mergedDayRows_(sheet, col, n);
  const candidates = entries.filter(function (r) { return !merged[r.row] && statuses[r.row - 1][0] === 'ON' && cells[r.row - 1][0] === '' && !formulas[r.row - 1][0]; });
  if(!candidates.length)return {target:cal.target,count:0,off:0,cells:[],review:[]};
  const previous = previousMealColumn_(config, cal), review = [];
  const selected = candidates.map(function (r) {
    const state = memberState_(store, r, cal.target);
    if (state.status !== 'READY') throw new Error('STATE_NEEDS_REVIEW');
    const source = previous.members[identityKey_(r.batch, r.roll)];
    if (!source || source.merged || source.formula || typeof source.value !== 'number' || !Number.isFinite(source.value)) {
      review.push({batch:r.batch, roll:r.roll, cell:columnLetter_(col)+r.row, reason:!source?'SOURCE_MEMBER_MISSING':source.merged?'SOURCE_MERGED':source.formula?'SOURCE_FORMULA':source.value===''?'SOURCE_BLANK':'SOURCE_NOT_NUMERIC'});
      return null;
    }
    return Object.assign({}, r, {desired: source.value, sourceRow:source.row});
  }).filter(function(r){return r;});
  if (!dryRun && selected.length) {
    // Abort if a checker changed a candidate during preparation; retry on the next tick.
    const currentValues = sheet.getRange(1, col, n, 1).getValues();
    const currentFormulas = sheet.getRange(1, col, n, 1).getFormulas();
    const currentStatuses = sheet.getRange(1, 38, n, 1).getValues();
    const currentRoster = roster_(sheet);
    const currentMerged = mergedDayRows_(sheet, col, n);
    if (selected.some(function (r) { return currentMerged[r.row] || !currentRoster.some(function (fresh) { return fresh.row === r.row && identityKey_(fresh.batch, fresh.roll) === identityKey_(r.batch, r.roll); }) || currentValues[r.row - 1][0] !== '' || currentFormulas[r.row - 1][0] || currentStatuses[r.row - 1][0] !== 'ON'; })) throw new Error('DEFAULT_CANDIDATE_CHANGED');
    const freshSource = previousMealColumn_(config, cal);
    if (freshSource.sheet.getSheetId() !== previous.sheet.getSheetId() || selected.some(function(r){const source=freshSource.members[identityKey_(r.batch,r.roll)];return !source || source.row!==r.sourceRow || source.merged || source.formula || source.value!==r.desired;})) throw new Error('DEFAULT_SOURCE_CHANGED');
    Array.from(new Set(selected.map(function(r){return r.desired;}))).sort(function(a,b){return a-b;}).forEach(function (value) {
      // Recheck the clock before each bulk write; late trigger runs never bypass the window.
      const writeTime = config.testNow ? privateClock_(config) : new Date();
      if (!config.testNow && !getConfig().enabled) throw new Error('MONTH_DISABLED');
      if (!automaticCalendar_(writeTime, config).nightly || automaticCalendar_(writeTime, config).target !== cal.target) throw new Error('NIGHT_WINDOW_ENDED');
      const ranges = selected.filter(function (r) { return r.desired === value; }).map(function (r) { return columnLetter_(col) + r.row; });
      if (ranges.length) formatMeal_(sheet.getRangeList(ranges)).setValue(value);
    });
    SpreadsheetApp.flush();
    const newcomers=selected.filter(function(r){return !store.members[identityKey_(r.batch,r.roll)];});
    if(newcomers.length){
      const start=store.sheet.getLastRow()+1,known={};newcomers.forEach(function(r){known[knownMemberKey_(config,r)]='1';});
      props_().setProperties(known);
      store.sheet.getRange(start,1,newcomers.length,2).setNumberFormat('@');store.sheet.getRange(start,4,newcomers.length,1).setNumberFormat('@');
      store.sheet.getRange(start,1,newcomers.length,7).setValues(newcomers.map(function(r){return [r.batch,r.roll,r.desired===0?0:1,calendar_(now).target,now.toISOString(),'NEW_MEMBER_COLUMN_COPY','READY'];}));
    }
    logSheet_(config).appendRow([now, 'DEFAULTS_' + now.getTime(), 'DEFAULTS', '', '', cal.target, '', '', 'COPIED_' + selected.length + '_FROM_' + previous.date.target, 'N/A']);
  }
  return {target: cal.target, source:previous.date.target, count: selected.length, off: selected.filter(function (r) { return r.desired === 0; }).length, cells: selected.map(function (r) { return columnLetter_(col) + r.row; }), review:review};
}
function previousMealColumn_(config, target) {
  // Subtract from a validated real date, including month/year and leap-day boundaries.
  const checked=validDate_(target.year,target.monthNumber,target.day);
  if(checked.target!==target.target||checked.month!==target.month)throw new Error('INVALID_CALENDAR_DATE');
  const before=new Date(Date.UTC(checked.year,checked.monthNumber-1,checked.day-1));
  const date=validDate_(before.getUTCFullYear(),before.getUTCMonth()+1,before.getUTCDate());
  const sheet=monthSheet_(SpreadsheetApp.openById(config.mealId),date.month),column=dayColumn_(sheet,date),n=sheet.getLastRow();
  const values=sheet.getRange(1,column,n,1).getValues(),formulas=sheet.getRange(1,column,n,1).getFormulas(),merged=mergedDayRows_(sheet,column,n),members={};
  roster_(sheet).forEach(function(r){members[identityKey_(r.batch,r.roll)]={row:r.row,value:values[r.row-1][0],formula:formulas[r.row-1][0],merged:!!merged[r.row]};});
  return {sheet:sheet,date:date,members:members};
}
function displayedMealState_(record, config, state) {
  const value=record.cell.getValue();
  if(value===0||value===1)return {value:value,revision:JSON.stringify(['TARGET',value])};
  if(value!=='')throw new Error('MEAL_VALUE_PROTECTED');
  const source=previousMealColumn_(config,record.calendar).members[identityKey_(record.identity.batch,record.identity.roll)];
  if(!source||source.merged||source.formula||(source.value!==0&&source.value!==1))throw new Error('PREVIOUS_MEAL_NEEDS_REVIEW');
  return {value:source.value,revision:JSON.stringify(['SOURCE',source.row,source.value])};
}
function columnLetter_(n) { let s = ''; while (n) { n--; s = String.fromCharCode(65 + n % 26) + s; n = Math.floor(n / 26); } return s; }
function formatMeal_(range) { return range.setFontSize(10).setFontWeight('normal').setFontColor('#000000'); }
function mergedDayRows_(sheet, column, count) {
  const rows={};sheet.getRange(1,column,count,1).getMergedRanges().forEach(function(range){for(let r=range.getRow();r<range.getRow()+range.getNumRows();r++)rows[r]=true;});return rows;
}
function safeMaintenanceError_(error) {
  const code = String(error && error.message || '');
  return /^(MONTH_|DAY_|MEAL_|EMPTY_|MISSING_|DUPLICATE_|STATE_|NIGHT_|DEFAULT_|INVALID_CALENDAR)/.test(code) && /^[A-Z_]+$/.test(code) ? code : 'CHECK_MONTH_AND_HEADERS';
}
function previousMonth_(date) {
  return date.monthNumber === 1 ? validDate_(date.year - 1, 12, 1) : validDate_(date.year, date.monthNumber - 1, 1);
}
function monthBuildKey_(config, date) { return 'MONTH_BUILD_' + config.mealId + '_' + date.target.slice(0, 7); }
function monthPreparationCalendar_(now) {
  const current=calendar_(now),year=Number(current.today.slice(0,4)),month=Number(current.today.slice(5,7));
  return validDate_(month===12?year+1:year,month===12?1:month+1,1);
}
function assertNightWrite_(now, config, target) {
  const current = config.testNow ? privateClock_(config) : new Date();
  if (!config.enabled || (!config.testNow && !getConfig().enabled)) throw new Error('MONTH_DISABLED');
  if (!calendar_(now).preparation || !calendar_(current).preparation || monthPreparationCalendar_(current).target !== target) throw new Error('NIGHT_WINDOW_ENDED');
}
function formulaOrValue_(range) {
  const values = range.getValues(), formulas = range.getFormulas();
  return values.map(function (row, i) { return row.map(function (value, j) { return formulas[i][j] ? {formula: formulas[i][j]} : {value: value}; }); });
}
function formatSnapshot_(sheet, n) {
  const backgrounds = sheet.getRange(1, 1, n, 39).getBackgrounds();
  const rules = sheet.getConditionalFormatRules().map(function (rule) {
    const ranges = rule.getRanges();
    // Rendered colours legitimately change when meals become blank. Compare the rules instead.
    ranges.forEach(function (range) {
      const startRow = range.getRow(), startColumn = range.getColumn();
      const endRow = Math.min(n + 1, startRow + range.getNumRows()), endColumn = Math.min(40, startColumn + range.getNumColumns());
      for (let r = startRow; r < endRow; r++) {
        for (let c = startColumn; c < endColumn; c++) backgrounds[r - 1][c - 1] = 'CONDITIONAL';
      }
    });
    const condition = rule.getBooleanCondition(), gradient = rule.getGradientCondition();
    const result = {ranges: ranges.map(function (r) { return r.getA1Notation(); })};
    if (condition) result.condition = [String(condition.getCriteriaType()), condition.getCriteriaValues().map(String), condition.getBackground(), condition.getFontColor(), condition.getBold(), condition.getItalic(), condition.getStrikethrough(), condition.getUnderline()];
    if (gradient) result.gradient = [gradient.getMinColor(), String(gradient.getMinType()), gradient.getMinValue(), gradient.getMidColor(), String(gradient.getMidType()), gradient.getMidValue(), gradient.getMaxColor(), String(gradient.getMaxType()), gradient.getMaxValue()];
    return result;
  });
  return {backgrounds: backgrounds, rules: rules};
}
function structureSnapshot_(sheet) {
  const n = sheet.getLastRow();
  const entries = roster_(sheet), rows = {};
  entries.forEach(function (r) { rows[r.row] = true; });
  const separators = [], indexes = [];
  for (let row = 2; row <= n; row++) if (!rows[row]) indexes.push(row);
  rowRuns_(indexes).forEach(function (run) {
    formulaOrValue_(sheet.getRange(run.start, 1, run.count, 39)).forEach(function (value, i) { separators.push([run.start + i, [value]]); });
  });
  return JSON.stringify({rows: n, maxRows: sheet.getMaxRows(), maxColumns: sheet.getMaxColumns(),
    frozenRows: sheet.getFrozenRows(), frozenColumns: sheet.getFrozenColumns(),
    identity: formulaOrValue_(sheet.getRange(1, 1, n, 3)),
    other: formulaOrValue_(sheet.getRange(1, 35, n, 5)), separators: separators,
    merges: sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).getMergedRanges().map(function (r) { return r.getA1Notation(); }).sort(),
    formats: sheet.getRange(1, 1, n, 39).getNumberFormats(), styling: formatSnapshot_(sheet, n)});
}
function protectionRules_(sheet) {
  const out = [];
  [SpreadsheetApp.ProtectionType.SHEET, SpreadsheetApp.ProtectionType.RANGE].forEach(function (type) {
    sheet.getProtections(type).forEach(function (p) {
      const warning = p.isWarningOnly();
      out.push({type: type === SpreadsheetApp.ProtectionType.SHEET ? 'SHEET' : 'RANGE', range: p.getRange().getA1Notation(),
        description: p.getDescription(), warning: warning,
        editors: warning ? [] : p.getEditors().map(function (u) { return u.getEmail(); }).sort(),
        domain: warning ? false : p.canDomainEdit(),
        exceptions: p.getUnprotectedRanges().map(function (r) { return r.getA1Notation(); }).sort()});
    });
  });
  return out.sort(function (a, b) { return JSON.stringify(a).localeCompare(JSON.stringify(b)); });
}
function assertStructure_(expected, sheet) {
  const before = JSON.parse(expected), after = JSON.parse(structureSnapshot_(sheet));
  const key = Object.keys(before).find(function (k) { return JSON.stringify(before[k]) !== JSON.stringify(after[k]); });
  if (key) {
    // Diagnostic contains only a structure field and row/column indexes, never cell contents.
    let location = '';
    if (Array.isArray(before[key])) {
      const row = before[key].findIndex(function (r, i) { return JSON.stringify(r) !== JSON.stringify(after[key][i]); });
      const col = row >= 0 && Array.isArray(before[key][row]) ? before[key][row].findIndex(function (v, j) { return JSON.stringify(v) !== JSON.stringify((after[key][row] || [])[j]); }) : -1;
      location = ' row=' + (row + 1) + ' column=' + (col + 1);
    }
    console.log('MONTH_STRUCTURE_' + key.toUpperCase() + location);
    throw new Error('MONTH_SOURCE_OR_STAGE_CHANGED');
  }
}
function copyProtectionRules_(source, target) {
  const rules = protectionRules_(source);
  if (JSON.stringify(rules) === JSON.stringify(protectionRules_(target))) return;
  [SpreadsheetApp.ProtectionType.SHEET, SpreadsheetApp.ProtectionType.RANGE].forEach(function (type) {
    target.getProtections(type).forEach(function (p) { p.remove(); });
  });
  rules.forEach(function (rule) {
    const p = rule.type === 'SHEET' ? target.protect() : target.getRange(rule.range).protect();
    p.setDescription(rule.description).setWarningOnly(rule.warning);
    if (rule.type === 'SHEET') p.setUnprotectedRanges(rule.exceptions.map(function (a1) { return target.getRange(a1); }));
    if (!rule.warning) {
      if (rule.editors.length) p.addEditors(rule.editors);
      const unwanted = p.getEditors().filter(function (u) { return rule.editors.indexOf(u.getEmail()) === -1; });
      if (unwanted.length) p.removeEditors(unwanted);
      if (p.canDomainEdit() !== rule.domain) p.setDomainEdit(rule.domain);
    }
  });
  if (JSON.stringify(rules) !== JSON.stringify(protectionRules_(target))) throw new Error('MONTH_PROTECTION_MISMATCH');
}
function validateMonth_(sheet) {
  if (sheet.getMaxColumns() < 39) throw new Error('MEAL_HEADERS_INVALID');
  validateDayHeaders_(sheet);
  const entries = roster_(sheet);
  if (!entries.length) throw new Error('EMPTY_MEAL_SHEET');
  return entries;
}
function ensureTomorrowMonth_(now, config) {
  // Caller holds the same script lock as defaults and confirmed student changes.
  const date = monthPreparationCalendar_(now);
  assertNightWrite_(now, config, date.target);
  const book = SpreadsheetApp.openById(config.mealId), existing = matchingMonths_(book, date.month);
  if (existing.length > 1) throw new Error('MONTH_MISSING_OR_AMBIGUOUS');
  if (existing.length === 1) {
    validateMonth_(existing[0]);
    const saved = props_().getProperty(monthBuildKey_(config, date));
    const published = saved ? JSON.parse(saved) : null;
    if (published && published.phase === 'READY' && published.sheetId === existing[0].getSheetId()) existing[0].showSheet();
    return {month: date.month, created: false, sheet: existing[0]};
  }
  const source = monthSheet_(book, previousMonth_(date).month), entries = validateMonth_(source);
  const sourceSnapshot = structureSnapshot_(source), sourceProtections = JSON.stringify(protectionRules_(source));
  const key = monthBuildKey_(config, date), raw = props_().getProperty(key);
  let job = raw ? JSON.parse(raw) : null;
  if (!job) {
    job = {sourceId: source.getSheetId(), name: '_BECBH_BUILD_' + date.target.slice(0, 7).replace('-', '') + '_' + Utilities.getUuid(), phase: 'NEW'};
    props_().setProperty(key, JSON.stringify(job));
  }
  if (job.sourceId !== source.getSheetId() || !/^_BECBH_BUILD_\d{6}_/.test(job.name)) throw new Error('MONTH_BUILD_CONFLICT');
  let stage = book.getSheetByName(job.name);
  if (job.sheetId && (!stage || stage.getSheetId() !== job.sheetId)) throw new Error('MONTH_BUILD_CONFLICT');
  assertNightWrite_(now, config, date.target);
  if (!stage) stage = book.insertSheet(job.name, {template: source});
  job.sheetId = stage.getSheetId(); job.phase = 'PREPARING'; props_().setProperty(key, JSON.stringify(job));
  stage.hideSheet();
  // Before clearing, ensure this recorded unfinished copy still has the expected non-meal structure.
  assertStructure_(sourceSnapshot, stage);
  assertNightWrite_(now, config, date.target);
  // Structural initialization exception: clear all 31 day cells only on copied member rows.
  const ranges = entries.map(function (r) { return 'D' + r.row + ':AH' + r.row; });
  stage.getRangeList(ranges).clearContent();
  stage.getRange(1, 4, 1, 31).setValues([Array.from({length: 31}, function (_, i) { return i + 1; })]);
  copyProtectionRules_(source, stage);
  SpreadsheetApp.flush();
  validateMonth_(stage);
  // This blank-grid read belongs only to preparation, never ordinary meal processing.
  const values = stage.getRange(1, 4, stage.getLastRow(), 31).getValues();
  const formulas = stage.getRange(1, 4, stage.getLastRow(), 31).getFormulas();
  if (entries.some(function (r) { return values[r.row - 1].some(function (v) { return v !== ''; }) || formulas[r.row - 1].some(Boolean); })) throw new Error('MONTH_GRID_NOT_EMPTY');
  assertStructure_(sourceSnapshot, stage);
  assertStructure_(sourceSnapshot, source);
  if (JSON.stringify(protectionRules_(source)) !== sourceProtections || JSON.stringify(protectionRules_(stage)) !== sourceProtections) throw new Error('MONTH_PROTECTION_MISMATCH');
  assertNightWrite_(now, config, date.target);
  if (matchingMonths_(book, date.month).length) throw new Error('MONTH_BUILD_CONFLICT');
  // Ready is saved first: a crash after rename will reuse the published tab without clearing it.
  job.phase = 'READY'; props_().setProperty(key, JSON.stringify(job));
  stage.setName(date.month);
  stage.showSheet();
  logSheet_(config).appendRow([now, 'MONTH_' + stage.getSheetId(), 'MONTH_CREATED', '', '', date.target.slice(0, 7) + '-01', '', '', 'READY', 'N/A']);
  return {month: date.month, created: true, sheet: stage};
}
function monthlyPreview_(config, month) {
  const date = monthDate_(month), book = SpreadsheetApp.openById(config.mealId);
  const report = {month: month, days: date.daysInMonth, source: previousMonth_(date).month, exists: false, roster: 0, problems: []};
  try {
    const matches = matchingMonths_(book, month);
    if (matches.length > 1) throw new Error('MONTH_MISSING_OR_AMBIGUOUS');
    report.exists = matches.length === 1;
    const sheet = matches[0] || monthSheet_(book, report.source);
    const entries = validateMonth_(sheet);
    report.roster = entries.length;
    const accounts = users_(config), identities = {}, passwords = {};
    accounts.forEach(function (u) {
      const key = identityKey_(u.batch, u.roll);
      if (identities[key] || passwords[u.password]) throw new Error('DUPLICATE_ACCOUNT');
      identities[key] = true; passwords[u.password] = true;
      if (!entries.some(function (r) { return identityKey_(r.batch, r.roll) === key; })) throw new Error('MISSING_MEMBER');
    });
    report.accounts = accounts.length;
    report.status = report.exists ? 'EXISTING_TAB_PRESERVED' : 'READY_TO_PREPARE';
  } catch (error) { report.problems.push(safeMaintenanceError_(error)); report.status = 'NEEDS_REVIEW'; }
  return report;
}
function previewNextMonth() {
  const today = calendar_(new Date()).today;
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  const next = validDate_(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1);
  const report = monthlyPreview_(getConfig(), next.month);
  console.log(JSON.stringify(report));
  return report;
}
function previewAutomaticFill() {
  // Editor-only and read-only: no fills, new tabs, state resets or setting changes.
  const config = getConfig(), now = new Date(), date = automaticCalendar_(now, config);
  const plan = initializeMealDefaults_(now, config, true, date);
  const report = {version: BOT_VERSION, enabled: config.enabled, checkedAt: now.toISOString(),
    localDate: calendar_(now).today, automaticTarget: date.target, inFillWindow: date.nightly,
    phase: date.phase, source:plan.source || null, eligibleBlanks: plan.count, off: plan.off, review:plan.review || [],
    lastFill: props_().getProperty('LAST_AUTOMATIC_FILL'), error: props_().getProperty('MAINTENANCE_ERROR')};
  console.log(JSON.stringify(report)); return report;
}
function maintenance() {
  let failure = null, entered = false;
  const config = getConfig();
  try {
    locked_(function () {
      entered = true;
      const now = new Date(), current = getConfig();
      // Telegram cleanup failures must never starve a meal fill.
      const fillNow = new Date(), date = automaticCalendar_(fillNow, current);
      let jobError = null;
      if (current.enabled && date.nightly) {
        try {
        const result = initializeTomorrow_(fillNow, current, false);
        const report = {version: BOT_VERSION, at: fillNow.toISOString(), target: result.target, phase: date.phase,
          source:result.source || null, filled: result.count, off: result.off || 0, review:(result.review||[]).length, status: (result.review||[]).length?'NEEDS_REVIEW':'COMPLETE'};
        props_().setProperty('LAST_AUTOMATIC_FILL', JSON.stringify(report));
        console.log(JSON.stringify({automaticFill: report}));
        if(date.catchupKey){const job=JSON.parse(props_().getProperty(date.catchupKey));job.status='COMPLETE';job.completedAt=new Date().toISOString();job.filled=result.count;props_().setProperty(date.catchupKey,JSON.stringify(job));}
        } catch (error) { jobError = error; }
      }
      // A slow month-copy operation must not delay the previous evening's remaining blanks.
      // Still attempt preparation if filling failed because the target month is missing.
      if (current.enabled && calendar_(new Date()).preparation) {
        try { ensureTomorrowMonth_(new Date(), current); } catch (error) { if (!jobError) jobError = error; }
      }
      if (jobError) throw jobError;
      if (current.enabled && (calendar_(now).preparation || date.nightly)) props_().deleteProperty('MAINTENANCE_ERROR');
    });
  } catch (error) {
    failure = entered ? safeMaintenanceError_(error) : 'LOCK_BUSY';
    props_().setProperty('MAINTENANCE_ERROR', new Date().toISOString() + ' ' + failure);
    console.error('MAINTENANCE_FAILED_' + failure);
  }
  try {
    locked_(function () {
      const now = new Date(), all = props_().getProperties();
      cleanButtons_(now, config);
      Object.keys(all).filter(function (k) { return /^(SESSION_|AUTH_|REPLY_|CONFIRM_)/.test(k); }).forEach(function (k) { readTemporary_(k, now); });
    });
    Object.keys(props_().getProperties()).filter(function (k) { return k.startsWith('REPLY_'); }).slice(0, 20).forEach(function (k) { deliverReply_(k, config); });
  } catch (_) { console.error('MAINTENANCE_CLEANUP_FAILED'); }
  // A failed fill must be visible as Failed in Apps Script, not Completed.
  if (failure) throw new Error('MAINTENANCE_FAILED_' + failure);
}
function verifySetup() {
  const config = getConfig();
  const cal = calendar_(new Date());
  const roster = roster_(monthSheet_(SpreadsheetApp.openById(config.mealId), cal.month));
  const users = users_(config);
  const state = stateStore_(config);
  roster.forEach(function (r) { if (memberState_(state, r, cal.target).status !== 'READY') throw new Error('STATE_NEEDS_REVIEW'); });
  const passwords = {}, identities = {};
  users.forEach(function (u) {
    if (passwords[u.password]) throw new Error('DUPLICATE_PASSWORD');
    passwords[u.password] = true;
    const key = identityKey_(u.batch, u.roll);
    if (identities[key]) throw new Error('DUPLICATE_USER_IDENTITY');
    identities[key] = true;
    if (roster.filter(function (r) { return identityKey_(r.batch, r.roll) === identityKey_(u.batch, u.roll); }).length !== 1) throw new Error('UNMAPPED_USER');
  });
  const report = {version: BOT_VERSION, enabled: config.enabled, accounts: users.length, roster: roster.length, defaults: initializeTomorrow_(new Date(), config, true)};
  console.log(JSON.stringify(report));
  return report;
}
function installMaintenanceTrigger() {
  const matches = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'maintenance'; });
  matches.slice(1).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  if (!matches.length) ScriptApp.newTrigger('maintenance').timeBased().everyMinutes(5).create();
  console.log('Exactly one maintenance trigger configured.');
}
function enableProduction() {
  if (props_().getProperty('CALENDAR_TESTED') !== BOT_VERSION) throw new Error('PRIVATE_CALENDAR_TESTS_REQUIRED');
  if (props_().getProperty('SCHEDULE_TESTED') !== BOT_VERSION) throw new Error('PRIVATE_SCHEDULE_TESTS_REQUIRED');
  locked_(function () {
    verifySetup();
    props_().setProperties({LIVE_SINCE: String(Date.now()), BOT_ENABLED: 'true'});
  });
  installMaintenanceTrigger();
  maintenance();
  setWebhook();
  console.log('Production enabled.');
}
function disableProduction() { props_().setProperty('BOT_ENABLED', 'false'); console.log('Meal writes disabled.'); }
function setWebhook() {
  const c = getConfig();
  telegram_('setWebhook', {url: c.webappUrl + '?key=' + encodeURIComponent(c.webhookSecret), max_connections: 1, allowed_updates: ['message', 'callback_query'], drop_pending_updates: false}, c);
  console.log('Webhook registered.');
}
function checkWebhook() {
  const c = getConfig();
  const bot = telegram_('getMe', {}, c);
  const info = telegram_('getWebhookInfo', {}, c);
  console.log(JSON.stringify({bot: bot.username, registered: !!info.url, pending: info.pending_update_count, lastErrorDate: info.last_error_date || null, lastError: info.last_error_message || null, maxConnections: info.max_connections}));
}

function stateStore_(config, create) {
  const book = SpreadsheetApp.openById(config.usersId);
  let sheet = book.getSheetByName('BOT_STATE');
  if (!sheet && create) { sheet = book.insertSheet('BOT_STATE'); sheet.appendRow(STATE_HEADERS); sheet.setFrozenRows(1); }
  if (!sheet) throw new Error('STATE_MIGRATION_REQUIRED');
  const values = sheet.getRange(1, 1, sheet.getLastRow(), STATE_HEADERS.length).getValues();
  if (JSON.stringify(values[0]) !== JSON.stringify(STATE_HEADERS)) throw new Error('STATE_HEADERS_INVALID');
  const members = {};
  values.slice(1).forEach(function (r, i) {
    if (r.every(function (v) { return v === ''; })) return;
    const key = identityKey_(r[0], r[1]);
    if (!str_(r[0]) || !str_(r[1]) || members[key] || (r[2] !== 0 && r[2] !== 1) || !/^\d{4}-\d{2}-\d{2}$/.test(String(r[3])) || ['READY', 'PENDING'].indexOf(r[6]) === -1) throw new Error('STATE_RECORD_INVALID');
    members[key] = {row: i + 2, state: r[2], effective: r[3], status: r[6], revision: JSON.stringify([r[2], String(r[3]), String(r[4]), String(r[5]), r[6]])};
  });
  return {sheet: sheet, members: members, config: config};
}
function privateClock_(config) {
  assertPrivateTestConfig_(config);
  return new Date(config.testNow);
}
function memberState_(store, identity, target) {
  const existing = store.members[identityKey_(identity.batch, identity.roll)];
  if (!existing && props_().getProperty(knownMemberKey_(store.config, identity))) throw new Error('STATE_NEEDS_REVIEW');
  const state = existing || {state: 1, effective: target, status: 'READY', revision: 'NEW_MEMBER'};
  if (state.effective > target) throw new Error('STATE_DATE_IN_FUTURE');
  return state;
}
function writeMemberState_(store, identity, value, target, now, updateId, status) {
  const old = store.members[identityKey_(identity.batch, identity.roll)];
  const row = old ? old.row : store.sheet.getLastRow() + 1;
  // Force text for text rolls and ISO dates; spreadsheet auto-conversion must not change identity.
  store.sheet.getRange(row, 1, 1, 2).setNumberFormat('@');
  store.sheet.getRange(row, 4).setNumberFormat('@');
  store.sheet.getRange(row, 1, 1, 7).setValues([[identity.batch, identity.roll, value, target, now.toISOString(), String(updateId), status]]);
  props_().setProperty(knownMemberKey_(store.config, identity), '1');
  return row;
}
function knownMemberKey_(config, identity) {
  // Encoding is reversible but contains no password or Telegram ID. One small key per member avoids the per-property size limit.
  return 'KNOWN_' + encodeURIComponent(config.usersId) + '_' + encodeURIComponent(identityKey_(identity.batch, identity.roll));
}
function replyMarkup_(chatId, reply, now, config) {
  const none = {remove_keyboard: true};
  const session = readTemporary_('SESSION_' + chatId, now);
  if (!config.enabled || !session || !calendar_(now).allowed || !reply.identity || identityKey_(reply.identity.batch, reply.identity.roll) !== identityKey_(session.identity.batch, session.identity.roll)) return none;
  try {
    const record = mealRecord_(session.identity, now, config);
    if (record.sheet.getRange(record.row, 38).getValue() !== 'ON' || record.cell.isPartOfMerge() || record.cell.getFormula() || [0, 1, ''].indexOf(record.cell.getValue()) === -1) return none;
    const state = memberState_(stateStore_(config), session.identity, record.calendar.target);
    if (state.status !== 'READY') return none;
    if (reply.confirmation) {
      const pending = readTemporary_('CONFIRM_' + chatId, now);
      if (!pending || pending.nonce !== reply.confirmation || pending.target !== record.calendar.target || pending.revision !== state.revision) return none;
      return {inline_keyboard: [[{text: '✅ Confirm ' + (pending.desired ? 'ON' : 'OFF'), callback_data: 'confirm:' + pending.nonce}, {text: 'Cancel', callback_data: 'cancel:' + pending.nonce}]]};
    }
    const current=displayedMealState_(record,config,state);
    return reply.keyboard ? {keyboard: [[current.value ? MEAL_BUTTON : MEAL_ON_BUTTON]], resize_keyboard: true, one_time_keyboard: true} : none;
  } catch (_) { return none; }
}
function cleanButtons_(now, config) {
  Object.keys(props_().getProperties()).filter(function (k) { return k.startsWith('UI_'); }).forEach(function (key) {
    const ui = readTemporary_(key, now);
    if (!ui) return;
    if (config.enabled && calendar_(now).allowed && ui.sessionExpires > now.getTime()) return;
    const chat = Number(key.slice(3));
    try {
      telegram_('sendMessage', {chat_id: chat, text: 'Meal buttons have expired. Send /start ' + CHANGE_HOURS + ' to log in again.', reply_markup: {remove_keyboard: true}}, config);
      ui.messages.forEach(function (id) { try { telegram_('editMessageReplyMarkup', {chat_id: chat, message_id: id, reply_markup: {inline_keyboard: []}}, config); } catch (_) {} });
      props_().deleteProperty(key);
    } catch (_) { /* Retry at the next maintenance tick; requests are already rejected server-side. */ }
  });
}
