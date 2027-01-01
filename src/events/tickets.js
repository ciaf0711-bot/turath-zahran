
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");

const CONFIG = {
  SUPPORT: {
    cat: "1452436915780583487",
    role: "1452436536497803394",
    prefix: "مساعدة",
    label: "الدعم الفني"
  },
  APPEAL: {
    cat: "1452436914660577443",
    role: "1452436490410917898",
    prefix: "ملاحظة",
    label: "الاستئناف والملاحظات"
  },
  LOG_CHANNEL: "1452437110077394945",
  ADMIN_ROLES: [
    "1452436555552657541",
    "1452436603413991486",
    "1453030700566577163",
    "1491766671612842004",
    "1452436490410917898",
    "1452436536497803394",
    "1452436538825773197"
  ]
};

// النقاط مؤقتة وتُصفّر عند إعادة تشغيل البوت.
const points = new Map();

function getTicket(channel) {
  if (!channel || !channel.topic) return null;

  const owner = channel.topic.match(/owner:(\d+)/);
  const type = channel.topic.match(/type:(support|appeal)/);
  const claimed = channel.topic.match(/claimed:(\d+|none)/);
  const priority = channel.topic.match(
    /priority:(normal|important|urgent)/
  );

  if (!owner || !type) return null;

  return {
    owner: owner[1],
    type: type[1],
    claimedBy: claimed ? claimed[1] : "none",
    priority: priority ? priority[1] : "normal"
  };
}

async function updateTicket(channel, ticket) {
  await channel.setTopic(
    `owner:${ticket.owner} | type:${ticket.type} | claimed:${ticket.claimedBy} | priority:${ticket.priority}`
  );
}

function isStaff(member) {
  return (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    CONFIG.ADMIN_ROLES.some(role =>
      member.roles.cache.has(role)
    ) ||
    member.roles.cache.has(CONFIG.SUPPORT.role) ||
    member.roles.cache.has(CONFIG.APPEAL.role)
  );
}

async function getStaffMember(interaction) {
  return interaction.guild.members.fetch(interaction.user.id);
}

async function sendLog(guild, description, color = "#0036ff") {
  const logChannel = guild.channels.cache.get(CONFIG.LOG_CHANNEL);

  if (!logChannel || !logChannel.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setDescription(description)
    .setTimestamp();

  await logChannel.send({ embeds: [embed] }).catch(console.error);
}

function ticketButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_claim")
      .setLabel("استلام")
      .setEmoji("📥")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("ticket_unclaim")
      .setLabel("ترك الاستلام")
      .setEmoji("↩️")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("ticket_close")
      .setLabel("إغلاق")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger)
  );
}

module.exports = {
  name: "interactionCreate",

  async execute(interaction) {
    try {
      // لوحة التكتات
      if (
        interaction.isChatInputCommand() &&
        interaction.commandName === "setup-ticket"
      ) {
        const member = await getStaffMember(interaction);

        if (!isStaff(member)) {
          return interaction.reply({
            content: "هذا الأمر مخصص للإدارة.",
            ephemeral: true
          });
        }

        const embed = new EmbedBuilder()
          .setColor("#0036ff")
          .setTitle("🎟️ | Windy Town (Ticket)")
          .setDescription(
            "**مرحبًا بك في نظام التذاكر.**\n\nاختر القسم المناسب من القائمة بالأسفل، وسيتم إنشاء قناة خاصة لمساعدتك."
          );

        const menu = new StringSelectMenuBuilder()
          .setCustomId("ticket_menu")
          .setPlaceholder("Make a selection")
          .addOptions(
            {
              label: "الدعم الفني",
              description: "للاستفسارات والمشكلات الفنية",
              value: "support",
              emoji: "🛠️"
            },
            {
              label: "الاستئناف والملاحظات",
              description: "لتقديم الاستئناف أو الملاحظات",
              value: "appeal",
              emoji: "📝"
            }
          );

        return interaction.reply({
          embeds: [embed],
          components: [
            new ActionRowBuilder().addComponents(menu)
          ]
        });
      }

      // فتح تذكرة
      if (
        interaction.isStringSelectMenu() &&
        interaction.customId === "ticket_menu"
      ) {
        await interaction.deferReply({ ephemeral: true });

        const type = interaction.values[0];
        const selected = CONFIG[type.toUpperCase()];

        if (!selected) {
          return interaction.editReply("القسم غير صحيح.");
        }

        const existing = interaction.guild.channels.cache.find(
          channel => {
            const ticket = getTicket(channel);
            return ticket && ticket.owner === interaction.user.id;
          }
        );

        if (existing) {
          return interaction.editReply(
            `لديك تذكرة مفتوحة بالفعل: ${existing}`
          );
        }

        const channel = await interaction.guild.channels.create({
          name: `${selected.prefix}-${interaction.user.username}`
            .toLowerCase()
            .replace(/[^a-z0-9\u0600-\u06FF-]/g, "-")
            .slice(0, 90),
          type: ChannelType.GuildText,
          parent: selected.cat,
          topic: `owner:${interaction.user.id} | type:${type} | claimed:none | priority:normal`,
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
            {
              id: selected.role,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.ReadMessageHistory
              ]
            }
          ]
        });

        const embed = new EmbedBuilder()
          .setColor("#0036ff")
          .setTitle("🎟️ تذكرتك")
          .setDescription(
            `مرحبًا <@${interaction.user.id}>.\n\nتم إنشاء تذكرتك بنجاح.\n\n**القسم:** ${selected.label}\n**الحالة:** بانتظار الاستلام\n**الأولوية:** عادية\n\nيرجى كتابة تفاصيل طلبك وانتظار أحد أفراد الإدارة.`
          )
          .setTimestamp();

        await channel.send({
          content: `<@&${selected.role}> — <@${interaction.user.id}>`,
          embeds: [embed],
          components: [ticketButtons()]
        });

        await interaction.editReply(
          `تم إنشاء تذكرتك: ${channel}`
        );

        await sendLog(
          interaction.guild,
          `🎟️ تذكرة جديدة: ${channel}\nالعضو: ${interaction.user}\nالقسم: ${selected.label}`
        );

        return;
      }

      // أمر عرض النقاط
      if (
        interaction.isChatInputCommand() &&
        interaction.commandName === "points"
      ) {
        const member = await getStaffMember(interaction);

        if (!isStaff(member)) {
          return interaction.reply({
            content: "هذا الأمر مخصص للإدارة.",
            ephemeral: true
          });
        }

        const target =
          interaction.options.getUser("user") || interaction.user;

        const total = points.get(target.id) || 0;

        return interaction.reply({
          content: `🏆 نقاط ${target}: **${total}**`,
          ephemeral: true
        });
      }

      // أوامر الإدارة داخل التذكرة
      if (interaction.isChatInputCommand()) {
        const command = interaction.commandName;
        const channel = interaction.channel;
        const ticket = getTicket(channel);

        if (!ticket) {
          return interaction.reply({
            content: "هذا الأمر يعمل داخل قناة التذكرة فقط.",
            ephemeral: true
          });
        }

        const member = await getStaffMember(interaction);

        if (!isStaff(member)) {
          return interaction.reply({
            content: "هذا الأمر مخصص للإدارة.",
            ephemeral: true
          });
        }

        if (command === "claim") {
          if (ticket.claimedBy !== "none") {
            return interaction.reply({
              content: `التذكرة مستلمة بالفعل من <@${ticket.claimedBy}>.`,
              ephemeral: true
            });
          }

          ticket.claimedBy = interaction.user.id;
          await updateTicket(channel, ticket);

          points.set(
            interaction.user.id,
            (points.get(interaction.user.id) || 0) + 1
          );

          await interaction.reply(
            `📥 تم استلام التذكرة بواسطة ${interaction.user}.`
          );

          await sendLog(
            interaction.guild,
            `📥 استلام التذكرة ${channel}\nالإداري: ${interaction.user}`
          );
          return;
        }

        if (command === "unclaim") {
          if (ticket.claimedBy !== interaction.user.id) {
            return interaction.reply({
              content: "يمكن للمستلم الحالي فقط ترك التذكرة.",
              ephemeral: true
            });
          }

          ticket.claimedBy = "none";
          await updateTicket(channel, ticket);

          return interaction.reply(
            "↩️ تم ترك استلام التذكرة."
          );
        }

        if (command === "close") {
          await channel.permissionOverwrites.edit(ticket.owner, {
            SendMessages: false
          });

          await interaction.reply("🔒 تم إغلاق التذكرة.");

          await sendLog(
            interaction.guild,
            `🔒 إغلاق التذكرة ${channel}\nبواسطة: ${interaction.user}`
          );
          return;
        }

        if (command === "reopen") {
          await channel.permissionOverwrites.edit(ticket.owner, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
          });

          return interaction.reply("🔓 تم إعادة فتح التذكرة.");
        }

        if (command === "delete") {
          await interaction.reply(
            "🗑️ سيتم حذف التذكرة بعد 3 ثوانٍ."
          );

          await sendLog(
            interaction.guild,
            `🗑️ حذف التذكرة ${channel}\nبواسطة: ${interaction.user}`
          );

          setTimeout(() => {
            channel.delete().catch(console.error);
          }, 3000);
          return;
        }

        if (command === "priority") {
          const level = interaction.options.getString("level");

          ticket.priority = level;
          await updateTicket(channel, ticket);

          const names = {
            normal: "عادية",
            important: "هامة",
            urgent: "مستعجلة"
          };

          return interaction.reply(
            `⚡ تم تغيير أولوية التذكرة إلى **${names[level]}**.`
          );
        }

        if (command === "rename") {
          const name = interaction.options.getString("name")
            .toLowerCase()
            .replace(/[^a-z0-9\u0600-\u06FF-]/g, "-")
            .slice(0, 90);

          await channel.setName(name);
          return interaction.reply("✏️ تم تغيير اسم التذكرة.");
        }

        if (command === "add" || command === "remove") {
          const user = interaction.options.getUser("user");

          if (command === "add") {
            await channel.permissionOverwrites.edit(user.id, {
              ViewChannel: true,
              SendMessages: true,
              ReadMessageHistory: true
            });

            return interaction.reply(
              `➕ تمت إضافة ${user} للتذكرة.`
            );
          }

          await channel.permissionOverwrites.delete(user.id)
            .catch(() => {});

          return interaction.reply(
            `➖ تمت إزالة ${user} من التذكرة.`
          );
        }

        if (command === "transfer") {
          const user = interaction.options.getUser("user");
          const targetMember =
            await interaction.guild.members.fetch(user.id);

          if (!isStaff(targetMember)) {
            return interaction.reply({
              content: "العضو المحدد ليس من طاقم الإدارة.",
              ephemeral: true
            });
          }

          ticket.claimedBy = user.id;
          await updateTicket(channel, ticket);

          return interaction.reply(
            `🔄 تم نقل استلام التذكرة إلى ${user}.`
          );
        }
      }

      // أزرار التذاكر
      if (interaction.isButton()) {
        const channel = interaction.channel;
        const ticket = getTicket(channel);

        if (!ticket) {
          return interaction.reply({
            content: "هذه القناة ليست تذكرة صالحة.",
            ephemeral: true
          });
        }

        const member = await getStaffMember(interaction);

        if (!isStaff(member)) {
          return interaction.reply({
            content: "هذه الأزرار مخصصة للإدارة.",
            ephemeral: true
          });
        }

        if (interaction.customId === "ticket_claim") {
          if (ticket.claimedBy !== "none") {
            return interaction.reply({
              content: `التذكرة مستلمة من <@${ticket.claimedBy}>.`,
              ephemeral: true
            });
          }

          ticket.claimedBy = interaction.user.id;
          await updateTicket(channel, ticket);

          points.set(
            interaction.user.id,
            (points.get(interaction.user.id) || 0) + 1
          );

          await interaction.reply(
            `📥 تم استلام التذكرة بواسطة ${interaction.user}.`
          );

          await sendLog(
            interaction.guild,
            `📥 ${interaction.user} استلم ${channel}`
          );
          return;
        }

        if (interaction.customId === "ticket_unclaim") {
          if (ticket.claimedBy !== interaction.user.id) {
            return interaction.reply({
              content: "أنت لست مستلم هذه التذكرة.",
              ephemeral: true
            });
          }

          ticket.claimedBy = "none";
          await updateTicket(channel, ticket);

          return interaction.reply(
            "↩️ تم ترك استلام التذكرة."
          );
        }

        if (interaction.customId === "ticket_close") {
          await channel.permissionOverwrites.edit(ticket.owner, {
            SendMessages: false
          });

          await interaction.reply("🔒 تم إغلاق التذكرة.");

          await sendLog(
            interaction.guild,
            `🔒 ${interaction.user} أغلق ${channel}`
          );
        }
      }
    } catch (error) {
      console.error("Ticket System Error:", error);

      if (
        interaction.isRepliable() &&
        !interaction.replied &&
        !interaction.deferred
      ) {
        await interaction.reply({
          content: "حدث خطأ أثناء تنفيذ العملية. راجع سجلات البوت.",
          ephemeral: true
        }).catch(() => {});
      }
    }
  }
};
