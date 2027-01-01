
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  StringSelectMenuBuilder,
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
const TICKET_CATEGORY_ID = process.env.TICKET_CATEGORY_ID;

const TICKET_TYPES = {
  support: {
    label: "الدعم الفني",
    emoji: "🛠️",
    description: "للمساعدة والاستفسارات التقنية."
  },
  store: {
    label: "تعويض من المتجر",
    emoji: "🛒",
    description: "لطلب تعويض متعلق بالمتجر."
  },
  programming: {
    label: "مشكلة برمجة",
    emoji: "💻",
    description: "للإبلاغ عن مشكلة برمجية."
  },
  complaint: {
    label: "شكوى",
    emoji: "⚠️",
    description: "لتقديم شكوى للإدارة."
  }
};

client.once("ready", () => {
  console.log(`Bot Online: ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {

    // أمر نشر لوحة التذاكر
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName !== "setup-ticket") return;

      const embed = new EmbedBuilder()
        .setColor(0x202225)
        .setTitle("🎟️ | Windy Town (Ticket)")
        .setDescription(
          "**مرحباً بك في نظام التذاكر الخاص بـ Windy Town.**\n\n" +
          "الرجاء اختيار القسم المناسب من القائمة بالأسفل لفتح تذكرة.\n\n" +
          "يرجى توضيح طلبك بعد فتح التذكرة، وسيتم الرد عليك من قبل الإدارة."
        )
        .setFooter({
          text: "Windy Town • Ticket System"
        });

      const menu = new StringSelectMenuBuilder()
        .setCustomId("ticket_select")
        .setPlaceholder("Make a selection")
        .addOptions(
          Object.entries(TICKET_TYPES).map(([value, type]) => ({
            label: type.label,
            description: type.description,
            value,
            emoji: type.emoji
          }))
        );

      const row = new ActionRowBuilder().addComponents(menu);

      await interaction.reply({
        embeds: [embed],
        components: [row]
      });

      return;
    }

    // اختيار قسم التذكرة
    if (interaction.isStringSelectMenu()) {
      if (interaction.customId !== "ticket_select") return;

      await interaction.deferReply({ ephemeral: true });

      const selectedType = interaction.values[0];
      const ticketInfo = TICKET_TYPES[selectedType];

      if (!ticketInfo) {
        return interaction.editReply("القسم المحدد غير موجود.");
      }

      const channels = await interaction.guild.channels.fetch();

      const existing = channels.find(channel =>
        channel.type === ChannelType.GuildText &&
        channel.topic?.includes(`ticket-owner:${interaction.user.id}`)
      );

      if (existing) {
        return interaction.editReply(
          `لديك تذكرة مفتوحة بالفعل: ${existing}`
        );
      }

      const safeUsername = interaction.user.username
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 15) || "user";

      const channel = await interaction.guild.channels.create({
        name: `${selectedType}-${safeUsername}`,
        type: ChannelType.GuildText,
        topic: `ticket-owner:${interaction.user.id} | ticket-type:${selectedType}`,
        parent: TICKET_CATEGORY_ID || undefined,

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
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.AttachFiles,
              PermissionFlagsBits.EmbedLinks
            ]
          },
          ...(STAFF_ROLE_ID ? [{
            id: STAFF_ROLE_ID,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory
            ]
          }] : []),
          ...(OWNER_ROLE_ID && OWNER_ROLE_ID !== STAFF_ROLE_ID ? [{
            id: OWNER_ROLE_ID,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory
            ]
          }] : [])
        ]
      });

      const ticketEmbed = new EmbedBuilder()
        .setColor(0x202225)
        .setTitle(`${ticketInfo.emoji} ${ticketInfo.label}`)
        .setDescription(
          `مرحباً ${interaction.user}!\n\n` +
          `تم فتح تذكرتك في قسم **${ticketInfo.label}**.\n` +
          "يرجى كتابة تفاصيل طلبك وانتظار رد الإدارة."
        )
        .addFields(
          {
            name: "صاحب التذكرة",
            value: `${interaction.user}`,
            inline: true
          },
          {
            name: "القسم",
            value: ticketInfo.label,
            inline: true
          }
        )
        .setFooter({
          text: "Windy Town • Ticket System"
        })
        .setTimestamp();

      await channel.send({
        content: `${interaction.user}`,
        embeds: [ticketEmbed]
      });

      return interaction.editReply(
        `✅ تم إنشاء تذكرتك بنجاح: ${channel}`
      );
    }

  } catch (error) {
    console.error("Ticket System Error:", error);

    const message = "حدث خطأ أثناء تنفيذ الطلب. تأكد من صلاحيات البوت.";

    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message).catch(() => {});
    } else {
      await interaction.reply({
        content: message,
        ephemeral: true
      }).catch(() => {});
    }
  }
});

client.login(process.env.BOT_TOKEN);
