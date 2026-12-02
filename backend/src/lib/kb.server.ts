// Built-in knowledge base: common, simple questions are answered instantly for free, without calling the AI.
// Each entry matches only when every pattern in `all` is found in a short question.
type Faq = { all: RegExp[]; answer: string };

const FAQS: Faq[] = [
  {
    all: [/\b(cracked|offline[- ]?mode|non[- ]?premium|tlauncher)\b/i, /\b(enable|allow|turn on|make|let|how|join|play)\b/i],
    answer: `**Enable cracked (offline mode) on a Minecraft server**

1. Stop the server.
2. Open \`server.properties\` and set:
\`\`\`properties
online-mode=false
\`\`\`
3. Start the server again.

**Behind BungeeCord or Velocity?** Keep \`online-mode=false\` on the backend servers, and set it on the proxy instead (\`online_mode: false\` in BungeeCord \`config.yml\`, \`online-mode = false\` in \`velocity.toml\`).

**Protect accounts:** offline mode lets anyone use any name, so install an auth plugin such as **AuthMe Reloaded** or **nLogin** so players register a password.`,
  },
  {
    all: [/\b(ram|memory|xmx|heap)\b/i, /\b(more|increase|allocate|add|give|change|set)\b/i],
    answer: `**Give your Minecraft server more RAM**

Edit your start script and change the \`-Xmx\` (max) and \`-Xms\` (start) values:
\`\`\`bash
java -Xms4G -Xmx4G -jar server.jar nogui
\`\`\`

- Leave 1 to 2 GB free for the operating system.
- On a hosting panel (Pterodactyl, PlexScale), change the **Memory** limit in the server settings instead; the panel sets \`-Xmx\` for you.
- More RAM does not fix every lag spike. If TPS still drops, run \`/spark profiler\` and ask Luna to read the report.`,
  },
  {
    all: [/\bwhitelist\b/i],
    answer: `**Whitelist commands**

\`\`\`text
/whitelist on
/whitelist add PlayerName
/whitelist remove PlayerName
/whitelist list
/whitelist reload
\`\`\`

To make it permanent, set \`white-list=true\` and \`enforce-whitelist=true\` in \`server.properties\`. In offline mode, whitelisting goes by name, so use an auth plugin too.`,
  },
  {
    all: [/\b(op|operator)\b/i, /\b(give|make|add|myself|player|someone)\b/i],
    answer: `**Make a player operator**

From the server console:
\`\`\`text
op PlayerName
\`\`\`
In game (if you are already op): \`/op PlayerName\`. Remove it with \`deop PlayerName\`.

For finer control than op, use **LuckPerms**: \`/lp user PlayerName permission set some.permission true\`.`,
  },
  {
    all: [/\bport\b/i, /\b(25565|open|forward|change|default)\b/i],
    answer: `**Minecraft server port**

- Java Edition default: **25565** (TCP). Bedrock default: **19132** (UDP).
- Change it with \`server-port=25565\` in \`server.properties\`.
- Self-hosting at home: forward the port in your router to your PC's local IP and allow it in the firewall:
\`\`\`bash
sudo ufw allow 25565/tcp
\`\`\`
- On a hosting panel, use the port shown in the panel's **Network** tab; you cannot pick any port.`,
  },
  {
    all: [/\b(view[- ]?distance|simulation[- ]?distance|render distance)\b/i],
    answer: `**View and simulation distance**

In \`server.properties\`:
\`\`\`properties
view-distance=8
simulation-distance=6
\`\`\`
Lower values cut CPU and RAM use a lot. 6 to 10 is a good range for most servers. On Paper you can also tune per world in \`paper-world-defaults.yml\`.`,
  },
  {
    all: [/\b(paper|spigot|purpur|fabric|forge)\b/i, /\b(vs|versus|or|better|which|difference)\b/i],
    answer: `**Which server software?**

- **Paper**: the default pick for plugin servers. Faster than Spigot and runs Spigot/Bukkit plugins.
- **Purpur**: Paper plus extra config options. Great if you want more gameplay tweaks.
- **Spigot**: older and slower. Use Paper instead unless a plugin requires it.
- **Fabric**: lightweight mods (plus performance mods like Lithium).
- **Forge / NeoForge**: big modpacks.

Plugins and mods do not mix on one server unless you use a hybrid, which is often unstable.`,
  },
  {
    all: [/\b(install|add|put)\b/i, /\bplugins?\b/i],
    answer: `**Install a plugin (Paper / Spigot / Purpur)**

1. Download the \`.jar\` from Modrinth, Hangar or SpigotMC, matching your server version.
2. Upload it to the \`plugins/\` folder.
3. Restart the server (avoid \`/reload\`, it breaks many plugins).
4. Check it loaded with \`/plugins\`. Its config appears in \`plugins/PluginName/\`.`,
  },
  {
    all: [/\b(gamemode|difficulty|pvp|hardcore)\b/i, /\b(default|change|set|disable|enable|turn)\b/i],
    answer: `**Default gamemode, difficulty and PvP**

In \`server.properties\`:
\`\`\`properties
gamemode=survival
force-gamemode=false
difficulty=normal
pvp=true
hardcore=false
\`\`\`
Restart after editing. In game you can also run \`/difficulty hard\` or \`/defaultgamemode creative\`.`,
  },
  {
    all: [/\b(seed)\b/i, /\b(change|set|find|get|what)\b/i],
    answer: `**World seed**

- See the current seed: \`/seed\`.
- Use a specific seed: set \`level-seed=YourSeed\` in \`server.properties\`, then delete or rename the \`world\`, \`world_nether\` and \`world_the_end\` folders and restart. The seed only applies to newly generated worlds.`,
  },
  {
    all: [/\b(motd)\b/i],
    answer: `**Server MOTD**

Set it in \`server.properties\`:
\`\`\`properties
motd=\\u00A7bMy Server \\u00A77| \\u00A7aSurvival 1.21
\`\`\`
\`\\u00A7\` is the color code symbol. For gradients and two lines, use a plugin like **MiniMOTD**.`,
  },
  {
    all: [/\b(eula)\b/i],
    answer: `**Accept the EULA**

On first start the server stops and creates \`eula.txt\`. Open it and change:
\`\`\`text
eula=true
\`\`\`
Then start the server again.`,
  },
];

export function matchFaq(text: string): string | null {
  const q = text.trim();
  if (q.length > 160 || q.includes('\n')) return null; // Logs and detailed questions go to Luna.
  return FAQS.find(f => f.all.every(r => r.test(q)))?.answer ?? null;
}
