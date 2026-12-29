# BECBH Dining Bot

**Barishal Engineering College Boys Hall** · [Md Ishtiak Ahmed Sajib](https://github.com/md-ishtiak-ahmed-sajib) · CE06

A student who will be away tomorrow can turn off their meal in Telegram. The hall's meal checker sees the change in the same Google Sheet used to count meals. The student never needs permission to edit anyone else's record.

[Student walkthrough](docs/HANDBOOK.md#use-the-bot) · [System design](docs/technical/SYSTEM.md#architecture) · [Run the tests](#run-the-tests) · [Operating rules](docs/RULES.md)

![Telegram sends the request to Apps Script, which checks private accounts and updates the meal sheet.](docs/assets/handbook/system-map.png)

## Why a blank cell matters

A zero means someone deliberately turned a meal off. A blank means the meal has yet to be recorded. Treating both as missing could order food for someone who opted out. The bot carries forward the last day's numeric entry and leaves uncertain cases for a person to check.

For example, suppose a resident is away on 3 November and returns on 4 November. All times are local to Bangladesh.

| When | What happens | 4 November |
| --- | --- | --- |
| 2 November, 10:30 PM | The scheduled job finds a zero on 3 November and an eligible blank on 4 November. | 0 |
| 3 November, 12:15 AM | A retry still targets 4 November. It skips the existing zero. | 0 |
| 3 November, 10 AM | The resident chooses **Meal On**, checks the date and confirms. | 1 |
| 3 November, 10:30 PM | The bot uses that updated 1 to prepare 5 November. | 1 |

## Engineering decisions

- **Match people across months.** A roll can appear in two batches. Rows can move. The bot matches the batch and roll as text, then checks the target row's permission again [before a change](src/Code.gs#L187).
- **Make retries safe.** [Incoming Telegram updates](src/Code.gs#L248) have identifiers. Recording the outcome separately from reply delivery helps prevent a repeated message from repeating a meal change.
- **Keep the date stable across midnight.** [The scheduler](src/Code.gs#L382) calculates a real calendar date before selecting one of 31 spreadsheet columns. A retry at 1 AM still works on the same meal date.
- **Protect manual decisions.** [Automatic filling](src/Code.gs#L395) preserves existing target entries. It can carry a numeric half meal forward, but students cannot overwrite that special quantity with the binary buttons.

## A failure the bot recovered from

On 22 November 2026, a duplicate batch and roll had blocked the overnight run. Once the roster contained unique identities again, the 1:42 AM retry filled **304 entries for 23 November**, including **30 zeros**. A second check found no eligible blanks. These figures describe one scheduled run. They count spreadsheet entries, not daily active users.

The retry could finish the work, but it could not decide which person owned a duplicate record. That decision belongs to the meal checker. [Troubleshooting guide](docs/HANDBOOK.md#fix-a-problem)

## Run the tests

Use Node.js 24. The tests simulate Telegram, Google Sheets and the clock locally. No account, credentials or package installation is needed.

~~~sh
git clone https://github.com/md-ishtiak-ahmed-sajib/BECBH-Dining-Bot.git
cd BECBH-Dining-Bot
node --test tests/bot.test.cjs
~~~

The [100 tests](tests/bot.test.cjs) cover cases including leap years, repeated deliveries, expired confirmations, interrupted writes and monthly rollover. Local tests cannot verify live Telegram delivery or Google's trigger timing.

## Explore the project

| File | What to look for |
| --- | --- |
| [Handbook](docs/HANDBOOK.md) | Illustrated student steps, adding members and yearly handover |
| [Rules and messages](docs/RULES.md) | Exact deadlines, confirmation prompts and errors |
| [System reference](docs/technical/SYSTEM.md) | Data layout, identity checks and integrations |
| [Testing and maintenance](docs/technical/MAINTENANCE.md) | How to evaluate a separate installation safely |
| [Code.gs](src/Code.gs) | Telegram requests, calendar logic and scheduled work |
| [Config.gs](src/Config.gs) · [Example settings](.env.example) | Configuration through Apps Script Properties |
| [Setup.gs](src/Setup.gs) · [Manifest](src/appsscript.json) | Administrator tools and Apps Script runtime |

**Privacy.** This public edition uses example workbook identifiers. The live workbooks, passwords, deployment links, backups and individual activity logs stay outside the repository. The hall's bot is a member service. Use the local tests to explore it.
