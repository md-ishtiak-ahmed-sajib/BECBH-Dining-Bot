# Technical system reference

For maintainers. Everyday tasks are in the [handbook](../HANDBOOK.md). For tests, deployment, privacy, and repairs use [MAINTENANCE](MAINTENANCE.md).

**Contents:** [Purpose](#purpose-and-capabilities) · [Rules](#rules) · [Architecture](#architecture) · [Records](#records) · [Connections](#connections) · [Messages](#student-messages)

## Purpose and capabilities

Members choose tomorrow's meal through a private Telegram chat. The checker manages accounts, rosters, AL permission, and dated corrections. The administrator maintains Apps Script, its timer, connection, tests, and access.

The bot provides password-only login, confirmed ON/OFF changes, continuing preferences, evening blank filling, automatic monthly preparation, real-calendar validation, private audit records, duplicate-update protection, and reply retries. Batch plus text roll identifies members, including staff and repeated short rolls in different batches. Anyone with the meal-sheet link may view meals; credentials remain private.

Adding members or a yearly batch does not require new code. The bot does not register Telegram accounts, take payments, settle fines, decide eligibility, or replace the checker. A successful request changes only an eligible tomorrow cell, preserves protected records, and reports the date and result. Google and Telegram availability still apply.

## Rules

The single current rules and exact reply reference is [RULES](../RULES.md). Changing rules requires an agreed code change and tests.

### Login

- Private Telegram chats only. Passwords are matched against `BOT_USERS!Main`.
- A password must select exactly one account. Duplicate passwords are rejected.
- Login lasts exactly 30 minutes from acceptance. It does not extend on use.
- `/start` begins a fresh login but does not reset failed-password limits.
- Five failed attempts within a 15-minute window block more login attempts in that chat until the window expires.
- The same password may be used from different Telegram accounts at the same time.
- Column D is ignored completely. There is no Telegram-ID verification or account binding.
- After a successful login, the welcome uses the name in the current monthly meal roster, matched by batch and text roll. If that name cannot be resolved uniquely, the bot gives a general welcome and still permits the password login; it never guesses a name.
- The same matched row supplies welcome food labels: AM 1 = Egg, 0 = Fish; AN 1 = Mutton, 0 = Beef. Numeric and text 0/1 are accepted. Other or blank values show “not set.” Login only reads these choices; it does not change them.

### Which meal changes

- All dates use **Asia/Dhaka**, Bangladesh time.
- A student changes **tomorrow only**, from **10:00:00 through 22:00:00**. At 22:00:01 requests are closed.
- Both the request and confirmation must be processed within that window. Send early.
- Monthly structural preparation starts on the penultimate day, with last-day recovery, from 01:00 to before 04:00 and does not fill meals. Tomorrow's dated 1 shows **Meal Off**; dated 0 shows **Meal On**. A blank target uses the immediately preceding date's numeric 0/1. A confirmation names the full target date and expires after five minutes or when the login ends, whichever comes first.
- The student may reverse a choice on the same day before the cutoff. The latest successful confirmation wins.
- Select exactly one monthly tab, matching day header, and batch/roll record. Never identify someone by their row number alone.
- AL must be exactly `ON`. Otherwise show: “You are not authorized to change your meal status. Please contact the Meal Checker.”

| Tomorrow's cell | Confirmed action |
| --- | --- |
| Truly blank, numeric 0, or numeric 1 | May write the chosen numeric 0 or 1 |
| Formula, even if it displays blank, 0, or 1 | Protected; no write |
| Fraction, other number, text, or merged meal cell | Protected; no write |

### Continuing preference and evening update

The immediately preceding real meal date is authoritative for automatic copying. `previousMealColumn_` validates that date, resolves its monthly tab, reads only its valid day column, and matches batch plus text roll. Numeric values, including 2 and fractions, are copied as values. Blank, text, formula, merged or missing source records are reported for review without fallback to BOT_STATE. Manual numeric source edits therefore propagate at the next scheduled fill.

The existing five-minute timer fills **the day after tomorrow's** eligible blank cells only from **22:30:00 up to, but not including, 23:00:00**. Remaining eligible blanks retry until before **02:00:00**. Before midnight the target is day +2; after midnight it is tomorrow, the same date selected the previous evening. At 02:00:00 all automatic filling stops. Source 0 fills 0; source 1 fills 1; other finite numeric values copy unchanged. It does not prefill every future month. AL must still be ON. Existing target entries remain unchanged. The source row identity, value, formula and merge state are rechecked before writing.

Bot-written numeric meal cells use size 10, non-bold, dark text without changing backgrounds, borders, or validation. New members need an explicit first numeric source meal. BOT_STATE retains a binary tracking record for safe transactions; it no longer overrides dated cell values. Nonbinary first copies use 1 only as a tracking placeholder, never as the copied meal. The original seeding procedure is retained in the archived migration instructions.

The bot never changes AL in an existing tab, historical meals, separator rows, or totals. During new-month setup only, it copies AL exactly and empties all 31 member day cells, including copied daily formulas. Normal operations preserve formulas. A script lock coordinates bot operations, but cannot lock out a human editing Sheets. Cells and identities are checked again before writes.

Buttons are removed from new replies outside the window. The timer also removes expired controls. Telegram delivery and Google's timer can delay visible removal; every request is rejected by the server outside the window even if an old button remains on screen.

### Failure handling

Missing or ambiguous records cause rejection, not a guessed write. Messages from before activation, from another Bangladesh date, or implausibly in the future are expired. Edited and group messages are ignored.

Completed update IDs are recorded privately to avoid repeating a write. If a write's outcome is uncertain after an interruption, it requires manual review. A reply failure does not undo a successful meal cancellation.

`BOT_ENABLED=false` stops new automatic meal writes when executions read that setting. An in-progress execution may finish. Logs and temporary reply handling remain available.

## Architecture

The bot uses Telegram for messages, Apps Script for decisions, and Google Sheets for records. There is no separate server to leave running on your computer.

```mermaid
flowchart TD
    Member[Member's private Telegram chat] --> Telegram[Telegram Bot API]
    Telegram -->|Webhook: incoming message| Script[Google Apps Script]
    Script -->|Read password and batch/roll| Users[Private BOT_USERS workbook]
    Script -->|Read status; write eligible meal cell| Meals[Meal workbook]
    Script -->|Save result| Log[Private BOT_LOG tab]
    Script -->|Send reply| Telegram
    Timer[Five-minute timer] --> Script
    Script --> State[Private settings and temporary sessions]
    Viewer[Anyone with meal link] -->|View only| Meals
```

### One request

1. Telegram forwards a message to the published web app. A separate secret in the URL identifies the configured connection.
2. The program checks the secret and the message shape before processing it. It accepts private text messages and private confirmation-button callbacks.
3. It checks whether that update was already handled, whether the bot is enabled, and whether the message is still current.
4. A password creates a temporary batch/roll session. A Meal On/Off request checks that session, the dated cell, the private transaction record, and the dining rules, then asks for confirmation.
5. Confirmation rechecks the session, date, deadline, AL, cell, and saved preference. The bot records PREPARED, marks the preference PENDING, writes tomorrow's 0 or 1, then marks the preference READY and records success.
6. It sends the reply. If delivery fails, the meal result stays recorded and the reply may retry.

### Background work

`maintenance` expires temporary state and retries replies. Under the shared lock it prepares the next monthly tab on the penultimate day, with last-day retries, from 01:00 to before 04:00. Separately, it starts filling day +2 from 22:30 to before 23:00. Retries continue until before 02:00; after midnight that same target is tomorrow. Filling runs before Telegram cleanup. A successful zero-candidate check is recorded too; source review counts appear as NEEDS_REVIEW in LAST_AUTOMATIC_FILL and detailed reasons in previewAutomaticFill; a failed fill sets a sanitized private error and appears as Failed in execution history. Configuration and saved choices are preserved. A missing month or header records `MAINTENANCE_ERROR` instead of writing to a guessed place.

### Safe month preparation

A validated date describes the selected student or automatic target, its real month length, and its fixed D:AH column. Roster reads use A:C and AL; only heading rows are scanned separately. Meal operations never scan invalid-day member cells.

The bot copies the immediately preceding month to a temporary name without a month token. It clears all 31 daily cells only for members in that unpublished copy, preserves AL and other formulas, verifies structure and protections, and publishes MM/YYYY last. Private MONTH_BUILD records identify owned work for retries. A ready tab is reused without clearing; missing/ambiguous sources stop safely. No historical backfill occurs.

### Code layout

- `Code.gs`: message handling, login, meal rules, defaults, logs, and operator functions.
- `Config.gs`: reads Script Properties; contains no credentials.
- `Setup.gs`: one-time September and continuing-preference migration tools, plus the guarded private-copy test runner. The repeatable runner does not call migration or enable functions.
- `appsscript.json`: Apps Script runtime, Bangladesh timezone, and web-app execution/access settings.

The public webhook uses a saved deployment version. The editor and time trigger use the latest saved source. Editing code is therefore not the same as publishing a new webhook version. Pause writes during a code upgrade so the timer and webhook cannot apply different versions of the meal rules.



## Records

“Database” means the place where the bot keeps its records. This project uses Google Sheets and private Apps Script settings, not a separate database server.

### Meal workbook

Use the workbook configured through MEAL_SHEET_ID. Each month has one tab containing its `MM/YYYY`, such as `01/2027`. Historical tabs remain as records.

Other tabs named `Expense` and `Cost` are ignored by monthly selection, preparation, and meal writes. The bot copies only the previous monthly meal tab; it does not copy or reset these financial tabs. Keep their names free of month tokens such as `10/2026`: a name like `Cost 10/2026` also matches that month and can block processing. Their financial calculations remain the checker's responsibility.

| Column | Required label or purpose |
| --- | --- |
| A | S.L — nonempty serial number for a member |
| B | `ROLL` — text identifier; preserve leading zeros |
| C | NAME — member name, required for a roster row |
| D:AH | Fixed day headers 1–31 in order; nonexistent calendar days stay inactive |
| AI:AK | Existing Total ON, Total OFF, and PAYABLE columns |
| AL | Header `Status`; exact value `ON` permits bot changes |
| AM | Egg/Fish choice: 1 = Egg, 0 = Fish |
| AN | Mutton/Beef choice: 1 = Mutton, 0 = Beef |

A batch heading row has empty A and B and a label such as `BATCH 09` or `Sir & Staff`. Member rows below it belong to that batch until another heading appears. Heading recognition supports `BATCH` followed by digits and the staff heading. Use the established exact spelling consistently; the final batch/roll comparison is case-sensitive.

The bot identifies a member by **batch + roll**, not by row number or serial alone. Both must be unique together within the monthly roster. Move whole rows within the correct section. New members may be added beyond the launch count.

A new monthly copy clears member D:AH values and formulas once before publication. AL and formulas outside that grid are copied unchanged. Ordinary processing never reads or writes invalid-day meal cells.

### Private BOT_USERS workbook

The live account tab is named exactly `Main`.

| Column | Header | Meaning |
| --- | --- | --- |
| A | `S.L` | Serial number; keep consistent with the meal list for easier checking |
| B | `ROLL` | Text roll matching the meal roster |
| C | `PASSWORD` | Unique assigned password, stored as plain text |
| D | Any label or blank | Unused; the bot neither validates nor writes it |
| E | `BATCH` | Exact batch heading used for the member |

Only A, B, C, and E headers are required. A normal account row needs all four fields. Blank separator rows are ignored; do not leave partly completed member rows. Passwords are trimmed at their ends and compared case-sensitively. Do not use leading/trailing spaces as part of a password.

The program reads this workbook directly, not an imported copy. Never put credentials in the public meal workbook, even in a hidden tab. Archived accounts should be kept privately outside the active `Main` list.

### Private BOT_LOG

This tab is inside BOT_USERS. It records `TIME`, `UPDATE_ID`, `ACTION`, `BATCH`, `ROLL`, `TARGET_DATE`, `BEFORE`, `AFTER`, `RESULT`, and `DELIVERY`.

- `RESULT` describes the operation, such as `MEAL_OFF_SUCCESS`, `MEAL_ON_SUCCESS`, `CONFIRM_REQUIRED`, `ALREADY_OFF`, `STALE`, or `LOGIN_REQUIRED`.
- `DELIVERY` describes the reply: `SENT`, `RETRY_PENDING`, or `N/A` for defaults.
- A cancellation starts as `PREPARED`. Its before/after columns show the intended operation; use RESULT and the actual cell to determine whether it completed. A changed record or failed write must not be mistaken for success.
- Default initialization records the target date and number filled. It does not store each cell address in BOT_LOG. A launch preview may separately save an exact address list.
- Passwords, bot tokens, full messages, and Telegram chat IDs are not stored here.

Do not clear BOT_LOG as routine cleanup: its update IDs also prevent repeated processing. Keep full private backups. If log size causes slow operation, arrange a tested technical archival change that preserves duplicate protection.

### Script Properties

These are private settings in Apps Script → Project Settings. The [configuration example](../../.env.example) shows names and placeholders only; Apps Script does not read that file.

| Property | Purpose |
| --- | --- |
| `BOT_TOKEN` | Telegram credential; secret |
| `MEAL_SHEET_ID`, `USERS_SHEET_ID` | Existing production workbook IDs |
| `TIMEZONE` | Must be `Asia/Dhaka` |
| `WEBAPP_URL` | Existing deployed web-app URL ending in `/exec` |
| `WEBHOOK_SECRET` | Separate secret used to check incoming requests |
| `BOT_ENABLED` | Text `true` or `false`; controls meal writes |
| `LIVE_SINCE` | Activation time in milliseconds since 1 January 1970; set by enableProduction |
| `BACKUP_MEAL`, `BACKUP_USERS` | Original private backup IDs; not automatically refreshed |
| `TEST_MEAL`, `TEST_USERS` | Private test-copy IDs |
| `INTEGRATION_TESTS_PASSED` | Original setup's tested release marker |
| `CONTINUATION_TESTED` | Release marker set only after private-copy integration passes |
| `CONTINUATION_BACKUP_MEAL`, `CONTINUATION_BACKUP_USERS` | Private pre-upgrade workbook copies; not annual reset tools |
| `CALENDAR_BACKUP_MEAL`, `CALENDAR_BACKUP_USERS` | Private pre-calendar-upgrade backups; not monthly resets |
| `CALENDAR_TESTED` | Calendar release marker after all private tests pass |
| `MONTH_BUILD_...` | Private source/staging IDs and preparation phase for safe retry; no credentials or chat IDs |
| `KNOWN_...` | Private enrolled-member markers, scoped to the account workbook; missing state for known members stops writes |
| `SCHEDULE_TESTED`, `SCHEDULE_CORE_TESTED`, `SCHEDULE_CALENDAR_0` to `_3` | Current release validation markers; not credentials |
| `CHECKER_PREFERENCE`, `CHECKER_PREVIEW` | Temporary administrator input and reviewed fingerprint for a preference-only change |
| `SCHEDULE_BACKUP_MEAL`, `SCHEDULE_BACKUP_USERS` | Private copies made before the November schedule and state repair |
| `IDENTITY_TESTED`, `IDENTITY_REPAIR_BACKUP_USERS`, `IDENTITY_REPAIR_...` | Private identity-test marker, backup, and resumable identity-transfer records; no passwords or Telegram IDs |
| `MAINTENANCE_ERROR` | Last maintenance problem marker, cleared after a successful initialization check |

Temporary property names begin with `SESSION_`, `AUTH_`, `REPLY_`, `CONFIRM_`, or `UI_`. They hold login identity/expiry, failed-attempt counts, pending replies, five-minute confirmations, or short-lived button cleanup information. Chat IDs are used only in this temporary state for routing and sessions. Expired data is removed when read or during maintenance, not at an exact deletion instant. Cleanup must never delete all properties.

### Private BOT_STATE: transaction and enrollment records

This tab is inside the private BOT_USERS workbook, never in the public meal sheet.

| Column | Meaning |
| --- | --- |
| BATCH, ROLL | The same exact member identity as the two rosters |
| STATE | Numeric 0 for OFF, 1 for ON |
| EFFECTIVE_DATE | First target date for this saved preference, as YYYY-MM-DD text |
| UPDATED_AT | Time the preference was saved |
| UPDATE_ID | Telegram update reference, or a migration marker; not a chat ID |
| STATUS | READY means usable; PENDING means an interrupted operation needs review |

A genuinely new member needs a numeric source meal before automatic copying. The binary STATE field tracks the last bot confirmation or enrollment baseline; dated meal values control copying and button state. A private KNOWN_ marker records enrolled identities. If a known member's BOT_STATE row is missing, changes and defaults stop for review; they never silently reset that member to ON. Successful changes create or update the row. Duplicate or malformed state rows cause rejection. Keep leading zeros in rolls. Do not clear this tab during yearly handover or session cleanup.

PENDING prevents another automatic or student write based on an uncertain preference. The technical administrator must compare the audit record, target meal cell, and saved preference before correcting it. Never simply replay the request or restore an old meal workbook.

## Connections

An API is a way for programs to talk to each other. Members do not need to use this page; they use Telegram. This is a technical reference in plain language.

### Incoming web requests

| Request | Behavior |
| --- | --- |
| GET to the deployed `/exec` URL | Returns an HTML health page containing `BECBH Bot Running` |
| POST to `/exec?key=WEBHOOK_SECRET` | Checks the secret, then processes a supported Telegram update |
| Missing/wrong secret, malformed data, unsupported message | Returns a harmless HTML acknowledgment without processing the message |

`WEBHOOK_SECRET` above is a placeholder. Never publish the real secret-bearing URL. The secret is checked through `e.parameter.key`, not Telegram's optional secret-token HTTP header.

Supported input has a numeric safe-integer `update_id`, a `message` with a private `chat`, safe-integer `chat.id`, numeric `date` in Unix seconds, and string `text`. Confirmation callbacks use `callback_query`, a private message, and short `confirm:<nonce>` or `cancel:<nonce>` data. The nonce is a random one-use reference stored temporarily, not a password. Edited messages and group chats are ignored. Send JSON as the POST body.

A harmless acknowledgment uses `HtmlService`, rather than redirecting `ContentService`. HTTP 200 confirms transport acknowledgment, not that a password or cancellation was accepted. Check the reply and audit result too. An unexpected internal processing failure is surfaced as the sanitized error `BOT_REQUEST_FAILED`.

### Telegram calls made by Apps Script

| Method | Purpose |
| --- | --- |
| `sendMessage` | Send the reply and show/remove the state-dependent meal keyboard or confirmation buttons |
| `answerCallbackQuery` | Acknowledge a confirmation tap |
| `editMessageReplyMarkup` | Remove used or expired confirmation buttons |
| `getMe` | Check the configured bot identity |
| `getWebhookInfo` | Read connection status, pending updates, and delivery errors |
| `setWebhook` | Register the deployed URL with the independent query secret |

Registration uses `max_connections: 1`, `allowed_updates: ['message', 'callback_query']`, and `drop_pending_updates: false`. Old queued messages are checked against activation time before acting. Pending updates and errors should be assessed after fresh messages, not from one old report. See the [official Telegram Bot API](https://core.telegram.org/bots/api#setwebhook).

### Functions selected in the Apps Script editor

| Function | Effect |
| --- | --- |
| `verifySetup` | Read-only account/roster validation and tomorrow's proposed defaults; validates tomorrow's month, not every future tab |
| `previewAutomaticFill` | Read-only automatic target, remaining eligible blanks, last check and error; after midnight its target is tomorrow |
| `checkWebhook` | Read-only Telegram identity and connection report without the secret URL |
| `maintenance` | Temporary cleanup, penultimate/last-day 01:00-04:00 structural preparation, 22:30-23:00 defaults plus same-date retries until before 02:00, and reply retries |
| `verifyCalendarRelease` | Read-only comparison with the V3 backups; reports protected-record checks and exact permitted overnight changes |
| `previewNextMonth` | Read-only next-month name, source month, real day count, roster/account counts, and problems |
| `backupCalendarRelease` | Disabled-write-only private workbook backups for this upgrade; does not change meal records |
| `disableProduction` | Sets `BOT_ENABLED=false` |
| `enableProduction` | Validates, sets activation time and enabled state, ensures a timer, fills blanks only within the evening/retry window, and registers webhook |
| `installMaintenanceTrigger` | Keeps one matching maintenance timer visible to the executing owner; creates every-five-minute timer if missing |
| `setWebhook` | Re-registers the current connection; not a read-only check |
| `recoverCalendarTestCopies` | Removes only recorded, recognized disposable calendar fixtures from guarded TEST_MEAL after interruption |
| `runPrivateCopyTests` | Runs integration checks only on guarded test copies; does not alter the production switch, timer, or webhook |
| `runPrivateScheduleTests`, `runPrivateCalendar0` to `runPrivateCalendar3`, `finishScheduleValidation` | Current release checks in separate bounded runs; finish requires every current-version pass |
| `previewNovemberRepair`, `applyNovemberRepair`, `verifyScheduleRelease` | One-time reviewed 2 November repair and read-only comparison with the fresh backups; never routine maintenance |
| `previewCheckerPreference`, `applyCheckerPreference` | Checked administrator change to a continuing choice only; no dated meal cell write |
| `previewExampleRollRepair`, `applyExampleRollRepair`, `runPrivateIdentityTest` | One-time approved text-roll correction and its guarded test; moves the account and saved choice together |
| `previewContinuationMigration` | Read-only counts for the one-time continuing-preference migration |
| `migrateContinuationState` | Requires disabled writes and passed private tests; makes new backups and seeds BOT_STATE without changing meals or passwords |
| `backupAndTest`, `prepareProductionSheets` | Original September 2026 migration/setup only; not yearly maintenance |

The private-copy runner is an editor tool, not a new HTTP endpoint. It rejects missing, identical, production, or backup IDs and checks recognizable test-copy names. Its integration tests use September 2026 and disposable synthetic month-boundary tabs and deliberately changes disposable test cells.

## Student messages

See [RULES: exact student replies](../RULES.md#messages-students-see). It is the maintained message table. A late button cannot bypass the server's clock. Names and food choices are read from the member's current-month row; the student change target is always tomorrow.

Successful ON and OFF replies append a normal HTTPS meal-workbook link built from `MEAL_SHEET_ID`, followed by `/edit?usp=sharing`. Existing reply-keyboard actions remain available. Telegram controls the browser/app opening behavior; unsupported HTML `target` attributes are not sent.

### Automatic-fill diagnostics

`calendar_` describes student tomorrow. `monthPreparationCalendar_` describes the first of next month during the two preparation mornings. `previousMealColumn_` provides validated source-day values, including across months. `displayedMealState_` derives student controls from dated 0/1 values and fingerprints a blank target's source for confirmation rechecks. `fillCalendar_` prepares day +2 before midnight and tomorrow after midnight, keeping the target stable through the next student day. `previewAutomaticFill` is editor-only and read-only; it reports the automatic target, eligible blank count, OFF count, phase, enabled switch, last result and sanitized maintenance error. It never fills cells or creates tabs. `verifySetup` still previews student tomorrow, which differs from the automatic target before midnight. `LAST_AUTOMATIC_FILL` stores the latest complete check, even when it filled zero cells. BOT_LOG retains actual fill summaries. The five-minute trigger needs no second timer.

`automaticCalendar_` normally uses `fillCalendar_`. It also recognizes the explicitly authorized one-time 3 November recovery while its private job is pending, the release/account match, the date is 2 November 2026, and the time is before 09:30. The normal initializer and final write checks handle both modes. `maintenance` marks the recovery COMPLETE only after the fill returns successfully. No webhook command can arm or retarget it.
