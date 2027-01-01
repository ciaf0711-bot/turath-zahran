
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
    GatewayIntentBits.Guilds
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

client.once("clientReady", () => {
  console.log(`Bot Online: ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {
    // نشر لوحة التذاكر
    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === "setup-ticket"
    ) {
      if (!interaction.memberPermissions?.has(
        PermissionFlagsBits.ManageGuild
      )) {
        return interaction.reply({
          content: "ليس لديك صلاحية نشر لوحة التذاكر.",
          ephemeral: true
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0x202225)
        .setTitle("🎟️ | Windy Town (Ticket)")
        .setDescription(
          "**مرحباً بك في نظام التذاكر الخاص بـ Windy Town.**\n\n" +
          "يرجى اختيار القسم المناسب من القائمة بالأسفل لفتح تذكرة.\n\n" +
          "يرجى توضيح طلبك بعد فتح التذكرة وانتظار رد الإدارة."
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

      return interaction.reply({
        embeds: [embed],
        components: [row]
      });
    }

    // اختيار القسم
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "ticket_select"
    ) {
      await interaction.deferReply({ ephemeral: true });

      const selectedType = interaction.values[0];
      const ticketInfo = TICKET_TYPES[selectedType];

      if (!ticketInfo) {
        return interaction.editReply("القسم المحدد غير موجود.");
      }

      const channels = await interaction.guild.channels.fetch();

      const existing = channels.find(channel =>
        channel?.type === ChannelType.GuildText &&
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

      const permissionOverwrites = [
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
        }
      ];

      for (const roleId of new Set([
        STAFF_ROLE_ID,
        OWNER_ROLE_ID
      ].filter(Boolean))) {
        permissionOverwrites.push({
          id: roleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory
          ]
        });
      }

      const channel = await interaction.guild.channels.create({
        name: `${selectedType}-${safeUsername}`,
        type: ChannelType.GuildText,
        topic: `ticket-owner:${interaction.user.id} | ticket-type:${selectedType}`,
        parent: TICKET_CATEGORY_ID || undefined,
        permissionOverwrites
      });

      const ticketEmbed = new EmbedBuilder()
        .setColor(0x202225)
        .setTitle(`${ticketInfo.emoji} ${ticketInfo.label}`)
        .setDescription(
          `مرحباً ${interaction.user}!\n\n` +
          `تم فتح تذكرتك في قسم **${ticketInfo.label}**.\n\n` +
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

    const message =
      "حدث خطأ أثناء تنفيذ الطلب. تأكد من صلاحيات البوت وإعدادات السيرفر.";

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

client.login(process.env.BOT_TOKEN).catch(error => {
  console.error("Bot Login Error:", error);
});
