const { EmbedBuilder } = require('discord.js');

const defaultEmbedIcon = 'https://cdn.discordapp.com/embed/avatars/0.png';

function getBotIcon(client) {
  return client && client.user ? client.user.displayAvatarURL({ dynamic: true }) : defaultEmbedIcon;
}

function createStyledEmbed(client, {
  title,
  description,
  color = '#8A2BE2',
  thumbnail,
  image = null,
  footerText = 'ZX Bank',
  fields = [],
} = {}) {
  const botIcon = getBotIcon(client);
  const embed = new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: 'ZX Bank', iconURL: botIcon })
    .setTitle(title)
    .setFooter({ text: footerText, iconURL: botIcon })
    .setTimestamp();

  if (description) embed.setDescription(description);
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);
  if (fields.length > 0) embed.addFields(fields);

  return embed;
}

module.exports = {
  getBotIcon,
  createStyledEmbed,
};
