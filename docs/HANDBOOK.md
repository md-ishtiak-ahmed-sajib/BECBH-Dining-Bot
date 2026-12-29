# BECBH Dining Bot - everyday handbook

[Back to start](../README.md)

[Rules and exact bot replies](RULES.md) explain every time and message. Read the task you need. Technical repair and code instructions are kept in the separate technical folder.

**Contents**

- [Start here](#start-here)
- [Use the bot](#use-the-bot)
- [Daily checks](#daily-checks)
- [Manage members](#manage-members)
- [Check the new month](#check-the-new-month)
- [Fix a problem](#fix-a-problem)
- [Yearly handover](#yearly-handover)
- [Quick reference](#quick-reference)

## Start here

This guide is for students and meal checkers. You do not need to write code.

**The main idea:** choose tomorrow's meal in Telegram. The bot records the choice in the meal sheet. The meal checker manages members and corrects problems.

![Telegram sends requests to the bot. The bot checks private accounts and copies numeric dated meals into eligible future blanks. Viewers can see meals, not passwords.](assets/handbook/system-map.png)

### Choose your task

| I am a... | Start with... |
| --- | --- |
| Student | [Use the bot](#use-the-bot) |
| Meal checker | [Daily checks](#daily-checks), then [Manage members](#manage-members) |
| New meal checker | [Yearly handover](#yearly-handover) |
| Technical administrator | [Administrator reference](technical/MAINTENANCE.md) in the project folder |

### Open the right place

- **Telegram bot**: students send their requests here.
- **Meal sheet**: anyone with its link may view it. Only approved checkers may edit it.
- **Private account sheet**: approved staff manage passwords here. Keep it private.

**Remember:** keep using the same bot and workbooks each year. A workbook means one Google Sheets file. A tab means one page inside that file.

The guide opens offline. Telegram and Google Sheets links need internet access and, for private files, permission. All times in this guide are **Bangladesh time**.


## Use the bot

### Change tomorrow's meal

**What you need:** Telegram, your assigned password, and permission from the meal checker. There is no Telegram-ID registration or verification.

![Six steps: open the bot, send start, enter the assigned password, choose the available action, check tomorrow's date, and confirm then read the reply.](assets/handbook/student-flow.png)

1. Open **BECBH Dining Bot** in a private chat. Send `/start`.
2. Enter your assigned password. Keep it private. Login lasts **30 minutes** from acceptance.
3. Use the available button: **Meal Off** when tomorrow's dated value is 1, or **Meal On** when it is 0. If tomorrow is blank, the button follows the preceding date's numeric 0/1.
4. Check the full date in the confirmation. It must be **tomorrow**.
5. Press **Confirm OFF** or **Confirm ON** within five minutes and before the daily cutoff. Press **Cancel** if the request is wrong.
6. Read the result. After success, use **Please check the meal sheet** and its link to check tomorrow's entry. A request is not complete just because you pressed a button.

**What you should see:** a password prompt, a welcome with your name, roll, food choices, and developer credit, the available meal button, tomorrow's date, and a success reply.

**If it fails:** read [Fix a problem](#fix-a-problem). Send `/start` for a fresh login. This ends your old login and pending confirmation; it does not clear a failed-password limit.

**Keep in mind:** using the bot does not extend your 30 minutes. A confirmation can expire sooner if your login ends. Any Telegram account may use the password, so someone who knows it can change tomorrow's meal.

<!-- pagebreak -->

### When can I use it?

Meal changes are allowed **from 10:00 AM to 10:00 PM Bangladesh time**. Both the request and confirmation must finish within this window. At **10:00:01 PM**, changes are closed. Send early.

![Daily timing: automatic filling prepares the day after tomorrow and starts from 10:30 PM to before 11 PM, with retries until before 2 AM for the same meal date. Student meal changes run from 10 AM through 10 PM. At all other times meal changes are closed.](assets/handbook/daily-timeline.png)

#### What happens at 2 AM?

You can send `/start` and log in. A successful login does not mean meal changes are open. No new meal button is offered outside the allowed window.

If you are logged in, eligible, and send a meal-change request at 2 AM, the closed-window reply is:

> Meal changes are closed. Please return from 10:00 AM to 10:00 PM Bangladesh time.

![Example chat excerpts: login welcomes the member by name; a meal request names tomorrow and asks for confirmation; an eligible request at 2 AM gets the closed-window reply.](assets/handbook/chat-examples.png)

An old button may remain visible until Telegram removes it. The bot still checks the current time and rejects a late change. If you are not logged in, it asks for your password first.

<!-- pagebreak -->

### How ON and OFF continue

The bot copies the previous date's numeric meal into the next eligible blank date. **ON means 1. OFF means 0.** Numeric checker corrections, including 2 and fractions, also copy forward.

![Example: turn 3 November OFF; copy its 0 to 4 November. Turn 4 November ON; the next nightly fill copies its 1 to 5 November. Today stays unchanged.](assets/handbook/continuation.png)

The bot prepares the day after tomorrow, one target day at a time from 10:30 PM to before 11 PM. If blanks remain, it retries until before 2 AM. After midnight, it keeps the same target date. Example: 1 November at 10:30 PM through before 2 November at 2 AM prepares **3 November**. Students can then change 3 November meals on **2 November, 10 AM-10 PM**. The next evening copies 3 November to prepare 4 November. Students change 4 November on 3 November, 10 AM-10 PM. It does **not** fill every future date as soon as you choose OFF or ON.

| Situation | What happens |
| --- | --- |
| Tomorrow is blank, or contains numeric 0 or 1 | A valid confirmed request may set it to 0 or 1. |
| Tomorrow contains a formula, fraction, other manual value, or a merged cell | The bot protects it. Ask the checker to review it. |
| An automatic update finds an existing target entry | It leaves the entry unchanged. |
| The previous date is blank, text, a formula, or merged | Leave the target blank for checker review. |
| You change your mind before the cutoff | You may confirm the opposite choice for tomorrow. |

**Permission check:** the status in column AL must be exactly `ON`. Otherwise the bot says:

> You are not authorized to change your meal status. Please contact the Meal Checker.

AL is permission to use the bot. It is different from your saved meal choice. Changing AL does not erase meals already entered.


## Daily checks

### Check the evening update

**What you need:** the meal sheet, today's date, and access to the private records if a problem needs review.

1. Open the intended meal date's month and day column. Before midnight this is **the day after tomorrow**; after midnight it is **tomorrow**. Example: the night of 29-30 September prepares 1 October in `10/2026`.
2. Check several active members. From 10:30 PM to before 11 PM, eligible blanks should copy the immediately preceding date's number: `0`, `1`, `2`, or a fraction. Match by batch and roll; do not compare row positions across months. Remaining blanks may retry until before 2 AM. After midnight, check the same meal date, which is now tomorrow.
3. Check that existing cancellations, formulas, and manual entries were preserved.
4. Look for reported problems. If replies are missing, send `/start` in the bot's private chat.
5. On the second-last day of the month, also follow [Check the new month](#check-the-new-month).

**What you should see:** the correct target day, expected entries, and normal replies. No need to change a real meal just to test login.

**If it fails:** use [Fix a problem](#fix-a-problem). The bot may retry until before 2 AM for the original evening target, then stops. Ask the checker to review the source date, target date, AL and private transaction records. Never fill a whole column with 1.

### Make a private backup before a large change

A backup is a separate copy you can consult if something goes wrong.

**What you need:** permission to copy both workbooks and a private Drive folder.

1. In each workbook, choose **File > Make a copy**.
2. Use a dated name, such as `BECBH PRIVATE BACKUP MEAL 2027-01-15`.
3. Do not share the copy with everyone who can view the original.
4. Open **Share** on the copy. Check **General access: Restricted** and the people listed.
5. Save both links in a private staff record.

**What you should see:** two separate private copies. The bot still uses the original files.

**If it fails:** fix access before making the large change. Do not replace current meal records with an old copy merely to undo a code update.

**Remember:** a numeric correction to the latest source day will copy forward at the next scheduled fill. It does not immediately change already-filled future cells. Keep BOT_STATE: its transaction records protect safe changes; it is not old log rubbish.


## Manage members

### Add one member

**What you need:** the correct name, serial number, batch, text roll, starting date, and a new unique password. The example below is fictional.

![Example account: S.L, roll 009, a password placeholder, unused column D, and batch BATCH 09. Match the batch and text roll in the meal sheet; AL controls permission.](assets/handbook/sheet-map.png)

1. Find the correct batch in each relevant meal tab. Insert a **whole row** inside that batch, before the next batch heading.
2. Copy suitable row formatting and total formulas. Set B to **Plain text before typing** a roll such as `009`. Enter A=serial, B=roll, and C=name. Clear copied daily meals **in the new row only**; review days before the starting date.
3. Keep the new member's AL as `Full OFF` while preparing the account.
4. In private `BOT_USERS`, open `Main`. Format B and C as **Plain text before typing**. Add A=the same serial, B=roll, C=unique password, E=exact batch name. **Leave D untouched.**
5. Compare batch and roll in both sheets. Ask the administrator to check for duplicate accounts or passwords and run the setup check.
6. Enter the intended first meal (`0` or `1`) on the agreed starting date. That dated value is the source for the following day's automatic fill. Do not add meals before membership starts.
7. On the agreed start date, set the member's AL to exactly `ON` in each relevant current and prepared future tab. Give the password privately and ask the member to try `/start`.

**What you should see:** one matching account and meal row, a successful login, and the correct button during opening hours. The first numeric meal must be entered on the starting date before later dates can copy it. A blank source is left for review; the bot does not guess ON.

**If it fails:** check spelling, leading zeros, batch E, and duplicates. Do not add a Telegram ID. If the evening fill window or request deadline has passed, the checker must review any needed dated correction.

<!-- pagebreak -->

### Add a batch or move a row

![Member lifecycle: prepare matching records while blocked, activate with AL ON, correct relevant tabs together, and block and archive on departure while preserving history.](assets/handbook/member-life.png)

**What you need:** a checked member list and private backups of both workbooks.

1. Add a heading such as `BATCH 10` in each relevant meal tab. Keep A and B blank on the heading row. Put the label in the same heading area as existing batches.
2. Add members beneath it using the steps on the previous page. Keep the next batch heading below them.
3. Add a matching account for each person in `BOT_USERS!Main`. Each password must be different.
4. Compare both lists. Every person needs one meal row and one account. Ask the administrator to verify the mapping.
5. Try several logins and check the intended date after its automatic preparation. Record the date and number added privately, without passwords.

**What you should see:** the new batch works with the existing bot. **355 was the launch count, not a membership limit.**

**If it fails:** check each batch-plus-roll pair. Do not run the September setup tools or create a new bot for a new batch.

| Example | Meaning |
| --- | --- |
| `BATCH 09` + `009` | One member |
| `BATCH 10` + `009` | A different member; the same roll is allowed in another batch |
| Two `BATCH 09` + `009` records | A duplicate; correct it before using the bot |
| `Sir & Staff` + `staff-example` | A staff member with a unique text roll |

Move **whole rows within the same batch**, keeping meals, totals, and AL together. Ask the administrator before changing a roll or batch: the account and saved choice must move together.

If a future tab already exists, update it too. The bot does not refresh its roster from the current tab later.

<!-- pagebreak -->

### Change a password

**What you need:** the member's exact batch and roll, and a new unique password.

1. Find that account in private `BOT_USERS!Main`.
2. Replace only its C cell. Store the new password as Plain text.
3. Give it privately to the member. Ask them to send `/start` before using it.

**What you should see:** the new password starts a login; the old one no longer does.

**If it fails:** check uniqueness, capital letters, and number formatting. After five failed attempts in 15 minutes, wait for the limit to expire.

**If the old password was shared:** first block the member through AL in current and prepared future tabs. Keep the block for at least 30 minutes while changing the password, so existing sessions expire. Then decide whether to restore `ON`.

### When a member leaves

**What you need:** the correct member identity and an agreed leaving date.

1. Set AL to `Full OFF` in current and prepared future tabs. This blocks new meal changes, including from an existing login.
2. Review already-entered future meals. **Changing AL does not clear them.** Correct only the dated cells that dining policy requires.
3. Make a private backup. Privately archive the account details, then remove the correct whole account row from `BOT_USERS!Main`.
4. Keep historical meals and private saved-choice/audit records. Omit the person from future rosters when no longer needed.

**What you should see:** no new password login and no authorized meal changes; history remains available.

**If it fails:** check AL in tomorrow's tab. Removing a password does not end an existing 30-minute session. Never reuse the departed person's password or batch-plus-roll identity for someone else.


## Check the new month

### Let the bot prepare it, then check it

**What you need:** the current roster, correct AL statuses, and an administrator who can check readiness.

![Month-end sequence: review the current roster, preview readiness, let the bot prepare the next month on the second-last day from 1 AM to before 4 AM, and inspect it after 4 AM.](assets/handbook/month-flow.png)

1. Before month-end, review current members and AL. Back up both files before large changes.
2. Ask the administrator to preview next-month readiness. A preview only checks; it creates no tab and fills no meals.
3. After 4 AM on the **second-last day of the month**, look for the next tab. Example: `10/2026` should be prepared on **29 September**, ready for automatic filling that evening and student changes on 30 September.
4. Check members, batch headings, AL, total formulas, formatting, and day headers. The new member grid starts blank, including removal of copied daily formulas. No meals are filled during morning preparation. Students can change tomorrow from 10 AM to 10 PM. From 10:30 PM to before 11 PM, the bot copies the preceding date's numeric meals into eligible blanks for the day after tomorrow, matching batch and roll across the two tabs. Retries for that same meal date can continue until before 2 AM.
5. Check a few ON and OFF members after the evening fill. The previous date's numeric meals must continue. Ask the administrator to verify the prepared date's mapping.

**What you should see:** one correct next-month tab. The bot copies AL exactly and preserves formulas outside the daily grid. Add special daily formulas deliberately if the new month needs them.

**If it fails:** contact the administrator. Do not rename a historical tab, clear an existing future tab, or edit a temporary tab beginning `_BECBH_BUILD_`. The bot retries its own unfinished copy during the allowed nightly window.

**After the future tab exists:** later name, batch, roll, membership, or AL changes must also be made in that tab when relevant. Existing future tabs are preserved, not refreshed automatically.

<!-- pagebreak -->

### Keep all 31 day columns

The day columns stay in the same place every month: **D:AH = days 1-31**. A short month does not mean you should delete columns.

![February example with fixed columns for days 1 through 31. In February 2027 days 29 to 31 are inactive; in February 2028 day 29 is valid and 30 to 31 stay inactive.](assets/handbook/calendar-grid.png)

| Month | Real days | What stays unused |
| --- | --- | --- |
| January | 31 | None |
| April | 30 | Day 31 |
| February 2027 | 28 | Days 29-31 |
| February 2028 | 29 | Days 30-31 |

The bot checks real calendar dates. It will not treat April 31 as May 1. December is followed by January of the next year.

**One-time preparation:** the bot copies the previous month into a temporary tab and clears all 31 daily cells on member rows there. This includes copied daily formulas. After the tab is prepared, nonexistent dates stay blank and are excluded from meal operations.

**If a future tab already exists:** the bot checks and reuses it without clearing it. Keep exactly one tab for each month. Keep the existing column order and headers.

**If the evening fill fails:** the bot retries until before 2 AM for the same meal date. After 2 AM it stops; there is no later historical backfill. The checker must review the affected dated meals. Never replace a whole day with 1; that can erase OFF choices.


## Fix a problem

### Start with what you see

**What you need:** the reply text, the time, and the intended meal date. Do not include passwords in a screenshot or a help message.

| What you see | What to do |
| --- | --- |
| Wrong password | Check the assigned password privately, including capital letters. |
| Too many incorrect attempts | Wait for the 15-minute limit to expire. Sending /start does not clear it. |
| Please enter your password | Log in again. The session ended, was reset, or never started. |
| Meal changes are closed | Return from 10:00 AM to 10:00 PM Bangladesh time. Finish confirmation before closing. |
| Not authorized | Ask the checker to inspect AL in tomorrow's month. Only exact ON permits a change. |
| Meal already ON/OFF | The dated 0/1 already matches that request. Use the opposite button to change it. |
| Meal record already modified | A formula, fraction, or manual value is protected. Ask the checker to review the cell. |
| Request or confirmation expired | Start a fresh request. Check tomorrow's date and confirm promptly. |
| Tomorrow's sheet is unavailable | Ask the checker to check the monthly tab. Do not guess another tab. |
| No reply | Check internet access and the private bot chat. Then send /start. Contact the administrator if it still fails. |
| The intended meal date is still blank after 11 PM | Check the date and AL. Retries can continue until before 2 AM. Ask the administrator to inspect the fill preview, preceding date's value and private transaction record. After midnight, check tomorrow, keeping the original target date. |

**What you should see:** the problem is explained or a safe next step is clear.

**If it fails:** send the checker your batch, roll, target date, time, and the reply text. The checker can contact the administrator. Never send your password in a group.

<!-- pagebreak -->

### If a write or reply is uncertain

![Troubleshooting flow: note the problem, check login/time/date, let the checker inspect the target cell, and let the administrator review the private audit if the result is uncertain.](assets/handbook/problem-flow.png)

**What you need:** the target date and help from the checker or administrator.

1. Ask the checker to inspect the actual dated meal cell. A missing reply does not prove that a change failed.
2. If the result is unclear, ask the administrator to compare the private action history with the dated cell and preceding date.
3. If a wider fault risks wrong writes, the administrator can disable meal writes while investigating. Keep a private record of meals handled manually.
4. Restart only after the administrator checks the repair, connection, and timer.

**What you should see:** one clear result for the dated meal, with existing records preserved.

**If it fails:** leave uncertain records for administrator review. Do not repeatedly replay a change, clear logs, delete settings, or restore old meal data over completed cancellations.

Google and Telegram can have delays or outages. The bot reduces mistakes, but a checker still needs to review problems. Technical repair steps are in the project folder's [Administrator reference](technical/MAINTENANCE.md).


## Yearly handover

### Keep the same system working

**What you need:** the outgoing checker, incoming checker, continuing administrator, and private backups.

![Handover checklist: review people, review access, demonstrate daily and monthly checks, make private backups, and record unresolved work. Keep the same bot, workbooks, and saved meal choices.](assets/handbook/handover.png)

1. Name the new checker and the administrator. Record their contact details privately.
2. Review members together. Add new batches and handle departures using [Manage members](#manage-members). Keep historical meals and saved choices.
3. Let the owner give only the access each role needs. Use the checker's own Google account. Do not share the owner's Google password.
4. Keep the existing bot, workbooks, and operating account. Changing ownership needs a separate technical migration.
5. Demonstrate login, daily checks, AL, tomorrow's column, month-end checks, and how to report a problem.
6. Ask the administrator to verify the connection and **one five-minute timer**. Do not add a second timer under the new checker's account.
7. Make fresh private backups. The owner should check recovery access to the Google account and Telegram bot.
8. Review old staff access with the owner. Record the handover date and unresolved work privately, without passwords.

**What you should see:** the new checker can explain and perform a daily check, add a fictional member on a private test copy, find the month-end checklist, and identify who to contact.

**If it fails:** finish training and resolve access before the old checker leaves. Never reset saved ON/OFF choices or rerun September setup tools for a new year.

<!-- pagebreak -->

### Hand over coding responsibility

**What you need:** the project folder, a named technical administrator, and a short list of unfinished work.

1. Give the next administrator the same project folder. The `src` folder holds the bot code. The published copy runs in Google Apps Script.
2. Explain that adding students, adding a batch, and normal yearly handover do **not** need a code change. Use Manage members for those tasks.
3. Ask the administrator to read the separate technical folder. It explains the system, testing, deployment, and safe repairs.
4. For a requested change, write down what happens now, what should happen instead, and one fictional example. Include the relevant date or time rule.
5. Ask the administrator to test the change on private copies and record the release. Do not paste untested code into the live project or rerun old setup tools.

**What you should see:** one responsible person knows where the code is, understands the requested change, and has the current project records.

**If it fails:** keep the existing working version and pass the problem to the administrator. Never restore old meal data just to undo a code change.


## Quick reference

### The daily checklist

1. After 11 PM check day +2; after midnight check tomorrow. Report eligible blanks still missing after 2 AM.
2. Review several ON/OFF entries and reported problems.
3. On the second-last day, inspect the next-month tab after 4 AM.
4. Before large changes, make private backups.

| Remember | Rule |
| --- | --- |
| Student meal changes | From 10:00 AM to 10:00 PM; closed at 10:00:01 PM |
| Automatic blank filling | 10:30-11 PM: prepare day +2; retries before 2 AM, same date |
| Login / confirmation | 30 minutes / up to 5 minutes, also limited by login and cutoff |
| Identity | Batch + text roll; password-only login; no Telegram-ID check |
| Permission | AL must be exactly ON; changing AL does not clear meals |
| Continuation | Copy the previous dated number; preserve BOT_STATE transaction records |
| Account sheet | Main: A serial, B roll, C password, D unused, E batch |
| Meal sheet | A:C members; D:AH days 1-31; AI:AK totals; AL permission; AM Egg/Fish; AN Mutton/Beef |
| New month | Second-last day's 1-4 AM; last day retries; inspect after 4 AM |
| New year | Same bot and files; preserve history and saved choices |

### Small glossary

| Word | Meaning |
| --- | --- |
| Workbook / tab / cell | A Sheets file / one page inside it / one box |
| Batch + roll | The pair that identifies one member |
| Session | Your 30-minute login period |
| Continuing meal | The numeric dated value copied forward by the next scheduled fill |
| Trigger | The timer that runs the bot's background checks |
| Webhook | The connection delivering Telegram requests to the bot |
| Audit log | Private history of what the bot did |

**Need help?** Privately send the checker your batch, roll, date, time and reply. Never share passwords.
