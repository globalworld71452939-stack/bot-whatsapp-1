import { execFile } from 'child_process';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import pino from 'pino';
import { config } from '../../config/index.js';
import { userRepository } from '../../database/repositories/userRepository.js';
import { messageRepository } from '../../database/repositories/messageRepository.js';
import { logger } from '../../utils/logger.js';

const DATA_DIR = path.join(config.sessionDir, 'bot_data');
fs.mkdirSync(DATA_DIR, { recursive: true });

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

// Helper: extract text from message
function getMessageText(msg) {
  return msg.message.conversation ||
         msg.message.extendedTextMessage?.text ||
         msg.message.imageMessage?.caption ||
         msg.message.videoMessage?.caption || '';
}

export const generalHandlers = {
  // Initialize references to be set by the main bot
  sock: null,
  setSock(sock) {
    this.sock = sock;
  },

  async viewOnce(sock, msg, from, sender, args) {
    try {
      const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
      if (!quotedMsg) {
        await sock.sendMessage(from, { text: '⚠️ Réponds à un message à vue unique (Photo/Vidéo) ou un statut avec `.vv` !' }, { quoted: msg });
        return;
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
        return;
      }

      await sock.sendMessage(from, { text: '🔄 Récupération du média verrouillé...' }, { quoted: msg });

      const buffer = await downloadMediaMessage(
        { message: targetMedia, key: msg.key },
        'buffer', {}, { logger: pino({ level: 'silent' }) }
      );

      // Envoi en PRIVÉ (DM avec soi-même) au lieu du groupe/discussion actuelle
      const privateChat = sender; // JID privé de l'utilisateur

      if (isImage) {
        await sock.sendMessage(privateChat, { image: buffer, caption: '🔓 *Média Vue Unique Déverrouillé !*' });
        await sock.sendMessage(from, { text: '✅ Média envoyé en **privé** (ta conversation avec le bot).' }, { quoted: msg });
      } else if (isVideo) {
        await sock.sendMessage(privateChat, { video: buffer, caption: '🔓 *Vidéo Vue Unique Déverrouillée !*' });
        await sock.sendMessage(from, { text: '✅ Vidéo envoyée en **privé** (ta conversation avec le bot).' }, { quoted: msg });
      } else if (isAudio) {
        await sock.sendMessage(privateChat, { audio: buffer, mimetype: 'audio/mp4', ptt: true });
        await sock.sendMessage(from, { text: '✅ Audio envoyé en **privé** (ta conversation avec le bot).' }, { quoted: msg });
      }
    } catch (error) {
      logger.error('Error .vv:', { error: error.message });
      await sock.sendMessage(from, { text: '❌ Échec. Média déjà ouvert ou expiré.' }, { quoted: msg });
    }
  },

  async sticker(sock, msg, from, sender, args) {
    try {
      const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
      const imageMsg = msg.message.imageMessage || quotedMsg?.imageMessage;
      if (!imageMsg) {
        await sock.sendMessage(from, { text: '⚠️ Envoie/réponds à une photo avec `.sticker` !' }, { quoted: msg });
        return;
      }
      const buffer = await downloadMediaMessage({ message: imageMsg }, 'buffer', {}, { logger: pino({ level: 'silent' }) });
      const stickerBuffer = await sharp(buffer)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .toFormat('webp').toBuffer();
      await sock.sendMessage(from, { sticker: stickerBuffer }, { quoted: msg });
    } catch (err) {
      logger.error('Error sticker:', { error: err.message });
      await sock.sendMessage(from, { text: '❌ Erreur création sticker.' }, { quoted: msg });
    }
  },

  async music(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '🎵 Usage : `.music <titre ou lien YouTube/SoundCloud>`\nEx: `.music The Weeknd Blinding Lights`' }, { quoted: msg });
      return;
    }
    try {
      await sock.sendMessage(from, { text: `🔍 Recherche : "${args.join(' ')}"...` }, { quoted: msg });
      const tempFile = path.join(DATA_DIR, `audio_${Date.now()}.mp3`);
      await downloadAudio(args.join(' '), tempFile);

      const stats = fs.statSync(tempFile);
      if (stats.size > 16 * 1024 * 1024) {
        fs.unlinkSync(tempFile);
        await sock.sendMessage(from, { text: '❌ Fichier trop gros (>16MB). Essaie un titre plus court.' }, { quoted: msg });
        return;
      }

      await sock.sendMessage(from, { audio: fs.readFileSync(tempFile), mimetype: 'audio/mpeg', fileName: 'music.mp3' }, { quoted: msg });
      fs.unlinkSync(tempFile);
    } catch (err) {
      logger.error('Error music:', { error: err.message });
      await sock.sendMessage(from, { text: '❌ Échec téléchargement. Titre introuvable ou erreur réseau.' }, { quoted: msg });
    }
  },

  async video(sock, msg, from, sender, args) {
    if (!args.length || !args[0].startsWith('http')) {
      await sock.sendMessage(from, { text: '📥 Usage : `.dl <lien YouTube/TikTok/Insta/FB>`' }, { quoted: msg });
      return;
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
        return;
      }
      await sock.sendMessage(from, { video: fs.readFileSync(tempFile), mimetype: 'video/mp4', caption: '📥 *Vidéo téléchargée*' }, { quoted: msg });
      fs.unlinkSync(tempFile);
    } catch (err) {
      logger.error('Error video:', { error: err.message });
      await sock.sendMessage(from, { text: '❌ Échec. Lien invalide ou vidéo non disponible.' }, { quoted: msg });
    }
  },

  async addContact(sock, msg, from, sender, args) {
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
      return;
    }

    number = number.replace(/\D/g, '');
    if (!number.startsWith('33') && !number.startsWith('225') && !number.startsWith('223') && number.length === 9) {
      number = '33' + number;
    }

    await userRepository.upsert({ id: number + '@s.whatsapp.net', phone: number, name });
    await sock.sendMessage(from, { text: `✅ Contact sauvegardé : *${name}* → ${number}` }, { quoted: msg });
  },

  async listContacts(sock, msg, from, sender, args) {
    const entries = await userRepository.getAll();
    if (entries.length === 0) {
      await sock.sendMessage(from, { text: '📭 Aucun contact enregistré. Utilise `.addcontact Nom Numéro`' }, { quoted: msg });
      return;
    }
    let text = '📇 *Contacts du bot :*\n\n';
    entries.forEach((c, i) => {
      text += `${i + 1}. ${c.name || 'Sans nom'} — ${c.phone}\n`;
    });
    await sock.sendMessage(from, { text }, { quoted: msg });
  },

  async deleteContact(sock, msg, from, sender, args) {
    const number = args[0]?.replace(/\D/g, '');
    if (!number) {
      await sock.sendMessage(from, { text: '❌ Numéro requis. Utilise `.contacts` pour voir la liste.' }, { quoted: msg });
      return;
    }
    const id = number + '@s.whatsapp.net';
    const user = await userRepository.getById(id);
    if (!user) {
      await sock.sendMessage(from, { text: '❌ Contact introuvable.' }, { quoted: msg });
      return;
    }
    // Soft delete - mark as banned or just clear name
    await userRepository.setBanned(id, true);
    await sock.sendMessage(from, { text: `🗑 Contact *${user.name}* supprimé.` }, { quoted: msg });
  },

  async antiDelete(sock, msg, from, sender, args) {
    const chatMsgs = await messageRepository.getByChat(from, 10);
    if (chatMsgs.length === 0) {
      await sock.sendMessage(from, { text: '📭 Aucun message en mémoire pour cette discussion.' }, { quoted: msg });
      return;
    }
    const recent = chatMsgs.reverse();
    let text = '🗂 *Derniers messages en mémoire (anti-delete) :*\n\n';
    recent.forEach(m => {
      const time = new Date(m.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const senderName = m.sender_name || m.sender_id.split('@')[0];
      text += `• [${time}] ${senderName}: ${m.content.slice(0, 100)}\n`;
    });
    await sock.sendMessage(from, { text }, { quoted: msg });
  },

  async ping(sock, msg, from, sender, args) {
    await sock.sendMessage(from, { text: '🏓 Pong ! Bot 100% actif.' }, { quoted: msg });
  },

  async help(sock, msg, from, sender, args) {
    const { getHelpText } = await import('../../bot/router.js');
    await sock.sendMessage(from, { text: getHelpText() }, { quoted: msg });
  },
};