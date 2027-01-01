
const {
  Client,
  GatewayIntentBits
} = require("discord.js");

const path = require("path");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

const ticketsEvent = require("./events/tickets.js");

client.on(ticketsEvent.name, (...args) => {
  ticketsEvent.execute(...args, client);
});

client.once("ready", () => {
  console.log(`Bot is online: ${client.user.tag}`);
});

const token = process.env.BOT_TOKEN;

if (!token) {
  console.error("BOT_TOKEN is missing from environment variables.");
  process.exit(1);
}

client.login(token).catch(error => {
  console.error("Login failed:", error);
  process.exit(1);
});
