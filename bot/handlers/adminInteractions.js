const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  Events,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');

const commands = [{
  name: 'admin',
  description: 'فتح لوحة تحكم الإدارة (للأدمن فقط)',
}];

function registerAdminInteractions(client, { allowedRoles, bankStore }) {
  const buildBanner = ({ type = 'info', title, description, fields = [] }) => {
    const colorMap = {
      success: 0x22c55e,
      error: 0xef4444,
      info: 0x3b82f6,
      warning: 0xf59e0b,
    };
    const iconMap = {
      success: '✅',
      error: '❌',
      info: '📌',
      warning: '⚠️',
    };

    const embed = new EmbedBuilder()
      .setColor(colorMap[type] || colorMap.info)
      .setTitle(`${iconMap[type] || iconMap.info} ${title}`)
      .setDescription(description)
      .setTimestamp();

    if (fields.length > 0) embed.addFields(fields);
    return embed;
  };

  const ephemeralBannerReply = (interaction, banner) => {
    if (interaction.deferred || interaction.replied) {
      return interaction.followUp({ embeds: [banner], ephemeral: true });
    }
    return interaction.reply({ embeds: [banner], ephemeral: true });
  };

  const getTargetUserId = (rawValue) => {
    const value = (rawValue || '').trim();
    const mentionMatch = value.match(/^<@!?(\d+)>$/);
    if (mentionMatch) return mentionMatch[1];
    if (/^\d+$/.test(value)) return value;
    return null;
  };

  const getRemainingDaily = (lastDaily = 0) => {
    const now = Date.now();
    const hours24 = 24 * 60 * 60 * 1000;
    const timePassed = now - lastDaily;
    if (timePassed >= hours24) return 'متاح الآن ✅';
    const remaining = hours24 - timePassed;
    const hours = Math.floor(remaining / (60 * 60 * 1000));
    const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
    const seconds = Math.floor((remaining % (60 * 1000)) / 1000);
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand() && interaction.commandName === 'admin') {
        const hasPermission = interaction.member.roles.cache.hasAny(...allowedRoles);
        if (!hasPermission) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'error',
            title: 'لا توجد صلاحية',
            description: 'عذراً، لا تمتلك الرتب المطلوبة لاستخدام هذه اللوحة.',
          }));
        }

        const dashboardEmbed = new EmbedBuilder()
          .setTitle('🛡️ لوحة إدارة السيرفر')
          .setDescription('أهلاً بك. هذه اللوحة خاصة وسرية، يمكنك التحكم في السيرفر من الأزرار أدناه.')
          .setColor(0x00AE86)
          .setFooter({ text: 'نظام كاندل للحماية 🛡️' })
          .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId('admin_member_stats').setLabel('احصائيات عضو').setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId('admin_add_zx').setLabel('ضيف zx').setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId('admin_remove_zx').setLabel('شيل zx').setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId('admin_all_members_data').setLabel('بيانات الكل').setStyle(ButtonStyle.Secondary),
        );

        return interaction.reply({
          embeds: [dashboardEmbed],
          components: [row],
          ephemeral: true,
        });
      }

      if (!interaction.isButton() && !interaction.isStringSelectMenu() && !interaction.isModalSubmit()) {
        return;
      }

      const hasPermission = interaction.member.roles.cache.hasAny(...allowedRoles);
      if (!hasPermission) {
        return ephemeralBannerReply(interaction, buildBanner({
          type: 'error',
          title: 'لا توجد صلاحية',
          description: 'لا تملك صلاحية الوصول لهذه اللوحة.',
        }));
      }

      if (interaction.isButton() && interaction.customId === 'admin_member_stats') {
        const modal = new ModalBuilder().setCustomId('member_stats_modal').setTitle('احصائيات عضو البنك');
        const targetInput = new TextInputBuilder()
          .setCustomId('target_id')
          .setLabel('منشن أو ID العضو')
          .setPlaceholder('مثال: @user أو 123456789')
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(targetInput),
        );
        return interaction.showModal(modal);
      }

      if (interaction.isButton() && interaction.customId === 'admin_all_members_data') {
        await interaction.deferReply({ ephemeral: true });

        let members;
        let usedCacheFallback = false;
        try {
          members = await Promise.race([
            interaction.guild.members.fetch(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('MEMBERS_FETCH_TIMEOUT')), 8000)),
          ]);
        } catch (error) {
          members = interaction.guild.members.cache;
          usedCacheFallback = true;
        }

        const bankMap = new Map(bankStore.getBankEntries());
        const sortableMembers = members
          .filter((member) => !member.user.bot)
          .map((member) => {
            const stored = bankMap.get(member.id) || { zx: 0, lastDaily: 0 };
            return {
              id: member.id,
              name: member.user.username,
              zx: stored.zx || 0,
              lastDaily: stored.lastDaily || 0,
            };
          })
          .sort((a, b) => b.zx - a.zx);

        if (sortableMembers.length === 0) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'warning',
            title: 'لا يوجد أعضاء',
            description: 'لم يتم العثور على أعضاء داخل السيرفر.',
          }));
        }

        const lines = sortableMembers.map((member, index) => {
          const dailyText = getRemainingDaily(member.lastDaily);
          return `${index + 1}. <@${member.id}> | **${member.name}** | 💰 ${bankStore.formatZX(member.zx)} | ⏰ ${dailyText}`;
        });

        const chunks = [];
        let current = '';
        for (const line of lines) {
          if ((current + '\n' + line).length > 3500) {
            chunks.push(current);
            current = line;
          } else {
            current = current ? `${current}\n${line}` : line;
          }
        }
        if (current) chunks.push(current);

        const summaryDescription = usedCacheFallback
          ? `تم جلب بيانات **${sortableMembers.length}** عضو من الكاش فقط.\nفعّل **Server Members Intent** للحصول على كل الأعضاء بدقة أعلى.`
          : `تم جلب بيانات **${sortableMembers.length}** عضو (بدون البوتات).`;

        const summaryBanner = buildBanner({
          type: 'success',
          title: 'بيانات أعضاء السيرفر',
          description: summaryDescription,
        });
        await interaction.editReply({ embeds: [summaryBanner] });

        for (let i = 0; i < chunks.length; i += 1) {
          const pageBanner = buildBanner({
            type: 'info',
            title: `صفحة ${i + 1} من ${chunks.length}`,
            description: chunks[i],
          });
          await interaction.followUp({ embeds: [pageBanner], ephemeral: true });
        }
        return;
      }

      if (interaction.isButton() && interaction.customId === 'admin_add_zx') {
        const modal = new ModalBuilder().setCustomId('add_zx_modal').setTitle('إضافة zx لعضو');
        const targetInput = new TextInputBuilder()
          .setCustomId('target_id')
          .setLabel('منشن أو ID العضو')
          .setPlaceholder('مثال: @user أو 123456789')
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        const amountInput = new TextInputBuilder()
          .setCustomId('amount')
          .setLabel('الكمية')
          .setPlaceholder('مثال: 50')
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(targetInput),
          new ActionRowBuilder().addComponents(amountInput),
        );
        return interaction.showModal(modal);
      }

      if (interaction.isButton() && interaction.customId === 'admin_remove_zx') {
        const modal = new ModalBuilder().setCustomId('remove_zx_modal').setTitle('سحب zx من عضو');
        const targetInput = new TextInputBuilder()
          .setCustomId('target_id')
          .setLabel('منشن أو ID العضو')
          .setPlaceholder('مثال: @user أو 123456789')
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        const amountInput = new TextInputBuilder()
          .setCustomId('amount')
          .setLabel('الكمية')
          .setPlaceholder('مثال: 50')
          .setStyle(TextInputStyle.Short)
          .setRequired(true);

        modal.addComponents(
          new ActionRowBuilder().addComponents(targetInput),
          new ActionRowBuilder().addComponents(amountInput),
        );
        return interaction.showModal(modal);
      }

      if (interaction.isModalSubmit() && interaction.customId === 'member_stats_modal') {
        const rawTarget = interaction.fields.getTextInputValue('target_id');
        const targetId = getTargetUserId(rawTarget);
        if (!targetId) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'error',
            title: 'مدخل غير صحيح',
            description: 'اكتب منشن أو ID صحيح.',
          }));
        }

        const userData = bankStore.getUserData(targetId);
        const allPlayers = bankStore.getBankEntries()
          .map(([userId, data]) => ({ userId, zx: data.zx }))
          .sort((a, b) => b.zx - a.zx);
        const rank = allPlayers.findIndex((player) => player.userId === targetId) + 1 || 'غير مصنف';
        const timeLeft = getRemainingDaily(userData.lastDaily || 0);

        return ephemeralBannerReply(interaction, buildBanner({
          type: 'info',
          title: `احصائيات ${targetId}`,
          description: `بيانات العضو <@${targetId}>`,
          fields: [
            { name: 'الرصيد', value: `**${bankStore.formatZX(userData.zx)}**`, inline: true },
            { name: 'الرتبة', value: `**#${rank}**`, inline: true },
            { name: 'اليومية المتبقية', value: `**${timeLeft}**`, inline: false },
          ],
        }));
      }

      if (interaction.isModalSubmit() && interaction.customId === 'add_zx_modal') {
        const rawTarget = interaction.fields.getTextInputValue('target_id');
        const targetId = getTargetUserId(rawTarget);
        const amount = Number(interaction.fields.getTextInputValue('amount'));

        if (!targetId) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'error',
            title: 'مدخل غير صحيح',
            description: 'اكتب منشن أو ID صحيح.',
          }));
        }
        if (!Number.isInteger(amount) || amount <= 0) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'error',
            title: 'كمية غير صالحة',
            description: 'اكتب كمية صحيحة أكبر من صفر.',
          }));
        }

        const targetData = bankStore.getUserData(targetId);
        targetData.zx += amount;
        bankStore.saveBank();
        return ephemeralBannerReply(interaction, buildBanner({
          type: 'success',
          title: 'تمت الإضافة بنجاح',
          description: `تم إضافة **${bankStore.formatZX(amount)}** للعضو <@${targetId}>.`,
          fields: [
            { name: 'الرصيد الجديد', value: `**${bankStore.formatZX(targetData.zx)}**`, inline: true },
          ],
        }));
      }

      if (interaction.isModalSubmit() && interaction.customId === 'remove_zx_modal') {
        const rawTarget = interaction.fields.getTextInputValue('target_id');
        const targetId = getTargetUserId(rawTarget);
        const amount = Number(interaction.fields.getTextInputValue('amount'));

        if (!targetId) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'error',
            title: 'مدخل غير صحيح',
            description: 'اكتب منشن أو ID صحيح.',
          }));
        }
        if (!Number.isInteger(amount) || amount <= 0) {
          return ephemeralBannerReply(interaction, buildBanner({
            type: 'error',
            title: 'كمية غير صالحة',
            description: 'اكتب كمية صحيحة أكبر من صفر.',
          }));
        }

        const targetData = bankStore.getUserData(targetId);
        targetData.zx = Math.max(0, targetData.zx - amount);
        bankStore.saveBank();
        return ephemeralBannerReply(interaction, buildBanner({
          type: 'success',
          title: 'تم السحب بنجاح',
          description: `تم سحب **${bankStore.formatZX(amount)}** من العضو <@${targetId}>.`,
          fields: [
            { name: 'الرصيد الجديد', value: `**${bankStore.formatZX(targetData.zx)}**`, inline: true },
          ],
        }));
      }
    } catch (error) {
      console.error('admin interaction error:', error);
      const errorBanner = buildBanner({
        type: 'error',
        title: 'فشل التنفيذ',
        description: 'حدث خطأ أثناء تنفيذ التفاعل. حاول مرة أخرى.',
      });
      if (interaction.deferred || interaction.replied) {
        return interaction.followUp({ embeds: [errorBanner], ephemeral: true }).catch(() => {});
      }
      return interaction.reply({ embeds: [errorBanner], ephemeral: true }).catch(() => {});
    }
  });
}

module.exports = {
  commands,
  registerAdminInteractions,
};
