
const {
  Client,
  GatewayIntentBits,
  Events,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");

// =====================================
// BOT CONFIGURATION
// =====================================

const CONFIG = {
  SUPPORT_CATEGORY: "1452436915780583487",
  SUPPORT_ROLE: "1452436536497803394",

  APPEAL_CATEGORY: "1452436914660577443",
  APPEAL_ROLE: "1452436490410917898",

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

const TOKEN = process.env.BOT_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error("Missing BOT_TOKEN, CLIENT_ID or GUILD_ID.");
  process.exit(1);
}

// =====================================
// CLIENT
// =====================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

const staffPoints = new Map();

// =====================================
// SLASH COMMANDS
// =====================================

const commands = [
  new SlashCommandBuilder()
    .setName("setup-ticket")
    .setDescription("Create the ticket panel"),

  new SlashCommandBuilder()
    .setName("claim")
    .setDescription("Claim this ticket"),

  new SlashCommandBuilder()
    .setName("unclaim")
    .setDescription("Release this ticket"),

  new SlashCommandBuilder()
    .setName("close")
    .setDescription("Close this ticket"),

  new SlashCommandBuilder()
    .setName("reopen")
    .setDescription("Reopen this ticket"),

  new SlashCommandBuilder()
    .setName("delete")
    .setDescription("Delete this ticket"),

  new SlashCommandBuilder()
    .setName("priority")
    .setDescription("Change ticket priority")
    .addStringOption(option =>
      option.setName("level")
        .setDescription("Choose priority")
        .setRequired(true)
        .addChoices(
          { name: "Normal", value: "normal" },
          { name: "Important", value: "important" },
          { name: "Urgent", value: "urgent" }
        )
    ),

  new SlashCommandBuilder()
    .setName("rename")
    .setDescription("Rename this ticket")
    .addStringOption(option =>
      option.setName("name")
        .setDescription("New ticket name")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("add")
    .setDescription("Add a member to this ticket")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Member")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remove a member from this ticket")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Member")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("transfer")
    .setDescription("Transfer ticket to a staff member")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Staff member")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("points")
    .setDescription("View staff points")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Staff member")
        .setRequired(false)
    )
].map(command => command.toJSON());

// =====================================
// HELPERS
// =====================================

function isStaff(member) {
  if (!member?.roles?.cache) return false;

  return member.roles.cache.some(role =>
    CONFIG.ADMIN_ROLES.includes(role.id)
  );
}

function makeEmbed(title, description, color = 0x252525) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "Ticket Management System" })
    .setTimestamp();
}

function getTicket(channel) {
  const topic = channel?.topic || "";

  const get = key => {
    const match = topic.match(
      new RegExp(`(?:^|;)${key}=([^;]*)`)
    );
    return match ? match[1] : null;
  };

  return {
    owner: get("owner"),
    type: get("type"),
    claimed: get("claimed"),
    priority: get("priority") || "normal",
    closed: get("closed") === "1"
  };
}

async function saveTicket(channel, changes) {
  const old = getTicket(channel);
  const data = { ...old, ...changes };

  await channel.setTopic(
    `owner=${data.owner}` +
    `;type=${data.type}` +
    `;claimed=${data.claimed || "none"}` +
    `;priority=${data.priority}` +
    `;closed=${data.closed ? "1" : "0"}`
  );
}

async function logAction(guild, description) {
  const channel = await guild.channels
    .fetch(CONFIG.LOG_CHANNEL)
    .catch(() => null);

  if (!channel?.isTextBased()) return;

  await channel.send({
    embeds: [
      makeEmbed("Ticket Activity", description)
    ]
  }).catch(console.error);
}

function validTicket(channel) {
  const data = getTicket(channel);
  return Boolean(data.owner && data.type);
}

async function staffOnly(interaction) {
  if (isStaff(interaction.member)) return true;

  await interaction.reply({
    content: "You do not have permission to use this command.",
    ephemeral: true
  });

  return false;
}

// =====================================
// CREATE TICKET
// =====================================

async function createTicket(interaction, type) {
  const settings = type === "support"
    ? {
        category: CONFIG.SUPPORT_CATEGORY,
        role: CONFIG.SUPPORT_ROLE,
        name: "support"
      }
    : type === "appeal"
      ? {
          category: CONFIG.APPEAL_CATEGORY,
          role: CONFIG.APPEAL_ROLE,
          name: "appeal"
        }
      : null;

  if (!settings) {
    return interaction.reply({
      content: "Invalid ticket type.",
      ephemeral: true
    });
  }

  const existing = interaction.guild.channels.cache.find(channel => {
    if (channel.type !== ChannelType.GuildText) return false;

    const data = getTicket(channel);

    return data.owner === interaction.user.id &&
      data.type === type &&
      !data.closed;
  });

  if (existing) {
    return interaction.reply({
      content: `You already have an open ticket: ${existing}`,
      ephemeral: true
    });
  }

  const category = await interaction.guild.channels
    .fetch(settings.category)
    .catch(() => null);

  if (!category || category.type !== ChannelType.GuildCategory) {
    return interaction.reply({
      content: "Ticket category was not found. Check the category ID.",
      ephemeral: true
    });
  }

  const staffRole = await interaction.guild.roles
    .fetch(settings.role)
    .catch(() => null);

  if (!staffRole) {
    return interaction.reply({
      content: "Ticket staff role was not found. Check the role ID.",
      ephemeral: true
    });
  }

  const safeName = interaction.user.username
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 70) || "member";

  const channel = await interaction.guild.channels.create({
    name: `${settings.name}-${safeName}`,
    type: ChannelType.GuildText,
    parent: category.id,

    topic:
      `owner=${interaction.user.id}` +
      `;type=${type}` +
      `;claimed=none` +
      `;priority=normal` +
      `;closed=0`,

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
      {
        id: staffRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages
        ]
      },
      {
        id: client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages
        ]
      }
    ]
  });

  const embed = makeEmbed(
    "New Ticket",
    `Welcome ${interaction.user}!\n\n` +
    "Please describe your request clearly. A staff member will assist you.\n\n" +
    `**Owner:** ${interaction.user}\n` +
    "**Status:** Open\n" +
    "**Priority:** Normal"
  );

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_claim")
      .setLabel("Claim")
      .setEmoji("📥")
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId("ticket_unclaim")
      .setLabel("Unclaim")
      .setEmoji("↩️")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("ticket_close")
      .setLabel("Close")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `${interaction.user} <@&${staffRole.id}>`,
    embeds: [embed],
    components: [buttons]
  });

  await interaction.reply({
    content: `Your ticket has been created: ${channel}`,
    ephemeral: true
  });

  await logAction(
    interaction.guild,
    `Ticket created by ${interaction.user}\n` +
    `Channel: ${channel}\nType: ${type}`
  );
}

// =====================================
// CLAIM / UNCLAIM
// =====================================

async function claimTicket(interaction) {
  if (!await staffOnly(interaction)) return;

  const data = getTicket(interaction.channel);

  if (!validTicket(interaction.channel)) {
    return interaction.reply({
      content: "This is not a ticket channel.",
      ephemeral: true
    });
  }

  if (data.closed) {
    return interaction.reply({
      content: "This ticket is closed.",
      ephemeral: true
    });
  }

  if (data.claimed && data.claimed !== "none") {
    return interaction.reply({
      content: `Already claimed by <@${data.claimed}>.`,
      ephemeral: true
    });
  }

  await saveTicket(interaction.channel, {
    claimed: interaction.user.id
  });

  staffPoints.set(
    interaction.user.id,
    (staffPoints.get(interaction.user.id) || 0) + 1
  );

  await interaction.reply({
    embeds: [
      makeEmbed(
        "Ticket Claimed",
        `This ticket was claimed by ${interaction.user}.`,
        0x2ecc71
      )
    ]
  });

  await logAction(
    interaction.guild,
    `${interaction.user} claimed ${interaction.channel}`
  );
}

async function unclaimTicket(interaction) {
  if (!await staffOnly(interaction)) return;

  const data = getTicket(interaction.channel);

  if (!validTicket(interaction.channel)) {
    return interaction.reply({
      content: "This is not a ticket channel.",
      ephemeral: true
    });
  }

  if (data.claimed === "none" || !data.claimed) {
    return interaction.reply({
      content: "This ticket is not claimed.",
      ephemeral: true
    });
  }

  if (
    data.claimed !== interaction.user.id &&
    !isStaff(interaction.member)
  ) {
    return interaction.reply({
      content: "You cannot release this ticket.",
      ephemeral: true
    });
  }

  await saveTicket(interaction.channel, {
    claimed: "none"
  });

  await interaction.reply({
    content: "Ticket released successfully."
  });
}

// =====================================
// CLOSE / REOPEN
// =====================================

async function closeTicket(interaction) {
  const data = getTicket(interaction.channel);

  if (!validTicket(interaction.channel)) {
    return interaction.reply({
      content: "This is not a ticket channel.",
      ephemeral: true
    });
  }

  if (
    interaction.user.id !== data.owner &&
    !isStaff(interaction.member)
  ) {
    return interaction.reply({
      content: "You cannot close this ticket.",
      ephemeral: true
    });
  }

  if (data.closed) {
    return interaction.reply({
      content: "This ticket is already closed.",
      ephemeral: true
    });
  }

  await interaction.channel.permissionOverwrites.edit(
    data.owner,
    { SendMessages: false }
  );

  await saveTicket(interaction.channel, {
    closed: true
  });

  await interaction.reply({
    embeds: [
      makeEmbed(
        "Ticket Closed",
        `Closed by ${interaction.user}.\nA staff member can reopen it.`,
        0xe74c3c
      )
    ]
  });

  await logAction(
    interaction.guild,
    `${interaction.user} closed ${interaction.channel}`
  );
}

async function reopenTicket(interaction) {
  if (!await staffOnly(interaction)) return;

  const data = getTicket(interaction.channel);

  if (!validTicket(interaction.channel)) {
    return interaction.reply({
      content: "This is not a ticket channel.",
      ephemeral: true
    });
  }

  if (!data.closed) {
    return interaction.reply({
      content: "This ticket is already open.",
      ephemeral: true
    });
  }

  await interaction.channel.permissionOverwrites.edit(
    data.owner,
    {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true
    }
  );

  await saveTicket(interaction.channel, {
    closed: false
  });

  await interaction.reply({
    embeds: [
      makeEmbed(
        "Ticket Reopened",
        `Reopened by ${interaction.user}.`,
        0x2ecc71
      )
    ]
  });

  await logAction(
    interaction.guild,
    `${interaction.user} reopened ${interaction.channel}`
  );
}

// =====================================
// TICKET PANEL
// =====================================

async function setupPanel(interaction) {
  if (!await staffOnly(interaction)) return;

  const embed = makeEmbed(
    "Support Center",
    "Welcome to the support center.\n\n" +
    "Select the service you need from the menu below."
  );

  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket_menu")
    .setPlaceholder("Select a ticket type")
    .addOptions(
      {
        label: "Technical Support",
        description: "Open a support ticket",
        value: "support",
        emoji: "🎫"
      },
      {
        label: "Appeal / Feedback",
        description: "Open an appeal or feedback ticket",
        value: "appeal",
        emoji: "📝"
      }
    );

  await interaction.reply({
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(menu)
    ]
  });
}

// =====================================
// OTHER COMMANDS
// =====================================

async function handleCommand(interaction) {
  const command = interaction.commandName;

  if (command === "setup-ticket") {
    return setupPanel(interaction);
  }

  if (command === "points") {
    if (!await staffOnly(interaction)) return;

    const user = interaction.options.getUser("user") ||
      interaction.user;

    const points = staffPoints.get(user.id) || 0;

    return interaction.reply({
      content: `${user} has **${points}** staff points.`,
      ephemeral: true
    });
  }

  if (!validTicket(interaction.channel)) {
    return interaction.reply({
      content: "Use this command inside a ticket channel.",
      ephemeral: true
    });
  }

  if (command === "close") return closeTicket(interaction);
  if (command === "reopen") return reopenTicket(interaction);

  if (!await staffOnly(interaction)) return;

  const data = getTicket(interaction.channel);

  if (command === "claim") return claimTicket(interaction);
  if (command === "unclaim") return unclaimTicket(interaction);

  if (command === "delete") {
    await interaction.reply({
      content: "Deleting ticket..."
    });

    await logAction(
      interaction.guild,
      `${interaction.user} deleted ticket ${interaction.channel.name}`
    );

    return interaction.channel.delete().catch(console.error);
  }

  if (command === "priority") {
    const level = interaction.options.getString("level");

    await saveTicket(interaction.channel, {
      priority: level
    });

    return interaction.reply({
      content: `Priority changed to **${level}**.`
    });
  }

  if (command === "rename") {
    const name = interaction.options.getString("name")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 90);

    if (!name) {
      return interaction.reply({
        content: "Please provide a valid channel name.",
        ephemeral: true
      });
    }

    await interaction.channel.setName(name);

    return interaction.reply({
      content: `Ticket renamed to **${name}**.`
    });
  }

  if (command === "add") {
    const user = interaction.options.getUser("user");

    await interaction.channel.permissionOverwrites.edit(user.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AttachFiles: true
    });

    return interaction.reply({
      content: `${user} has been added to this ticket.`
    });
  }

  if (command === "remove") {
    const user = interaction.options.getUser("user");

    if (user.id === data.owner) {
      return interaction.reply({
        content: "You cannot remove the ticket owner.",
        ephemeral: true
      });
    }

    await interaction.channel.permissionOverwrites.delete(user.id)
      .catch(() => {});

    return interaction.reply({
      content: `${user} has been removed from this ticket.`
    });
  }

  if (command === "transfer") {
    const user = interaction.options.getUser("user");
    const member = await interaction.guild.members.fetch(user.id);

    if (!isStaff(member)) {
      return interaction.reply({
        content: "The selected user is not a staff member.",
        ephemeral: true
      });
    }

    await saveTicket(interaction.channel, {
      claimed: user.id
    });

    return interaction.reply({
      content: `Ticket transferred to ${user}.`
    });
  }
}

// =====================================
// INTERACTIONS
// =====================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "ticket_menu"
    ) {
      return createTicket(interaction, interaction.values[0]);
    }

    if (interaction.isButton()) {
      if (interaction.customId === "ticket_claim") {
        return claimTicket(interaction);
      }

      if (interaction.customId === "ticket_unclaim") {
        return unclaimTicket(interaction);
      }

      if (interaction.customId === "ticket_close") {
        return closeTicket(interaction);
      }
    }

    if (interaction.isChatInputCommand()) {
      return handleCommand(interaction);
    }
  } catch (error) {
    console.error("Interaction error:", error);

    const response = {
      content: "An error occurred. Please try again.",
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

// =====================================
// START BOT & REGISTER COMMANDS
// =====================================

async function startBot() {
  try {
    console.log("Registering slash commands...");

    const rest = new REST({ version: "10" }).setToken(TOKEN);

    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );

    console.log("Slash commands registered.");

    await client.login(TOKEN);
  } catch (error) {
    console.error("Bot startup failed:", error);
    process.exit(1);
  }
}

client.once(Events.ClientReady, readyClient => {
  console.log(`Bot is online: ${readyClient.user.tag}`);
});

startBot();
