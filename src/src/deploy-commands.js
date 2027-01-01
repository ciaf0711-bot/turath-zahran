
require("dotenv").config();

const {
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits
} = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("setup-ticket")
    .setDescription("إرسال لوحة التذاكر")
    .setDefaultMemberPermissions(
      PermissionFlagsBits.ManageGuild
    )
].map(command => command.toJSON());

async function main() {
  if (!process.env.BOT_TOKEN ||
      !process.env.CLIENT_ID ||
      !process.env.GUILD_ID) {
    throw new Error("Missing environment variables");
  }

  const rest = new REST({ version: "10" })
    .setToken(process.env.BOT_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID
    ),
    { body: commands }
  );

  console.log("Ticket command registered successfully!");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
