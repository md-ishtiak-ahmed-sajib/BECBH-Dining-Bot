# Dining bot rules and replies

[Start here](../README.md) · [Everyday handbook](HANDBOOK.md) · [Technical reference](technical/SYSTEM.md)

All times below are **Bangladesh time (Asia/Dhaka)**. These are the current rules. Older reports describe the rules used on their recorded dates.

## Rules at a glance

| Topic | Rule |
| --- | --- |
| Login | Use your assigned password in a private chat. No Telegram-ID verification or registration. |
| Login length | 30 minutes from successful login. Using the bot does not extend it. The welcome does not need a 30-minute warning. |
| Opening time | Request and confirm from **10:00:00 AM through 10:00:00 PM**. Closed from **10:00:01 PM**. |
| Student target | Tomorrow only. The confirmation shows the full real date. |
| Permission | Column AL must be exactly `ON`. Other statuses block changes and automatic filling. AL is never changed by the bot. |
| Available button | A dated 1 shows Meal Off. A dated 0 shows Meal On. If tomorrow is blank, use the preceding date's numeric 0/1 for the button. Outside opening hours, new replies have no meal-change button. |
| Confirmation | Confirm within five minutes, before login expiry and before closing. Cancel leaves the choice unchanged. |
| Continuing choice | Each automatic fill copies the immediately preceding date's numeric meal entry. Confirmed changes and numeric checker corrections therefore continue through later eligible blank days. |
| Automatic fill | From **10:30 PM to before 11:00 PM**, prepare the **day after tomorrow's** eligible, genuinely blank cells from each matched member's previous-day numeric meal value. If blanks remain, the same five-minute timer retries from **11 PM until before 2 AM**. After midnight the target is tomorrow, the same date selected the previous evening. Example: 2 November 10:30 PM through before 3 November 2 AM copies 3 November into 4 November, before its 3 November student window. At 2 AM it stops. Existing entries are never replaced. |
| Existing entries | Automatic filling leaves existing entries alone. A confirmed request may change an unmerged blank or numeric 0/1. Formulas, fractions, text, other manual numbers, and merged meal cells are protected. |
| Manual correction | A numeric edit to the latest source day will be copied into the next eligible blank day during its scheduled fill. Already-filled later cells are preserved; they do not change immediately. |
| New member | The checker must enter the first intended numeric meal for the new member. Source blanks are left for review rather than guessed as ON. Missing BOT_STATE for an enrolled member still requires review. |
| Private records | BOT_STATE holds transaction and enrollment records. Dated meal cells control copying. BOT_LOG holds operation history and duplicate protection. Neither is routine rubbish to clear. |
| Monthly preparation | On the second-last day, from 1 AM to before 4 AM, prepare the next monthly tab. Retry the same window on the last day if needed. This structural step fills no meals. Example: prepare December on 29 November, before that evening prepares meals for 1 December. |
| Calendar | Keep D:AH as days 1-31. Only real dates are processed. November 31 and invalid February dates are never meal targets. |
| Identity | Match exact batch plus text roll. The same roll in two batches means two different members. Account column D is unused. Ask the administrator to move the account and saved choice together when a roll changes. |
| Appearance | Bot-written meal numbers use size 10, non-bold, dark text. Headings and totals keep their own formatting. |
| Food labels | AM: 0 Fish, 1 Egg. AN: 0 Beef, 1 Mutton. These choices are displayed, not edited, by login. |
| Failed passwords | Five wrong attempts within 15 minutes block further attempts until that period ends. /start does not bypass the limit. |

## Example: automatic meals for 4 November

**Why does this happen?** The bot prepares 4 November before students can change that date on 3 November.

| When, in Bangladesh time | What happens |
| --- | --- |
| 2 November, 10:30 PM to before 11 PM | The bot reads each member's **3 November** value and copies it into that member's eligible blank **4 November** cell. |
| 2 November, 11 PM to 3 November, before 2 AM | The same five-minute timer retries remaining eligible blanks. It keeps 4 November as the target after midnight. |
| 3 November, 10 AM through 10 PM | Students can confirm changes for **4 November**. A valid request can change numeric 0/1 or an eligible blank; other manual values remain protected. |
| 3 November, 10:30 PM onward | The next nightly job uses **4 November** to prepare **5 November**. |

| 3 November source | Blank 4 November cell |
| --- | --- |
| Numeric 1 | Copy 1 |
| Numeric 0 | Copy 0 |
| Numeric 2 or 0.5 | Copy the same number |
| Blank, text or a formula | Leave blank for checker review |

AL on the target month's row must be exactly `ON`. Match by **batch plus text roll**, including across months; do not copy by row position. Headings, totals and unrelated columns are not copied. Existing 4 November entries stay unchanged. Copied numbers use size 10, non-bold dark text.

**Example change:** a member has 0 on 3 November. The bot copies 0 to 4 November. On 3 November the member confirms ON for 4 November, making it 1. That evening the bot copies this latest 1 to the blank 5 November cell. It does not rewrite earlier dates or update every future day at once.

## Messages students see

Words in braces are filled in from the member or real date. `<br>` means a new line. A button is offered only while login, time, date, cell, private-record, and AL checks all pass. Telegram may leave an old button visible; the server still rejects an invalid action.

| Situation | Exact reply | Controls |
| --- | --- | --- |
| Send /start | Welcome to BECBH Dining Management System<br><br>Please enter your assigned password: | No meal button |
| Correct password | Welcome {NAME} ({ROLL}).<br><br>You can change tomorrow's meal from 10:00 AM to 10:00 PM Bangladesh time. During this time, a Meal On or Meal Off button will appear.<br>{FOOD}<br><br>Your choice will continue until you change it.<br><br>Developed by Md Ishtiak Ahmed Sajib, CE06 | Meal Off for dated 1; Meal On for dated 0 |
| Name cannot be found uniquely | Welcome to the BECBH Dining Management System! | This replaces only the first welcome line; the rest stays the same |
| Food examples | Fish (0), Beef (0) | Example only; Egg (1) and Mutton (1) appear for those codes |
| Food code blank or invalid | Egg/Fish: not set, Mutton/Beef: not set | Each field is checked separately |
| Food cells cannot be read | Food choices unavailable | This replaces the food line |
| Wrong password | Wrong password. Please try again. | No meal button |
| Too many attempts | Too many incorrect attempts. Please try again in 15 minutes. | No meal button |
| Duplicate password | Account configuration needs attention. Contact meal checker. | No meal button |
| No active login | Please enter your password to log in. Sessions last 30 minutes. | No meal button |
| Session expires during confirmation | Your session expired. Please log in again. | No meal button |
| Outside opening hours, including 2 AM | Meal changes are closed. Please return from 10:00 AM to 10:00 PM Bangladesh time. | No new meal button; login itself is allowed |
| AL is not ON | You are not authorized to change your meal status.<br>Please contact the Meal Checker. | No meal button |
| Private transaction record needs review | Your saved meal preference needs review. Please contact the Meal Checker. | No meal button |
| Previous source is blank or unsuitable when tomorrow is blank | The previous day's meal needs review. Please contact the Meal Checker. | No meal button |
| Formula or protected manual value | Meal record already modified.<br>Contact meal checker. | No change; protected cells have no usable meal control |
| Dated meal already matches | Your meal is already {ON/OFF}. | Available opposite action |
| Request a valid change | Turn your meal {ON/OFF} for {DAY MONTH YEAR}?<br>This preference will continue for future blank days. Confirm within 5 minutes and before the daily cutoff. | Confirm ON/OFF and Cancel |
| Successful confirmation | Your meal for {DAY MONTH YEAR} has been successfully turned {ON/OFF}. This choice continues for future blank days until you change it.<br><br>Please check the meal sheet:<br>{MEAL_SHEET_URL} | Opposite meal action and a clickable meal-sheet link |
| Cancel confirmation | Request cancelled. Your meal preference has not changed. | Available meal action |
| Old or invalid confirmation | This confirmation has expired. Please request your meal change again. | Fresh action if eligible |
| Request crosses date or closing time | This meal request has expired. | No meal button |
| Record changes before confirmation | The meal record or preference changed. Please request again. | Fresh action if eligible |
| Record changes at final write check | The meal record changed. Please try again or contact meal checker. | Fresh action if eligible |
| Uncertain previous operation | Your previous request needs confirmation. Please contact meal checker. | No repeated meal write |
| Tomorrow's tab is missing or ambiguous | Tomorrow's meal sheet is unavailable. Please contact the Meal Checker. | No meal button |
| Other meal validation failure | Unable to confirm the meal record. Please contact meal checker. | No meal button |
| Bot paused | The bot is temporarily unavailable. Please contact meal checker. | No meal button |
| Old queued request | This request has expired. Please send /start again. | No meal button |
| Other text while logged in | Choose the available meal button for tomorrow, or /start for a fresh login. | Available meal action |
| Help | Send /start to log in with your assigned password. | No meal button |
| Expired controls removed | Meal buttons have expired. Send /start from 10:00 AM to 10:00 PM Bangladesh time to log in again. | Old controls removed when Telegram receives the update |

At 2 AM you may log in and read your welcome. You cannot change a meal then. Morning month preparation does not open student changes or fill tomorrow's cells.

The success link opens the meal workbook. Telegram and your device decide whether it opens in a separate tab, the Sheets app, or a built-in browser. The bot cannot force a new tab in every Telegram client.

## If a source value or private record is missing

Do not fill a column with 1. The checker should inspect the exact preceding date and batch/roll. Source blanks, text, formulas, merged cells and missing member records stay for review. Numeric 2 and fractions are copied as numbers, but students cannot overwrite those protected values through Meal On/Off. Ask the administrator to compare private records and successful confirmations if BOT_STATE is missing. A recovery must be previewed, backed up, checked, and recorded privately. The November 2026 repair is a one-time recovery, not daily or annual maintenance.

