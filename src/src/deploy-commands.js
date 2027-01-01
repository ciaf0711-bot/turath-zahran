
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
  const { BOT_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

  if (!BOT_TOKEN || !CLIENT_ID || !GUILD_ID) {
    throw new Error(
      "تأكد من BOT_TOKEN و CLIENT_ID و GUILD_ID في Railway Variables"
    );
  }

  console.log("Starting slash command registration...");

  const rest = new REST({ version: "10" })
    .setToken(BOT_TOKEN);

  const result = await rest.put(
    Routes.applicationGuildCommands(
      CLIENT_ID,
      GUILD_ID
    ),
    { body: commands }
  );

  console.log("Successfully registered commands:");
  console.log(result.map(command => command.name));
}

main().catch(error => {
  console.error("COMMAND REGISTRATION FAILED:");

  console.error({
    message: error.message,
    code: error.code,
    status: error.status
  });

  process.exit(1);
});
