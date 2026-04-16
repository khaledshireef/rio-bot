const { REST, Routes } = require('discord.js');

async function registerSlashCommands(token, clientId, guildId, commands) {
  const rest = new REST({ version: '10' }).setToken(token);

  try {
    if (guildId) {
      console.log('🔄 جاري تسجيل أوامر السلاش للسيرفر...');
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
    } else {
      console.log('🔄 جاري تسجيل أوامر السلاش عالميًا...');
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
    }
    console.log('✅ تم تسجيل الأمر بنجاح!');
  } catch (error) {
    console.error('❌ خطأ في تسجيل الأوامر:', error);
  }
}

module.exports = {
  registerSlashCommands,
};
