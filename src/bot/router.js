import { aiHandlers } from './handlers/aiHandlers.js';
import { utilityHandlers } from './handlers/utilityHandlers.js';
import { interactiveHandlers } from './handlers/interactiveHandlers.js';
import { adminHandlers } from './handlers/adminHandlers.js';
import { generalHandlers } from './handlers/generalHandlers.js';
import { todoHandlers } from './handlers/todoHandlers.js';
import { advancedHandlers } from './handlers/advancedHandlers.js';
import { groupHandlers } from './handlers/groupHandlers.js';

const handlers = {
  // AI
  ai: aiHandlers.ai,
  gpt: aiHandlers.ai,
  chat: aiHandlers.chat,

  // Utility
  translate: utilityHandlers.translate,
  tr: utilityHandlers.translate,
  weather: utilityHandlers.weather,
  meteo: utilityHandlers.weather,
  shorten: utilityHandlers.shorten,
  short: utilityHandlers.shorten,
  cfa: utilityHandlers.cfa,
  topdf: utilityHandlers.toPdf,
  pdf: utilityHandlers.toPdf,
  speedtest: utilityHandlers.speedtest,
  pingtest: utilityHandlers.speedtest,

  // Interactive
  remind: interactiveHandlers.remind,
  rappel: interactiveHandlers.remind,
  poll: interactiveHandlers.poll,
  sondage: interactiveHandlers.poll,

  // Admin
  qr: adminHandlers.qr,
  connect: adminHandlers.connect,
  pair: adminHandlers.connect,
  ban: adminHandlers.ban,
  unban: adminHandlers.unban,
  mute: adminHandlers.mute,
  unmute: adminHandlers.unmute,
  broadcast: adminHandlers.broadcast,

  // Group (Group management)
  tagall: groupHandlers.tagall,
  kick: groupHandlers.kick,
  promote: groupHandlers.promote,
  demote: groupHandlers.demote,
  roll: groupHandlers.roll,
  choose: groupHandlers.choose,

  // Todo (tâches)
  todo: todoHandlers.todo,
  todolist: todoHandlers.todolist,
  done: todoHandlers.done,

  // Advanced (IA avancée, crypto, dico, news, calc)
  imagine: advancedHandlers.imagine,
  transcribe: advancedHandlers.transcribe,
  crypto: advancedHandlers.crypto,
  define: advancedHandlers.define,
  news: advancedHandlers.news,
  calc: advancedHandlers.calc,
  quiz: advancedHandlers.quiz,
  pun: advancedHandlers.pun,
  joke: advancedHandlers.pun,
  quote: advancedHandlers.quote,
  fact: advancedHandlers.fact,

  // General (existing commands will be migrated here)
  ping: generalHandlers.ping,
  help: generalHandlers.help,
  menu: generalHandlers.help,

  // Media (to be migrated from index.js)
  vv: generalHandlers.viewOnce,
  viewonce: generalHandlers.viewOnce,
  sticker: generalHandlers.sticker,
  s: generalHandlers.sticker,
  music: generalHandlers.music,
  play: generalHandlers.music,
  mp3: generalHandlers.music,
  dl: generalHandlers.video,
  video: generalHandlers.video,
  yt: generalHandlers.video,
  tt: generalHandlers.video,

  // Contacts
  addcontact: generalHandlers.addContact,
  addc: generalHandlers.addContact,
  contacts: generalHandlers.listContacts,
  listcontacts: generalHandlers.listContacts,
  contactlist: generalHandlers.listContacts,
  delcontact: generalHandlers.deleteContact,
  rmcontact: generalHandlers.deleteContact,

  // Anti-delete
  antidelete: generalHandlers.antiDelete,
  deleted: generalHandlers.antiDelete,
  delmsg: generalHandlers.antiDelete,
};

export function routeCommand(command, ...args) {
  const handler = handlers[command.toLowerCase()];
  if (!handler) return null;
  return handler(...args);
}

export function getHelpText() {
  return `🤖 *BOT WHATSAPP v2.0 — COMMANDES*

🔓 *Médias & Vue Unique*
• *.vv* / *.viewonce* — Réponds à vue unique/statut → débloque
• *.sticker* / *.s* — Photo → Sticker

🎵 *Musique & Vidéos*
• *.music* / *.play* <titre/lien> — Télécharge MP3 (YouTube, SoundCloud)
• *.dl* / *.video* <lien> — Télécharge vidéo (YouTube, TikTok, Insta, FB)

🤖 *Intelligence Artificielle*
• *.ai* / *.gpt* / *.chat* <question> — Discute avec l'IA
• *.ai clear* — Efface la mémoire de conversation
• *.imagine* <description> — Génère une image avec DALL-E 3
• *.transcribe* — Réponds à un vocal/vidéo → texte (Whisper)

🌍 *Utilitaires*
• *.translate* / *.tr* <lang> <texte> — Traduit (ex: .tr en Bonjour)
• *.weather* / *.meteo* <ville> — Météo en temps réel
• *.shorten* / *.short* <url> — Raccourcit une URL
• *.cfa* <montant> <devise> — Convertit TOUT en Franc CFA (ex: .cfa 100 USD)
• *.topdf* / *.pdf* <texte> (ou répondre) — Convertit en document PDF
• *.speedtest* / *.pingtest* — Teste la vitesse de connexion du serveur

📊 *Interactif*
• *.remind* / *.rappel* <durée> <texte> — Rappel (ex: .remind 10m Prendre pause)
• *.poll* / *.sondage* "Question" | "Opt1" | "Opt2" — Crée un sondage

💰 *Crypto & Finance*
• *.crypto* — Top 10 cryptos en FCFA
• *.crypto* <symbole> — Prix détaillé (ex: .crypto btc)

📚 *Savoir & Outils*
• *.define* <mot> — Définition dictionnaire
• *.news* [catégorie] — Actualités (general, tech, sports, business...)
• *.calc* <expression> — Calculatrice (ex: .calc 2+2*5, sqrt(16), cos(0))

🎮 *Jeux & Fun*
• *.quiz* — Quiz aléatoire (réponds avec le numéro)
• *.pun* / *.joke* — Blague aléatoire
• *.quote* — Citation inspirante
• *.fact* — Fait amusant / Anecdote

📇 *Contacts (stockage bot)*
• *.addcontact* <Nom> <Numéro> — Sauvegarde un contact
• *.addcontact* <Nom> (en répondant) — Sauvegarde l'expéditeur
• *.contacts* — Liste tous les contacts
• *.delcontact* <Numéro> — Supprime un contact

🗂 *Anti-Delete*
• *.antidelete* / *.deleted* — Voir derniers messages stockés

🛡️ *Admin uniquement*
• *.qr* <texte ou URL> — Générer un QR code
• *.connect* / *.pair* — Générer QR WhatsApp pour connecter utilisateur
• *.ban* <numéro> / *.unban* <numéro> — Bannir/Débannir
• *.mute* <numéro> / *.unmute* <numéro> — Rendre muet
• *.broadcast* <message> — Envoyer à tous les contacts

👥 *Groupe (Admins groupe)*
• *.tagall* <message> — Mentionne tout le monde
• *.kick* (répondre) / *.kick* <numéro> — Expulse un membre
• *.promote* (répondre) / *.promote* <numéro> — Promouvoir admin
• *.demote* (répondre) / *.demote* <numéro> — Rétrograder admin
• *.roll* [max] — Dé aléatoire (défaut 1-100)
• *.choose* <opt1> | <opt2> | ... — Choix aléatoire

⚙️ *Autres*
• *.ping* — Test bot
• *.menu* / *.help* — Cette aide

💡 *Exemples :*
• \`.ai Explique la relativité simplement\`
• \`.imagine un chat astronaute sur mars\`
• \`.transcribe\` (en répondant à un vocal)
• \`.crypto btc\`
• \`.define intelligence\`
• \`.news tech\`
• \`.calc sqrt(144) + 5\`
• \`.cfa 100 USD\`
• \`.qr https://github.com\`
• \`.connect\`
• \`.quiz\`
• \`.pun\`
• \`.quote\`
• \`.fact\`
• \`.tagall Réunion dans 10min\`
• \`.kick\` (en répondant à un message)
• \`.roll 6\`
• \`.choose Pizza | Burger | Tacos\``;
}