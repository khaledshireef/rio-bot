const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  Events,
} = require('discord.js');
const { createStyledEmbed } = require('../helpers/embedFactory');

function registerMessageCommands(client, {
  allowedRoles,
  adminRoleIds,
  vipFemaleUserIds,
  rioMentionId,
  madaraMentionId,
  bankStore,
}) {
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;

    const content = message.content.trim();
    const lower = content.toLowerCase();

    // --- نظام منع الروابط (Mute 3 دقائق) ---
    const linkRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)/i;
    if (linkRegex.test(content)) {
      const timeoutMs = 3 * 60 * 1000;

      // حاول تحذف الرسالة فوراً
      await message.delete().catch(() => {});

      const member = message.member;
      if (member && typeof member.timeout === 'function') {
        try {
          await member.timeout(timeoutMs, 'إرسال رابط غير مسموح');
        } catch (error) {
          // لو البوت مش عنده صلاحية timeout، ما نوقف باقي البوت
          console.error('Failed to timeout member:', error);
        }
      }

      const banner = new EmbedBuilder()
        .setColor('#ef4444')
        .setTitle('🚫 ميوت 3 دقائق')
        .setDescription('ممنوع إرسال روابط. تم كتمك لمدة 3 دقائق.')
        .addFields(
          { name: 'المرسل', value: `${message.author.tag}`, inline: false },
          { name: 'السبب', value: 'إرسال رابط غير مسموح', inline: false },
        )
        .setTimestamp();

      // رسالة مخفية للمرسل فقط (DM)
      await message.author.send({ embeds: [banner] }).catch(() => {});

      // رسالة مخفية للأدمن أيضاً (DM للأعضاء اللي عندهم Admin roles من الكاش)
      try {
        const adminMembers = message.guild.members.cache.filter((m) =>
          adminRoleIds.some((rid) => m.roles.cache.has(rid)),
        );
        if (adminMembers.size > 0) {
          const adminBanner = new EmbedBuilder()
            .setColor('#f59e0b')
            .setTitle('🛡️ تنبيه رابط')
            .setDescription('تم كتم شخص بسبب إرسال رابط.')
            .addFields(
              { name: 'المرسل', value: `${message.author.tag}`, inline: false },
              { name: 'مدة الميوت', value: '3 دقائق', inline: false },
            )
            .setTimestamp();
          await Promise.all(
            adminMembers.map((m) => m.send({ embeds: [adminBanner] }).catch(() => {})),
          );
        }
      } catch {
        // تجاهل أي مشاكل أثناء DM للأدمن
      }

      return;
    }

    // --- نظام منع الشتم (Mute 1 دقيقة) ---
    // نستخدم قواعد حدود للكلمات لتقليل false positives مثل كلمة تحتوي "ام" كجزء.
    const swearPatterns = [
      /(?:^|[^\p{L}])امك(?:$|[^\p{L}])/u,
      /(?:^|[^\p{L}])اختك(?:$|[^\p{L}])/u,
      /(?:^|[^\p{L}])ام(?:$|[^\p{L}])/u,
      /(?:^|[^\p{L}])اخت(?:$|[^\p{L}])/u,
    ];

    const matchedSwear = swearPatterns.find((re) => re.test(lower));
    if (matchedSwear) {
      const timeoutMs = 60 * 1000; // دقيقة واحدة

      // ميوت للمرسل
      const member = message.member;
      if (member && typeof member.timeout === 'function') {
        try {
          await member.timeout(timeoutMs, 'استخدام كلمات غير لائقة');
        } catch (error) {
          console.error('Failed to timeout (swear):', error);
        }
      }

      const banner = new EmbedBuilder()
        .setColor('#f59e0b')
        .setTitle('⚠️ إنذار شتم')
        .setDescription('تم كتمك لمدة دقيقة بسبب استخدام كلمات غير لائقة.')
        .addFields(
          { name: 'الكلمة', value: 'ام/امك/اخت/اختك', inline: false },
          { name: 'المدة', value: 'دقيقة واحدة', inline: false },
        )
        .setTimestamp();

      // رسالة خاصة للمنشئ (DM)
      await message.author.send({ embeds: [banner] }).catch(() => {});

      // إشعار خاص للأدمن (DM)
      try {
        const adminMembers = message.guild.members.cache.filter((m) =>
          adminRoleIds.some((rid) => m.roles.cache.has(rid)),
        );
        if (adminMembers.size > 0) {
          const adminBanner = new EmbedBuilder()
            .setColor('#ef4444')
            .setTitle('🛡️ إشعار أدمن: شتم')
            .setDescription('تم رصد شتيمة وتم كتم اللاعب.')
            .addFields(
              { name: 'المرسل', value: message.author.tag, inline: false },
              { name: 'المدة', value: 'دقيقة واحدة', inline: false },
            )
            .setTimestamp();

          await Promise.all(adminMembers.map((m) => m.send({ embeds: [adminBanner] }).catch(() => {})));
        }
      } catch (error) {
        console.error('Failed to notify admins (swear):', error);
      }

      return;
    }

    if (content === 'ادمن') {
      const hasPermission = message.member.roles.cache.hasAny(...allowedRoles);
      if (!hasPermission) return;

      const mainEmbed = new EmbedBuilder()
        .setTitle('🛡️ لوحة تحكم الإدارة الاحترافية')
        .setDescription('مرحباً بك في نظام الإدارة. هذه الرسالة مخفية ولا يراها غيرك.')
        .setColor(0x2b2d31)
        .addFields(
          { name: '👤 المشرف', value: `${message.author.tag}`, inline: true },
          { name: '🌐 السيرفر', value: `${message.guild.name}`, inline: true },
        );

      const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('admin_member_stats').setLabel('احصائيات عضو').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('admin_add_zx').setLabel('ضيف zx').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('admin_remove_zx').setLabel('شيل zx').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('admin_all_members_data').setLabel('بيانات الكل').setStyle(ButtonStyle.Secondary),
      );

      await message.delete().catch(() => {});
      const dashboardMessage = await message.channel.send({
        content: 'تم فتح لوحة التحكم بنجاح.',
        embeds: [mainEmbed],
        components: [row1],
      });
      setTimeout(() => dashboardMessage.delete().catch(() => {}), 300000);
      return;
    }

    if (content.startsWith('يا ريو')) {
      return message.reply(`<@${rioMentionId}>`);
    }

    if (content.startsWith('يا مادارا')) {
      return message.reply(`<@${madaraMentionId}>`);
    }

    if (lower === 'رصيد' || lower === 'rio رصيد') {
      const userData = bankStore.getUserData(message.author.id);
      bankStore.saveBank();
      const embed = createStyledEmbed(client, {
        title: '💰 محفظتك',
        description: `رصيدك الحالي: **${bankStore.formatZX(userData.zx)}**`,
        color: '#FFD700',
        thumbnail: message.author.displayAvatarURL({ dynamic: true }),
        footerText: 'ZX Bank - رصيدك',
      });
      return message.reply({ embeds: [embed] });
    }

    if (lower === 'يومي' || lower === 'rio يومي') {
      const userData = bankStore.getUserData(message.author.id);
      const now = Date.now();
      const lastDaily = userData.lastDaily || 0;
      const timePassed = now - lastDaily;
      const hours24 = 24 * 60 * 60 * 1000;

      if (timePassed < hours24) {
        const remaining = hours24 - timePassed;
        const hours = Math.floor(remaining / (60 * 60 * 1000));
        const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
        const seconds = Math.floor((remaining % (60 * 1000)) / 1000);
        const timeLeft = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('⏰ محاولة مبكرة')
          .setDescription(`تقدر تأخذ اليومية بعد:\n**${timeLeft}**`)
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      userData.lastDaily = now;
      const dailyAmount = Math.floor(Math.random() * (100 - 50 + 1)) + 50;
      userData.zx += dailyAmount;
      bankStore.saveBank();
      const embed = createStyledEmbed(client, {
        title: '🎁 اليومية',
        description: `تم إضافة **${dailyAmount} zx** لرصيدك!`,
        color: '#4CAF50',
        thumbnail: message.author.displayAvatarURL({ dynamic: true }),
        fields: [{ name: 'رصيدك الجديد', value: `**${bankStore.formatZX(userData.zx)}**`, inline: false }],
        footerText: 'ZX Bank - اليومية',
      });
      return message.reply({ embeds: [embed] });
    }

    if (lower.startsWith('تحويل') || lower.startsWith('rio تحويل')) {
      const parts = content.split(/\s+/).slice(1);
      const targetUser = message.mentions.users.first();
      const amount = Number(parts[1] || parts[0]);

      if (!targetUser) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('اختر عضو بالمنشن أولاً.\nمثال: `تحويل @user 50`')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }
      if (targetUser.id === message.author.id) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('ما تقدر تحول رصيد لنفسك!')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }
      if (!Number.isInteger(amount) || amount <= 0) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('اكتب كمية صحيحة أكبر من صفر.')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      const sender = bankStore.getUserData(message.author.id);
      if (sender.zx < amount) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ رصيد غير كافي')
          .setDescription(`رصيدك: **${bankStore.formatZX(sender.zx)}**\nلا يكفي لتحويل **${bankStore.formatZX(amount)}**`)
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      const receiver = bankStore.getUserData(targetUser.id);
      sender.zx -= amount;
      receiver.zx += amount;
      bankStore.saveBank();

      const embed = createStyledEmbed(client, {
        title: '✅ تحويل ناجح',
        color: '#4CAF50',
        thumbnail: targetUser.displayAvatarURL({ dynamic: true }),
        fields: [
          { name: '📤 المبلغ', value: `**${bankStore.formatZX(amount)}**`, inline: true },
          { name: '📥 إلى', value: `**${targetUser.username}**`, inline: true },
          { name: 'رصيدك الجديد', value: `**${bankStore.formatZX(sender.zx)}**`, inline: false },
        ],
        footerText: 'ZX Bank - تحويل',
      });
      return message.reply({ embeds: [embed] });
    }

    if (lower.startsWith('هات')) {
      const parts = content.split(/\s+/).slice(1);
      const targetUser = message.mentions.users.first();
      const amount = Number(parts[1] || parts[0]);

      const hasAdminRole = message.member.roles.cache.some((role) => adminRoleIds.includes(role.id));
      if (!hasAdminRole) {
        return message.reply('❌ هذا الأمر مخصص للإداريين فقط');
      }

      if (!targetUser) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('اختر عضو بالمنشن أولاً.\nمثال: `هات @user 50`')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      if (!Number.isInteger(amount) || amount <= 0) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('اكتب كمية صحيحة أكبر من صفر.')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      const sender = bankStore.getUserData(targetUser.id);
      if (sender.zx < amount) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ رصيد غير كافي')
          .setDescription(`رصيد ${targetUser.username}: **${bankStore.formatZX(sender.zx)}**\nلا يكفي لأخذ **${bankStore.formatZX(amount)}**`)
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      sender.zx -= amount;
      const admin = bankStore.getUserData(message.author.id);
      admin.zx += amount;
      bankStore.saveBank();

      const embed = new EmbedBuilder()
        .setColor('#FF9800')
        .setTitle('⚠️ أخذ عملات')
        .addFields(
          { name: '📤 تم الأخذ', value: `**${bankStore.formatZX(amount)}**`, inline: true },
          { name: '👤 من', value: `**${targetUser.username}**`, inline: true },
          { name: 'رصيد العضو الجديد', value: `**${bankStore.formatZX(sender.zx)}**`, inline: false },
          { name: 'رصيدك الجديد', value: `**${bankStore.formatZX(admin.zx)}**`, inline: false },
        )
        .setFooter({ text: 'ZX Bank' })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (lower.startsWith('خذ')) {
      const parts = content.split(/\s+/).slice(1);
      const targetUser = message.mentions.users.first();
      const amount = Number(parts[1] || parts[0]);

      const hasAdminRole = message.member.roles.cache.some((role) => adminRoleIds.includes(role.id));
      if (!hasAdminRole) {
        return message.reply('❌ هذا الأمر مخصص للإداريين فقط');
      }

      if (!targetUser) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('اختر عضو بالمنشن أولاً.\nمثال: `خذ @user 50`')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      if (!Number.isInteger(amount) || amount <= 0) {
        const embed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ خطأ')
          .setDescription('اكتب كمية صحيحة أكبر من صفر.')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      const receiver = bankStore.getUserData(targetUser.id);
      receiver.zx += amount;
      bankStore.saveBank();

      const embed = new EmbedBuilder()
        .setColor('#4CAF50')
        .setTitle('✅ إضافة عملات')
        .addFields(
          { name: '📥 تم الإضافة', value: `**${bankStore.formatZX(amount)}**`, inline: true },
          { name: '👤 إلى', value: `**${targetUser.username}**`, inline: true },
          { name: 'الرصيد الجديد', value: `**${bankStore.formatZX(receiver.zx)}**`, inline: false },
        )
        .setFooter({ text: 'ZX Bank' })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (lower === 'ريو') {
      const senderMention = `<@${message.author.id}>`;

      if (vipFemaleUserIds.includes(message.author.id)) {
        return message.reply(`👑 هاي سيدتي ${senderMention} ❤️✨`);
      }

      const hasAdminRole = message.member.roles.cache.some((role) => adminRoleIds.includes(role.id));
      if (hasAdminRole) {
        return message.reply(`👑 هاي سيدي ${senderMention} 🔥`);
      }

      return message.reply('وش بدك؟ 🤔');
    }

    if (lower === 'rio' || lower === 'rio help' || lower === 'help rio' || content === 'مساعدة') {
      const embed = new EmbedBuilder()
        .setColor('#2196F3')
        .setTitle('📋 أوامر الأعضاء - ZX Bank')
        .setDescription('الأوامر المتاحة لجميع الأعضاء')
        .addFields(
          { name: '💰 رصيد', value: 'اعرض رصيدك الحالي', inline: false },
          { name: '🎁 يومي', value: 'احصل على مكافأة يومية (مرة كل 24 ساعة)', inline: false },
          { name: '📤 تحويل', value: 'حول رصيد لعضو آخر\n`تحويل @user <الكمية>`', inline: false },
          { name: '🏆 توب', value: 'اعرض قائمة أغنى 5 أعضاء', inline: false },
          { name: '📊 احصائيات', value: 'اعرض احصائياتك أو عضو آخر\n`احصائيات` أو `احصائيات @user`', inline: false },
          { name: '🤖 ريو', value: 'يرد عليك برد ترحيبي حسب رتبتك', inline: false },
          { name: '🌐 الأوامر البديلة', value: '`rio رصيد` - `rio يومي` - `rio top` - `stats`', inline: false },
        )
        .setFooter({ text: 'ZX Bank - أوامر الأعضاء فقط' })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (lower === 'توب' || lower === 'top' || lower === 'rio top') {
      const topPlayers = bankStore.getBankEntries()
        .map(([userId, data]) => ({ userId, zx: data.zx }))
        .sort((a, b) => b.zx - a.zx)
        .slice(0, 5);

      if (topPlayers.length === 0 || topPlayers[0].zx === 0) {
        const embed = new EmbedBuilder()
          .setColor('#FFC107')
          .setTitle('🏆 قائمة الأفضل')
          .setDescription('لا توجد بيانات لأغنياء حالياً')
          .setFooter({ text: 'ZX Bank' })
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      const description = topPlayers.map((player, index) => {
        const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`;
        return `${medal} <@${player.userId}> - **${bankStore.formatZX(player.zx)}**`;
      }).join('\n');

      const embed = createStyledEmbed(client, {
        title: '🏆 قائمة أفضل 5 أغنياء',
        description,
        color: '#FFD700',
        footerText: 'ZX Bank - توب',
      });
      return message.reply({ embeds: [embed] });
    }

    if (content === 'السلام عليكم') {
      return message.reply('وعليكم السلام ورحمة الله وبركاته ❤️');
    }

    if (content === 'كل تبن') {
      return message.reply('كل خرا👀');
    }

    if (lower === 'احصائيات' || lower === 'stats' || lower.startsWith('احصائيات ') || lower.startsWith('stats ')) {
      let targetUser = message.author;
      let targetMember = message.member;

      if (message.mentions.users.size > 0) {
        targetUser = message.mentions.users.first();
        try {
          targetMember = message.mentions.members.first() || await message.guild.members.fetch(targetUser.id);
        } catch (error) {
          return message.reply('❌ لم أستطع جلب بيانات هذا المستخدم');
        }
      }

      const userData = bankStore.getUserData(targetUser.id);
      const allPlayers = bankStore.getBankEntries()
        .map(([userId, data]) => ({ userId, zx: data.zx }))
        .sort((a, b) => b.zx - a.zx);
      const rank = allPlayers.findIndex((player) => player.userId === targetUser.id) + 1 || 'غير مصنف';

      const now = Date.now();
      const lastDaily = userData.lastDaily || 0;
      const timePassed = now - lastDaily;
      const hours24 = 24 * 60 * 60 * 1000;

      let timeLeft = 'متاح الآن ✅';
      if (timePassed < hours24) {
        const remaining = hours24 - timePassed;
        const hours = Math.floor(remaining / (60 * 60 * 1000));
        const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
        const seconds = Math.floor((remaining % (60 * 1000)) / 1000);
        timeLeft = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      }

      const topRole = targetMember.roles.highest;
      const userRole = topRole && topRole.id !== message.guild.id ? `<@&${topRole.id}>` : 'لا توجد رتبة';

      const embed = createStyledEmbed(client, {
        title: message.author.id === targetUser.id ? '📊 احصائياتك' : `📊 احصائيات ${targetUser.username}`,
        color: '#9C27B0',
        thumbnail: targetUser.displayAvatarURL({ dynamic: true }),
        fields: [
          { name: '👤 الاسم', value: `**${targetUser.username}**`, inline: false },
          { name: '💰 رصيدك', value: `**${bankStore.formatZX(userData.zx)}**`, inline: true },
          { name: '🏆 الرتبة', value: `**#${rank}**`, inline: true },
          { name: '🎖️ أعلى رتبة', value: userRole, inline: false },
          { name: '📤 طريقة التحويل', value: '`تحويل @user <الكمية>`', inline: false },
          { name: '⏰ اليومية المتبقية', value: `**${timeLeft}**`, inline: false },
        ],
        footerText: 'ZX Bank - نظام الإحصائيات',
      });
      return message.reply({ embeds: [embed] });
    }
  });
}

module.exports = {
  registerMessageCommands,
};
