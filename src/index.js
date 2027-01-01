
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ],
  partials: [Partials.Channel]
});

const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID;
const OWNER_ROLE_ID = process.env.OWNER_ROLE_ID;

client.once("ready", () => {
  console.log(`Bot Online: ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {
    if (!interaction.isButton()) return;

    if (interaction.customId === "open_ticket") {
      const existing = interaction.guild.channels.cache.find(
        channel =>
          channel.topic === `ticket-owner:${interaction.user.id}`
      );

      if (existing) {
        return interaction.reply({
          content: `لديك تذكرة مفتوحة بالفعل: ${existing}`,
          ephemeral: true
        });
      }

      const channel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username}`,
        type: ChannelType.GuildText,
        topic: `ticket-owner:${interaction.user.id}`,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: interaction.user.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory
            ]
          },
          ...(STAFF_ROLE_ID ? [{
            id: STAFF_ROLE_ID,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory
            ]
          }] : [])
        ]
      });

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🎫 تذكرة جديدة")
        .setDescription("مرحباً بك! اكتب تفاصيل طلبك وسيتم خدمتك.");

      await channel.send({
        content: `${interaction.user}`,
        embeds: [embed]
      });

      return interaction.reply({
        content: `تم إنشاء تذكرتك: ${channel}`,
        ephemeral: true
      });
    }
  } catch (error) {
    console.error(error);

    if (!interaction.replied) {
      await interaction.reply({
        content: "حدث خطأ أثناء تنفيذ الطلب.",
        ephemeral: true
      }).catch(() => {});
    }
  }
});

client.login(process.env.BOT_TOKEN);
