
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
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  new SlashCommandBuilder()
    .setName("claim")
    .setDescription("استلام التذكرة"),

  new SlashCommandBuilder()
    .setName("close")
    .setDescription("قفل التذكرة"),

  new SlashCommandBuilder()
    .setName("reopen")
    .setDescription("إعادة فتح التذكرة"),

  new SlashCommandBuilder()
    .setName("delete")
    .setDescription("حذف التذكرة"),

  new SlashCommandBuilder()
    .setName("priority")
    .setDescription("تحديد أهمية التذكرة")
    .addStringOption(option =>
      option.setName("level")
        .setDescription("الأهمية")
        .setRequired(true)
        .addChoices(
          { name: "عادية", value: "normal" },
          { name: "هامة", value: "important" },
          { name: "مستعجلة", value: "urgent" }
        )
    ),

  new SlashCommandBuilder()
    .setName("points")
    .setDescription("عرض نقاط الإداريين"),

  new SlashCommandBuilder()
    .setName("rename")
    .setDescription("تغيير اسم التذكرة")
    .addStringOption(option =>
      option.setName("name")
        .setDescription("الاسم الجديد")
        .setRequired(true)
    )
].map(command => command.toJSON());

async function main() {
  const rest = new REST({ version: "10" })
    .setToken(process.env.BOT_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID
    ),
    { body: commands }
  );

  console.log("Slash commands registered successfully!");
}

main().catch(console.error);
