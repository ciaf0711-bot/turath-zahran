
const {
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits
} = require("discord.js");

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
        .setDescription("Priority level")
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
        .setDescription("Member to add")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remove a member from this ticket")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Member to remove")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("transfer")
    .setDescription("Assign this ticket to a staff member")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Staff member")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("points")
    .setDescription("Show staff points")
    .addUserOption(option =>
      option.setName("user")
        .setDescription("Staff member")
        .setRequired(false)
    )
].map(command => command.toJSON());

const token = process.env.BOT_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId || !guildId) {
  console.error("Missing BOT_TOKEN, CLIENT_ID or GUILD_ID.");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);

(async () => {
  try {
    console.log("Registering slash commands...");

    await rest.put(
      Routes.applicationGuildCommands(clientId, guildId),
      { body: commands }
    );

    console.log("Slash commands registered successfully.");
  } catch (error) {
    console.error("Command deployment failed:", error);
    process.exit(1);
  }
})();
