
const {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require("discord.js");

const fs = require("fs");
const path = require("path");

const CONFIG_PATH = path.join(__dirname, "config.json");
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));

function saveConfig() {
  fs.writeFileSync(
    CONFIG_PATH,
    JSON.stringify(config, null, 2),
    "utf8"
  );
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const PREFIX = config.prefix || "-";
const activeCreations = new Set();

function isAdmin(member) {
  if (member.permissions.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  return (config.adminRoleIds || []).some(id =>
    member.roles.cache.has(id)
  );
}

async function ask(message, question) {
  await message.channel.send(question);

  const collected = await message.channel.awaitMessages({
    filter: m => m.author.id === message.author.id,
    max: 1,
    time: 60000
  });

  return collected.first()?.content?.trim() || null;
}

client.once("ready", () => {
  console.log(`Bot online: ${client.user.tag}`);
  client.user.setActivity("نظام التذاكر");
});

client.on("messageCreate", async message => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const command = message.content.slice(PREFIX.length).trim();

  if (command === "المساعدة!") {
    return message.reply(
      "**أوامر نظام التذاكر:**\n" +
      "`-لوحة التذاكر!`\n" +
      "`-اضافة تذكرة`\n" +
      "`-حذف تذكرة`\n" +
      "`-تعديل تذكرة`\n" +
      "`-قائمة التذاكر`"
    );
  }

  if (command === "اضافة تذكرة") {
    if (!isAdmin(message.member)) {
      return message.reply("ليس لديك صلاحية استخدام هذا الأمر.");
    }

    if (activeCreations.has(message.author.id)) {
      return message.reply("لديك عملية إنشاء تذكرة قيد التنفيذ.");
    }

    activeCreations.add(message.author.id);

    try {
      const name = await ask(
        message,
        "🎫 ما اسم نوع التذكرة؟"
      );

      if (!name) return message.reply("انتهى الوقت أو تم إلغاء العملية.");

      const roleInput = await ask(
        message,
        "👮 اذكر الرتبة المسؤولة عن التذكرة أو أرسل ID الرتبة."
      );

      if (!roleInput) return message.reply("انتهى الوقت أو تم إلغاء العملية.");

      const roleId = roleInput.replace(/[<@&>]/g, "");
      const role = await message.guild.roles.fetch(roleId).catch(() => null);

      if (!role) {
        return message.reply("لم أتمكن من العثور على الرتبة.");
      }

      const buttonLabel = await ask(
        message,
        "🔘 ما اسم الزر الذي سيظهر للأعضاء؟"
      );

      if (!buttonLabel) return message.reply("انتهى الوقت أو تم إلغاء العملية.");

      const id = `${Date.now()}`;

      config.ticketTypes.push({
        id,
        name,
        roleId: role.id,
        buttonLabel: buttonLabel.slice(0, 80)
      });

      saveConfig();

      return message.reply(
        `✅ تمت إضافة نوع التذكرة بنجاح!\n` +
        `**الاسم:** ${name}\n` +
        `**الرتبة:** ${role}\n` +
        `**الزر:** ${buttonLabel}\n` +
        `استخدم \`-لوحة التذاكر!\` لنشر اللوحة.`
      );
    } catch (error) {
      console.error(error);
      return message.reply("حدث خطأ أثناء إنشاء التذكرة.");
    } finally {
      activeCreations.delete(message.author.id);
    }
  }

  if (command === "قائمة التذاكر") {
    if (!isAdmin(message.member)) {
      return message.reply("ليس لديك صلاحية.");
    }

    if (!config.ticketTypes.length) {
      return message.reply("لا توجد أنواع تذاكر مضافة.");
    }

    const list = config.ticketTypes.map((t, i) =>
      `**${i + 1}. ${t.name}**\nالمعرف: \`${t.id}\`\nالرتبة: <@&${t.roleId}>`
    ).join("\n\n");

    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle("🎫 أنواع التذاكر")
          .setDescription(list)
          .setColor(0x202020)
      ]
    });
  }

  if (command === "حذف تذكرة") {
    if (!isAdmin(message.member)) {
      return message.reply("ليس لديك صلاحية.");
    }

    const input = await ask(
      message,
      "أرسل معرف نوع التذكرة الذي تريد حذفه. استخدم `-قائمة التذاكر` لمعرفة المعرفات."
    );

    if (!input) return message.reply("انتهى الوقت.");

    const index = config.ticketTypes.findIndex(t => t.id === input);

    if (index === -1) {
      return message.reply("لم يتم العثور على نوع التذكرة.");
    }

    const removed = config.ticketTypes.splice(index, 1)[0];
    saveConfig();

    return message.reply(`✅ تم حذف نوع التذكرة: **${removed.name}**`);
  }

  if (command === "تعديل تذكرة") {
    if (!isAdmin(message.member)) {
      return message.reply("ليس لديك صلاحية.");
    }

    const input = await ask(message, "أرسل معرف نوع التذكرة المراد تعديله.");

    if (!input) return message.reply("انتهى الوقت.");

    const ticket = config.ticketTypes.find(t => t.id === input);

    if (!ticket) return message.reply("نوع التذكرة غير موجود.");

    const newName = await ask(message, "أرسل الاسم الجديد للتذكرة.");

    if (!newName) return message.reply("انتهى الوقت.");

    const roleInput = await ask(message, "أرسل الرتبة الجديدة أو ID الرتبة.");

    if (!roleInput) return message.reply("انتهى الوقت.");

    const roleId = roleInput.replace(/[<@&>]/g, "");
    const role = await message.guild.roles.fetch(roleId).catch(() => null);

    if (!role) return message.reply("الرتبة غير موجودة.");

    const newLabel = await ask(message, "أرسل اسم الزر الجديد.");

    if (!newLabel) return message.reply("انتهى الوقت.");

    ticket.name = newName;
    ticket.roleId = role.id;
    ticket.buttonLabel = newLabel.slice(0, 80);

    saveConfig();

    return message.reply("✅ تم تعديل نوع التذكرة بنجاح.");
  }

  if (command === "لوحة التذاكر!") {
    if (!isAdmin(message.member)) {
      return message.reply("ليس لديك صلاحية.");
    }

    if (!config.ticketTypes.length) {
      return message.reply("أضف نوع تذكرة أولاً باستخدام `-اضافة تذكرة`.");
    }

    const embed = new EmbedBuilder()
      .setTitle("🎫 مركز التذاكر")
      .setDescription(
        "مرحباً بك!\nاختر نوع التذكرة المناسب من الأزرار أدناه، وسيتم إنشاء قناة خاصة بك."
      )
      .setColor(0x202020)
      .setFooter({ text: "Ticket Support System" });

    const rows = [];

    for (let i = 0; i < config.ticketTypes.length; i += 5) {
      const row = new ActionRowBuilder();

      config.ticketTypes.slice(i, i + 5).forEach(ticket => {
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`ticket_open_${ticket.id}`)
            .setLabel(ticket.buttonLabel)
            .setStyle(ButtonStyle.Primary)
            .setEmoji("🎫")
        );
      });

      rows.push(row);
    }

    return message.channel.send({
      embeds: [embed],
      components: rows
    });
  }
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isButton()) return;
  if (!interaction.customId.startsWith("ticket_open_")) return;

  await interaction.deferReply({ ephemeral: true });

  try {
    const ticketId = interaction.customId.replace("ticket_open_", "");
    const ticket = config.ticketTypes.find(t => t.id === ticketId);

    if (!ticket) {
      return interaction.editReply("نوع التذكرة لم يعد موجوداً.");
    }

    const existing = interaction.guild.channels.cache.find(channel =>
      channel.topic === `ticket-owner:${interaction.user.id}`
    );

    if (existing) {
      return interaction.editReply(
        `لديك تذكرة مفتوحة بالفعل: ${existing}`
      );
    }

    const role = await interaction.guild.roles.fetch(ticket.roleId).catch(() => null);

    if (!role) {
      return interaction.editReply("الرتبة المسؤولة غير موجودة.");
    }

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
          PermissionFlagsBits.AttachFiles
        ]
      },
      {
        id: role.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ReadMessageHistory
        ]
      }
    ];

    const options = {
      name: `ticket-${interaction.user.username}`
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .slice(0, 90),
      type: ChannelType.GuildText,
      topic: `ticket-owner:${interaction.user.id}`,
      permissionOverwrites
    };

    if (config.ticketCategoryId) {
      const category = interaction.guild.channels.cache.get(
        config.ticketCategoryId
      );

      if (category?.type === ChannelType.GuildCategory) {
        options.parent = category.id;
      }
    }

    const channel = await interaction.guild.channels.create(options);

    config.ticketCounter = (config.ticketCounter || 0) + 1;
    saveConfig();

    const embed = new EmbedBuilder()
      .setTitle(`🎫 ${ticket.name}`)
      .setDescription(
        `مرحباً ${interaction.user}!\n` +
        `تم فتح تذكرتك بنجاح.\n\n` +
        `**القسم:** ${ticket.name}\n` +
        `**المسؤولون:** ${role}\n` +
        `**رقم التذكرة:** ${config.ticketCounter}`
      )
      .setColor(0x202020);

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("ticket_close")
        .setLabel("إغلاق التذكرة")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({
      content: `${interaction.user} | ${role}`,
      embeds: [embed],
      components: [closeRow]
    });

    await interaction.editReply(`✅ تم فتح تذكرتك: ${channel}`);
  } catch (error) {
    console.error(error);
    await interaction.editReply("حدث خطأ أثناء فتح التذكرة. تحقق من صلاحيات البوت.");
  }
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isButton()) return;
  if (interaction.customId !== "ticket_close") return;

  const ownerId = interaction.channel.topic?.replace("ticket-owner:", "");
  const isOwner = interaction.user.id === ownerId;
  const isStaff = interaction.memberPermissions?.has(
    PermissionFlagsBits.ManageChannels
  );

  if (!isOwner && !isStaff) {
    return interaction.reply({
      content: "ليس لديك صلاحية إغلاق هذه التذكرة.",
      ephemeral: true
    });
  }

  await interaction.reply("🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ.");

  setTimeout(() => {
    interaction.channel.delete().catch(console.error);
  }, 5000);
});

client.login(process.env.DISCORD_TOKEN || config.token);
