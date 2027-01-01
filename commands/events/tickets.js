
const {
  Events,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");

// إعدادات نظام التكتات
const CONFIG = {
  SUPPORT: {
    category: "1452436915780583487",
    role: "1452436536497803394",
    prefix: "support"
  },

  APPEAL: {
    category: "1452436914660577443",
    role: "1452436490410917898",
    prefix: "appeal"
  },

  ADMIN_ROLES: [
    "1452436555552657541",
    "1452436603413991486",
    "1453030700566577163",
    "1491766671612842004",
    "1452436490410917898",
    "1452436536497803394",
    "1452436538825773197"
  ],

  LOG_CHANNEL: "1452437110077394945"
};

const staffPoints = new Map();

function isStaff(member) {
  if (!member) return false;

  return member.roles.cache.some(role =>
    CONFIG.ADMIN_ROLES.includes(role.id)
  );
}

function getTicketData(channel) {
  const topic = channel.topic || "";

  const read = key => {
    const match = topic.match(new RegExp(`${key}=([^;]+)`));
    return match ? match[1] : null;
  };

  return {
    owner: read("owner"),
    type: read("type"),
    claimed: read("claimed"),
    priority: read("priority") || "normal",
    closed: read("closed") === "1"
  };
}

async function updateTicketData(channel, changes) {
  const old = getTicketData(channel);
  const updated = { ...old, ...changes };

  const topic =
    `owner=${updated.owner}` +
    `;type=${updated.type}` +
    `;claimed=${updated.claimed || "none"}` +
    `;priority=${updated.priority}` +
    `;closed=${updated.closed ? "1" : "0"}`;

  await channel.setTopic(topic);
}

function ticketEmbed(title, description, color = 0x252525) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "Ticket Management System" })
    .setTimestamp();
}

async function sendLog(guild, description) {
  const logChannel = guild.channels.cache.get(CONFIG.LOG_CHANNEL);
  if (!logChannel) return;

  await logChannel.send({
    embeds: [
      ticketEmbed("Ticket Log", description)
    ]
  }).catch(() => {});
}

async function createTicket(interaction, type) {
  const settings = CONFIG[type.toUpperCase()];

  if (!settings) {
    return interaction.reply({
      content: "Invalid ticket type.",
      ephemeral: true
    });
  }

  const existing = interaction.guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildText &&
    channel.topic?.includes(`owner=${interaction.user.id}`) &&
    channel.topic?.includes(`type=${type}`) &&
    channel.topic?.includes("closed=0")
  );

  if (existing) {
    return interaction.reply({
      content: `You already have an open ticket: ${existing}`,
      ephemeral: true
    });
  }

  const channel = await interaction.guild.channels.create({
    name: `${settings.prefix}-${interaction.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 90),

    type: ChannelType.GuildText,
    parent: settings.category,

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
        id: settings.role,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory
        ]
      },
      {
        id: interaction.client.user.id,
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

  const embed = ticketEmbed(
    "New Ticket",
    `Welcome ${interaction.user}!\n\n` +
    "Please explain your request and wait for a staff member.\n\n" +
    `Ticket owner: ${interaction.user}\n` +
    "Status: Open\nPriority: Normal"
  );

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_claim")
      .setLabel("Claim")
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId("ticket_unclaim")
      .setLabel("Unclaim")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("ticket_close")
      .setLabel("Close")
      .setStyle(ButtonStyle.Danger)
  );

  await channel.send({
    content: `${interaction.user} <@&${settings.role}>`,
    embeds: [embed],
    components: [buttons]
  });

  await interaction.reply({
    content: `Your ticket has been created: ${channel}`,
    ephemeral: true
  });

  await sendLog(
    interaction.guild,
    `Created by ${interaction.user}\nChannel: ${channel}\nType: ${type}`
  );
}

async function handleButton(interaction) {
  const data = getTicketData(interaction.channel);

  if (!data.owner || !data.type) {
    return interaction.reply({
      content: "This is not a valid ticket channel.",
      ephemeral: true
    });
  }

  if (!isStaff(interaction.member)) {
    return interaction.reply({
      content: "You do not have permission to manage tickets.",
      ephemeral: true
    });
  }

  if (interaction.customId === "ticket_claim") {
    if (data.claimed && data.claimed !== "none") {
      return interaction.reply({
        content: `Already claimed by <@${data.claimed}>.`,
        ephemeral: true
      });
    }

    await updateTicketData(interaction.channel, {
      claimed: interaction.user.id
    });

    staffPoints.set(
      interaction.user.id,
      (staffPoints.get(interaction.user.id) || 0) + 1
    );

    await interaction.reply({
      embeds: [
        ticketEmbed(
          "Ticket Claimed",
          `This ticket was claimed by ${interaction.user}.`,
          0x2ecc71
        )
      ]
    });

    await sendLog(
      interaction.guild,
      `${interaction.user} claimed ${interaction.channel}`
    );
  }

  if (interaction.customId === "ticket_unclaim") {
    if (data.claimed !== interaction.user.id && !CONFIG.ADMIN_ROLES.some(id =>
      interaction.member.roles.cache.has(id)
    )) {
      return interaction.reply({
        content: "You cannot release this ticket.",
        ephemeral: true
      });
    }

    await updateTicketData(interaction.channel, {
      claimed: "none"
    });

    return interaction.reply({
      embeds: [
        ticketEmbed("Ticket Released", "The ticket is now unassigned.")
      ]
    });
  }

  if (interaction.customId === "ticket_close") {
    await closeTicket(interaction);
  }
}

async function closeTicket(interaction) {
  const data = getTicketData(interaction.channel);

  if (!isStaff(interaction.member) &&
      interaction.user.id !== data.owner) {
    return interaction.reply({
      content: "You cannot close this ticket.",
      ephemeral: true
    });
  }

  await interaction.channel.permissionOverwrites.edit(
    data.owner,
    {
      SendMessages: false
    }
  );

  await updateTicketData(interaction.channel, {
    closed: true
  });

  await interaction.reply({
    embeds: [
      ticketEmbed(
        "Ticket Closed",
        `Closed by ${interaction.user}.\nA staff member can reopen it.`,
        0xe74c3c
      )
    ]
  });

  await sendLog(
    interaction.guild,
    `${interaction.user} closed ${interaction.channel}`
  );
}

async function reopenTicket(interaction) {
  const data = getTicketData(interaction.channel);

  if (!isStaff(interaction.member)) {
    return interaction.reply({
      content: "Staff only.",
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

  await updateTicketData(interaction.channel, {
    closed: false
  });

  await interaction.reply({
    embeds: [
      ticketEmbed(
        "Ticket Reopened",
        `Reopened by ${interaction.user}.`,
        0x2ecc71
      )
    ]
  });

  await sendLog(
    interaction.guild,
    `${interaction.user} reopened ${interaction.channel}`
  );
}

async function handleCommand(interaction) {
  const command = interaction.commandName;

  if (command === "setup-ticket") {
    if (!isStaff(interaction.member)) {
      return interaction.reply({
        content: "Staff only.",
        ephemeral: true
      });
    }

    const embed = ticketEmbed(
      "Support Center",
      "Select the type of ticket you want to create from the menu below."
    );

    const menu = new StringSelectMenuBuilder()
      .setCustomId("ticket_menu")
      .setPlaceholder("Choose a ticket type")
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

    return interaction.reply({
      embeds: [embed],
      components: [
        new ActionRowBuilder().addComponents(menu)
      ]
    });
  }

  const data = getTicketData(interaction.channel);

  if (!data.owner || !data.type) {
    return interaction.reply({
      content: "Use this command inside a ticket channel.",
      ephemeral: true
    });
  }

  if (command === "points") {
    const user = interaction.options.getUser("user") || interaction.user;
    const points = staffPoints.get(user.id) || 0;

    return interaction.reply({
      content: `${user} has **${points}** staff points.`,
      ephemeral: true
    });
  }

  if (!isStaff(interaction.member)) {
    return interaction.reply({
      content: "You do not have permission to manage tickets.",
      ephemeral: true
    });
  }

  if (command === "claim") {
    if (data.claimed && data.claimed !== "none") {
      return interaction.reply({
        content: `Already claimed by <@${data.claimed}>.`,
        ephemeral: true
      });
    }

    await updateTicketData(interaction.channel, {
      claimed: interaction.user.id
    });

    staffPoints.set(
      interaction.user.id,
      (staffPoints.get(interaction.user.id) || 0) + 1
    );

    return interaction.reply({
      content: `Ticket claimed by ${interaction.user}.`
    });
  }

  if (command === "unclaim") {
    await updateTicketData(interaction.channel, {
      claimed: "none"
    });

    return interaction.reply({
      content: "Ticket released."
    });
  }

  if (command === "close") {
    return closeTicket(interaction);
  }

  if (command === "reopen") {
    return reopenTicket(interaction);
  }

  if (command === "delete") {
    await interaction.reply({
      content: "Deleting ticket..."
    });

    await sendLog(
      interaction.guild,
      `${interaction.user} deleted ${interaction.channel.name}`
    );

    return interaction.channel.delete().catch(() => {});
  }

  if (command === "priority") {
    const level = interaction.options.getString("level");

    await updateTicketData(interaction.channel, {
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

    await updateTicketData(interaction.channel, {
      claimed: user.id
    });

    return interaction.reply({
      content: `Ticket assigned to ${user}.`
    });
  }
}

module.exports = {
  name: Events.InteractionCreate,

  async execute(interaction) {
    try {
      if (interaction.isStringSelectMenu() &&
          interaction.customId === "ticket_menu") {
        return createTicket(interaction, interaction.values[0]);
      }

      if (interaction.isButton()) {
        return handleButton(interaction);
      }

      if (interaction.isChatInputCommand()) {
        return handleCommand(interaction);
      }
    } catch (error) {
      console.error("Ticket system error:", error);

      const response = {
        content: "An error occurred while processing this request.",
        ephemeral: true
      };

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(response).catch(() => {});
      } else {
        await interaction.reply(response).catch(() => {});
      }
    }
  }
};
