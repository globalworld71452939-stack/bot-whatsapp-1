import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import sharp from 'sharp';
import { execFile } from 'child_process';
import path from 'path';
import fs from 'fs';

import { config } from './config/index.js';
import { initDatabase } from './database/db.js';
import { userRepository } from './database/repositories/userRepository.js';
import { messageRepository } from './database/repositories/messageRepository.js';
import { logger, logCommand, logError } from './utils/logger.js';
import { rateLimiter, checkPermissions, isAdmin } from './bot/middleware.js';
import { routeCommand, getHelpText } from './bot/router.js';
import { advancedHandlers } from './bot/handlers/advancedHandlers.js';
import { schedulerService } from './services/schedulerService.js';
import { startDashboard, stopDashboard, updateBotStatus, notifyNewMessage } from './dashboard/server.js';

const DATA_DIR = path.join(config.sessionDir, 'bot_data');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(config.sessionDir, { recursive: true });

function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    const child = execFile('yt-dlp', args, { timeout: 180000, maxBuffer: 50 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(err);
      resolve(stdout.trim());
    });
  });
}

async function downloadAudio(query, outputPath) {
  await runYtDlp([
    '-x', '--audio-format', 'mp3',
    '--audio-quality', '0',
    '-o', outputPath,
    query.startsWith('http') ? query : `ytsearch1:${query}`
  ]);
  return outputPath;
}

function getMessageText(msg) {
  return msg.message.conversation ||
         msg.message.extendedTextMessage?.text ||
         msg.message.imageMessage?.caption ||
         msg.message.videoMessage?.caption || '';
}

function getMediaType(msg) {
  if (msg.message.imageMessage) return 'image';
  if (msg.message.videoMessage) return 'video';
  if (msg.message.audioMessage) return 'audio';
  if (msg.message.documentMessage) return 'document';
  if (msg.message.stickerMessage) return 'sticker';
  if (msg.message.conversation || msg.message.extendedTextMessage) return 'text';
  return 'unknown';
}

async function startBot() {
  logger.info('🚀 Démarrage du bot WhatsApp v2.0...');

  // Initialize database
  initDatabase();

  // Start dashboard
  startDashboard();

  const { state, saveCreds } = await useMultiFileAuthState(config.sessionDir);

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    logger: pino({ level: 'silent' }),
    browser: ['WhatsApp Bot', 'Chrome', '2.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n--- SCANNE CE QR CODE AVEC WHATSAPP ---\n');
      qrcode.generate(qr, { small: true });
      updateBotStatus('qr', qr);
    }

    if (connection === 'close') {
      const shouldReconnect = (lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut);
      logger.warn('Connexion fermée', { shouldReconnect, error: lastDisconnect.error?.message });
      updateBotStatus('disconnected');
      if (shouldReconnect) {
        // Stop dashboard before restarting to avoid ERR_SERVER_ALREADY_LISTEN
        stopDashboard().then(() => setTimeout(startBot, 5000));
      }
    } else if (connection === 'open') {
      logger.info('✅ BOT WHATSAPP CONNECTÉ AVEC SUCCÈS !');
      updateBotStatus('connected');
    }
  });

  // Initialize scheduler with sock instance
  schedulerService.init(sock);

  // Permission checker middleware
  const checkPerms = checkPermissions(sock);

  // Rate limiter
  const checkRateLimit = rateLimiter();

  // ============================================================
  // MESSAGE HANDLER
  // ============================================================
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      if (!msg.message) continue;

      const from = msg.key.remoteJid;
      const isGroup = from.endsWith('@g.us');
      const sender = msg.key.participant || from;
      const text = getMessageText(msg);
      const mediaType = getMediaType(msg);

      // Store message in DB for anti-delete
      try {
        messageRepository.insert({
          message_id: msg.key.id,
          chat_id: from,
          sender_id: sender,
          sender_name: sender.split('@')[0],
          content: text || '[Média]',
          media_type: mediaType,
          direction: 'INBOUND',
        });
      } catch (err) {
        logError('Failed to store message', err);
      }

      // Ensure user exists
      if (!userRepository.getById(sender)) {
        userRepository.upsert({ id: sender, phone: sender.replace('@s.whatsapp.net', ''), name: '' });
      }

      // Process commands
      if (!text.startsWith('.')) continue;

      const args = text.slice(1).trim().split(/ +/);
      const command = args.shift().toLowerCase();
      const argText = args.join(' ');

      logCommand(command, from, argText);

      // Check permissions (ban, mute, rate limit)
      if (!(await checkPerms(msg, from, sender))) continue;

      // Check rate limit
      const rl = checkRateLimit(sender);
      if (!rl.allowed) {
        await sock.sendMessage(from, { text: `⏳ Trop de requêtes. Réessaie dans ${rl.retryAfter}s.` }, { quoted: msg });
        continue;
      }

      console.log(`Commande : .${command} de ${from} | args: ${argText}`);

      try {
        // Handle special commands that need direct implementation
        let handled = false;

        // Media commands that need sock, msg, etc.
        if (command === 'vv' || command === 'viewonce') {
          handled = await handleViewOnce(sock, msg, from, sender, args);
        } else if (command === 'sticker' || command === 's') {
          handled = await handleSticker(sock, msg, from, sender, args);
        } else if (command === 'music' || command === 'play' || command === 'mp3') {
          handled = await handleMusic(sock, msg, from, sender, args);
        } else if (command === 'dl' || command === 'video' || command === 'yt' || command === 'tt') {
          handled = await handleVideo(sock, msg, from, sender, args);
        } else if (command === 'addcontact' || command === 'addc') {
          handled = await handleAddContact(sock, msg, from, sender, args);
        } else if (command === 'contacts' || command === 'listcontacts' || command === 'contactlist') {
          handled = await handleListContacts(sock, msg, from, sender, args);
        } else if (command === 'delcontact' || command === 'rmcontact') {
          handled = await handleDeleteContact(sock, msg, from, sender, args);
        } else if (command === 'antidelete' || command === 'deleted' || command === 'delmsg') {
          handled = await handleAntiDelete(sock, msg, from, sender, args);
        } else if (command === 'ping') {
          await sock.sendMessage(from, { text: '🏓 Pong ! Bot 100% actif.' }, { quoted: msg });
          handled = true;
        } else if (command === 'help' || command === 'menu') {
          await sock.sendMessage(from, { text: getHelpText() }, { quoted: msg });
          handled = true;
        } else if (command === 'quiz') {
          // Quiz answer handler - check if user is answering a quiz
          if (args.length && !isNaN(args[0]) && global.quizAnswers?.has(sender)) {
            handled = await advancedHandlers.quizAnswer(sock, msg, from, sender, args);
          } else {
            handled = await routeCommand(command, sock, msg, from, sender, args);
          }
        } else {
          // Route to modular handlers
          handled = await routeCommand(command, sock, msg, from, sender, args);
        }

        if (!handled) {
          await sock.sendMessage(from, {
            text: `❓ Commande inconnue : \`.${command}\`\nTape \`.menu\` pour voir la liste.`,
          }, { quoted: msg });
        }
      } catch (error) {
        logError(`Command .${command}`, error);
        await sock.sendMessage(from, { text: `❌ Erreur : ${error.message}` }, { quoted: msg });
      }
    }
  });

  // ============================================================
  // ANTI-DELETE: Detect message deletion
  // ============================================================
  sock.ev.on('messages.update', async (updates) => {
    let updateList = [];
    if (Array.isArray(updates)) {
      updateList = updates;
    } else if (updates && typeof updates === 'object') {
      updateList = updates.updates || [updates];
    }

    for (const item of updateList) {
      if (!item || typeof item !== 'object') continue;

      const key = item.key || item.messageKey;
      const update = item.update || item.message || item;

      if (!key || !update) continue;

      if (update.messageStubType === 36 || update.messageStubType === 43) {
        const from = key.remoteJid;
        const msgId = key.id;
        const stored = messageRepository.getDeletedMessage(from, msgId);
        if (stored) {
          const senderName = stored.sender_name || stored.sender_id.split('@')[0];
          const time = new Date(stored.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
          const alert = `🗑 *Message supprimé détecté !*
━━━━━━━━━━━━━━━━━━━━
👤 *De :* ${senderName}
🕐 *À :* ${time}
💬 *Contenu :*
${stored.content}`;
          await sock.sendMessage(from, { text: alert });
        }
      }
    }
  });

  // Notify dashboard of outbound messages
  const originalSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options) => {
    const result = await originalSend(jid, content, options);
    if (result) {
      notifyNewMessage({
        message_id: result.key.id,
        chat_id: jid,
        sender_id: sock.user.id,
        sender_name: 'Bot',
        content: typeof content === 'string' ? content : JSON.stringify(content),
        media_type: 'outbound',
        direction: 'OUTBOUND',
        timestamp: new Date().toISOString(),
      });
    }
    return result;
  };
}

// ============================================================
// COMMAND IMPLEMENTATIONS
// ============================================================

async function handleViewOnce(sock, msg, from, sender, args) {
  try {
    const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    if (!quotedMsg) {
      await sock.sendMessage(from, { text: '⚠️ Réponds à un message à vue unique (Photo/Vidéo) ou un statut avec `.vv` !' }, { quoted: msg });
      return true;
    }

    let targetMedia = quotedMsg.viewOnceMessage?.message ||
                      quotedMsg.viewOnceMessageV2?.message ||
                      quotedMsg.viewOnceMessageV2Extension?.message ||
                      quotedMsg;

    const isImage = targetMedia.imageMessage;
    const isVideo = targetMedia.videoMessage;
    const isAudio = targetMedia.audioMessage;

    if (!isImage && !isVideo && !isAudio) {
      await sock.sendMessage(from, { text: '❌ Pas un média à vue unique supporté.' }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { text: '🔄 Récupération du média verrouillé...' }, { quoted: msg });

    const buffer = await downloadMediaMessage(
      { message: targetMedia, key: msg.key },
      'buffer', {}, { logger: pino({ level: 'silent' }) }
    );

    if (isImage) {
      await sock.sendMessage(from, { image: buffer, caption: '🔓 *Média Vue Unique Déverrouillé !*' }, { quoted: msg });
    } else if (isVideo) {
      await sock.sendMessage(from, { video: buffer, caption: '🔓 *Vidéo Vue Unique Déverrouillée !*' }, { quoted: msg });
    } else if (isAudio) {
      await sock.sendMessage(from, { audio: buffer, mimetype: 'audio/mp4', ptt: true }, { quoted: msg });
    }
    return true;
  } catch (error) {
    logError('Error .vv', error);
    await sock.sendMessage(from, { text: '❌ Échec. Média déjà ouvert ou expiré.' }, { quoted: msg });
    return true;
  }
}

async function handleSticker(sock, msg, from, sender, args) {
  try {
    const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const imageMsg = msg.message.imageMessage || quotedMsg?.imageMessage;
    if (!imageMsg) {
      await sock.sendMessage(from, { text: '⚠️ Envoie/réponds à une photo avec `.sticker` !' }, { quoted: msg });
      return true;
    }
    const buffer = await downloadMediaMessage({ message: imageMsg }, 'buffer', {}, { logger: pino({ level: 'silent' }) });
    const stickerBuffer = await sharp(buffer)
      .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toFormat('webp').toBuffer();
    await sock.sendMessage(from, { sticker: stickerBuffer }, { quoted: msg });
    return true;
  } catch (err) {
    logError('Error sticker', err);
    await sock.sendMessage(from, { text: '❌ Erreur création sticker.' }, { quoted: msg });
    return true;
  }
}

async function handleMusic(sock, msg, from, sender, args) {
  if (!args.length) {
    await sock.sendMessage(from, { text: '🎵 Usage : `.music <titre ou lien YouTube/SoundCloud>`\nEx: `.music The Weeknd Blinding Lights`' }, { quoted: msg });
    return true;
  }
  try {
    await sock.sendMessage(from, { text: `🔍 Recherche : "${args.join(' ')}"...` }, { quoted: msg });
    const tempFile = path.join(DATA_DIR, `audio_${Date.now()}.mp3`);
    await downloadAudio(args.join(' '), tempFile);

    const stats = fs.statSync(tempFile);
    if (stats.size > 16 * 1024 * 1024) {
      fs.unlinkSync(tempFile);
      await sock.sendMessage(from, { text: '❌ Fichier trop gros (>16MB). Essaie un titre plus court.' }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { audio: fs.readFileSync(tempFile), mimetype: 'audio/mpeg', fileName: 'music.mp3' }, { quoted: msg });
    fs.unlinkSync(tempFile);
    return true;
  } catch (err) {
    logError('Error music', err);
    await sock.sendMessage(from, { text: '❌ Échec téléchargement. Titre introuvable ou erreur réseau.' }, { quoted: msg });
    return true;
  }
}

async function handleVideo(sock, msg, from, sender, args) {
  if (!args.length || !args[0].startsWith('http')) {
    await sock.sendMessage(from, { text: '📥 Usage : `.dl <lien YouTube/TikTok/Insta/FB>`' }, { quoted: msg });
    return true;
  }
  try {
    await sock.sendMessage(from, { text: '📥 Téléchargement vidéo en cours...' }, { quoted: msg });
    const tempFile = path.join(DATA_DIR, `video_${Date.now()}.mp4`);
    await runYtDlp([
      '-f', 'best[ext=mp4]/best',
      '-o', tempFile,
      args[0]
    ]);
    const stats = fs.statSync(tempFile);
    if (stats.size > 64 * 1024 * 1024) {
      fs.unlinkSync(tempFile);
      await sock.sendMessage(from, { text: '❌ Vidéo trop grosse (>64MB).' }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { video: fs.readFileSync(tempFile), mimetype: 'video/mp4', caption: '📥 *Vidéo téléchargée*' }, { quoted: msg });
    fs.unlinkSync(tempFile);
    return true;
  } catch (err) {
    logError('Error video', err);
    await sock.sendMessage(from, { text: '❌ Échec. Lien invalide ou vidéo non disponible.' }, { quoted: msg });
    return true;
  }
}

async function handleAddContact(sock, msg, from, sender, args) {
  let name = args[0];
  let number = args[1];

  const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
  if (!number && quotedMsg) {
    const qFrom = quotedMsg.key?.remoteJid || quotedMsg.participant;
    if (qFrom) {
      number = qFrom.replace('@s.whatsapp.net', '').replace('@g.us', '');
      name = name || 'Contact';
    }
  }

  if (!name || !number) {
    await sock.sendMessage(from, { text: '📇 Usage : `.addcontact <Nom> <Numéro>`\nOu réponds à un message : `.addcontact <Nom>`' }, { quoted: msg });
    return true;
  }

  number = number.replace(/\D/g, '');
  if (!number.startsWith('33') && !number.startsWith('225') && !number.startsWith('223') && number.length === 9) {
    number = '33' + number;
  }

  userRepository.upsert({ id: number + '@s.whatsapp.net', phone: number, name });
  await sock.sendMessage(from, { text: `✅ Contact sauvegardé : *${name}* → ${number}` }, { quoted: msg });
  return true;
}

async function handleListContacts(sock, msg, from, sender, args) {
  const entries = userRepository.getAll();
  if (entries.length === 0) {
    await sock.sendMessage(from, { text: '📭 Aucun contact enregistré. Utilise `.addcontact Nom Numéro`' }, { quoted: msg });
    return true;
  }
  let text = '📇 *Contacts du bot :*\n\n';
  entries.forEach((c, i) => {
    text += `${i + 1}. ${c.name || 'Sans nom'} — ${c.phone}\n`;
  });
  await sock.sendMessage(from, { text }, { quoted: msg });
  return true;
}

async function handleDeleteContact(sock, msg, from, sender, args) {
  const number = args[0]?.replace(/\D/g, '');
  if (!number) {
    await sock.sendMessage(from, { text: '❌ Numéro requis. Utilise `.contacts` pour voir la liste.' }, { quoted: msg });
    return true;
  }
  const id = number + '@s.whatsapp.net';
  const user = userRepository.getById(id);
  if (!user) {
    await sock.sendMessage(from, { text: '❌ Contact introuvable.' }, { quoted: msg });
    return true;
  }
  userRepository.setBanned(id, true);
  await sock.sendMessage(from, { text: `🗑 Contact *${user.name}* supprimé.` }, { quoted: msg });
  return true;
}

async function handleAntiDelete(sock, msg, from, sender, args) {
  const chatMsgs = messageRepository.getByChat(from, 10);
  if (chatMsgs.length === 0) {
    await sock.sendMessage(from, { text: '📭 Aucun message en mémoire pour cette discussion.' }, { quoted: msg });
    return true;
  }
  const recent = chatMsgs.reverse();
  let text = '🗂 *Derniers messages en mémoire (anti-delete) :*\n\n';
  recent.forEach(m => {
    const time = new Date(m.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const senderName = m.sender_name || m.sender_id.split('@')[0];
    text += `• [${time}] ${senderName}: ${m.content.slice(0, 100)}\n`;
  });
  await sock.sendMessage(from, { text }, { quoted: msg });
  return true;
}

// Start the bot
startBot().catch(err => {
  logger.error('Fatal error starting bot', { error: err.message, stack: err.stack });
  process.exit(1);
});