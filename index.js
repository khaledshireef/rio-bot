const { Client, GatewayIntentBits } = require('discord.js');
const env = require('./config/env');
const bankStore = require('./services/bankStore');
const { registerAdminInteractions, commands } = require('./bot/handlers/adminInteractions');
const { registerMessageCommands } = require('./bot/handlers/messageCommands');
const { registerSlashCommands } = require('./bot/registerCommands');
const { createDashboardServer } = require('./dashboard/server');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.MessageContent,
  ],
});

bankStore.loadBank();

registerAdminInteractions(client, {
  allowedRoles: env.ALLOWED_ROLES,
  bankStore,
});
registerMessageCommands(client, {
  allowedRoles: env.ALLOWED_ROLES,
  adminRoleIds: env.ADMIN_ROLE_IDS,
  vipFemaleUserIds: env.VIP_FEMALE_USER_IDS,
  rioMentionId: env.RIO_MENTION_ID,
  madaraMentionId: env.MADARA_MENTION_ID,
  bankStore,
});

createDashboardServer(client, bankStore, {
  dashboardSecret: env.DASHBOARD_SECRET,
  dashboardPort: env.DASHBOARD_PORT,
  dashboardUrl: env.DASHBOARD_URL,
});

client.once('ready', () => {
  console.log(`✅ ${client.user.tag} جاهز للعمل!`);
});

registerSlashCommands(env.TOKEN, env.CLIENT_ID, env.GUILD_ID, commands)
  .then(() => client.login(env.TOKEN))
  .catch((error) => {
    console.error('❌ فشل تشغيل البوت:', error);
    process.exit(1);
  });