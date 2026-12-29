/** Configuration contains no credentials: all values come from Script Properties. */
function getConfig() {
  const p = PropertiesService.getScriptProperties().getProperties();
  ['BOT_TOKEN', 'MEAL_SHEET_ID', 'USERS_SHEET_ID', 'TIMEZONE', 'WEBAPP_URL', 'WEBHOOK_SECRET'].forEach(function (key) {
    if (!p[key]) throw new Error('Missing configuration: ' + key);
  });
  if (p.TIMEZONE !== 'Asia/Dhaka') throw new Error('TIMEZONE must be Asia/Dhaka');
  return {
    token: p.BOT_TOKEN, mealId: p.MEAL_SHEET_ID, usersId: p.USERS_SHEET_ID,
    timezone: p.TIMEZONE, webappUrl: p.WEBAPP_URL, webhookSecret: p.WEBHOOK_SECRET,
    enabled: p.BOT_ENABLED === 'true', liveSince: Number(p.LIVE_SINCE || 0)
  };
}
