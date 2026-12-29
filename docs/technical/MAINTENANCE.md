# Testing and maintenance

[Project overview](../../README.md) · [Data layout](SYSTEM.md#records) · [Rules](../RULES.md)

## Local testing

Run `node --test tests/bot.test.cjs` from the project root with Node.js 24. The test harness loads the Apps Script files in an isolated JavaScript context with simulated services. Change a fixture to explore a different date or meal value.

## Separate test installation

The repository documents an existing hall installation. It does not provision a new roster or accounts. For a separate trial, use fictional records throughout.

1. Create a separate Apps Script project and copy the [source](../../src/) and manifest. Use a dedicated Telegram test bot.
2. Prepare separate workbooks using the [record layouts](SYSTEM.md#records). Keep the account workbook restricted. Even a test workbook must never contain real passwords.
3. Enter [settings](../../.env.example) in Script Properties. Keep BOT_ENABLED false during setup. The public code has example IDs in the additional test denylist. Configure your own protected IDs before using spreadsheet tests.
4. Use disposable private copies for integration checks. Run runPrivateScheduleTests, then runPrivateCalendar0 through runPrivateCalendar3 individually, then finishScheduleValidation. Verify each result and fixture cleanup. A timeout leaves the result unknown.
5. Review [the webhook connection](SYSTEM.md#connections) before deploying. The web app runs as its deployer. Keep the webhook secret private and never connect a trial to the hall's Telegram bot.

## When a scheduled fill fails

Check the maintenance execution and run previewAutomaticFill. Verify the source date, target date, duplicate identities, exact AL status and protected cells. Resolve identity conflicts with the checker. Let the timer retry within its window. Compare the remaining blanks with the review list.

If writes are unsafe, disable them and retain the audit records. Back up both workbooks before corrective work. Rolling back code must preserve meals confirmed since the backup. Never clear BOT_STATE or BOT_LOG to fix a delay.

**Do not run dated migration or reset functions in Setup.gs.** They document earlier one-time operations and are outside routine setup. See [yearly handover](../HANDBOOK.md#yearly-handover) for ordinary staff changes.
