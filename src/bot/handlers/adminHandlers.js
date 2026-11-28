import { userRepository } from '../../database/repositories/userRepository.js';
import { qrService } from '../../services/qrService.js';
import { pairingService } from '../../services/pairingService.js';
import { logger } from '../../utils/logger.js';
import { isAdmin } from '../middleware.js';

function normalizePhone(input) {
  let num = input.replace(/\D/g, '');
  if (!num.startsWith('33') && !num.startsWith('225') && !num.startsWith('223') && num.length === 9) {
    num = '33' + num;
  }
  return num + '@s.whatsapp.net';
}

function checkTargetImmunity(target, sock, from, msg) {
  if (isAdmin(target)) {
    sock.sendMessage(from, { text: '🛡️ *Opération impossible : Cet utilisateur est immunisé (Administrateur).*' }, { quoted: msg });
    return true;
  }
  return false;
}

export const adminHandlers = {
  async ban(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '🚫 Usage : `.ban <numéro>`\nEx: `.ban 0612345678`' }, { quoted: msg });
      return;
    }

    const target = normalizePhone(args[0]);
    if (checkTargetImmunity(target, sock, from, msg)) return;

    userRepository.setBanned(target, true);
    logger.info('User banned', { target, by: sender });
    await sock.sendMessage(from, { text: `✅ *${target} banni du bot.*` }, { quoted: msg });
  },

  async unban(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '✅ Usage : `.unban <numéro>`' }, { quoted: msg });
      return;
    }

    const target = normalizePhone(args[0]);
    userRepository.setBanned(target, false);
    logger.info('User unbanned', { target, by: sender });
    await sock.sendMessage(from, { text: `✅ *${target} débanni.*` }, { quoted: msg });
  },

  async mute(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '🔇 Usage : `.mute <numéro>`' }, { quoted: msg });
      return;
    }

    const target = normalizePhone(args[0]);
    if (checkTargetImmunity(target, sock, from, msg)) return;

    userRepository.setMuted(target, true);
    logger.info('User muted', { target, by: sender });
    await sock.sendMessage(from, { text: `✅ *${target} mis en sourdine.*` }, { quoted: msg });
  },

  async unmute(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '🔊 Usage : `.unmute <numéro>`' }, { quoted: msg });
      return;
    }

    const target = normalizePhone(args[0]);
    userRepository.setMuted(target, false);
    logger.info('User unmuted', { target, by: sender });
    await sock.sendMessage(from, { text: `✅ *${target} réactivé.*` }, { quoted: msg });
  },

  async qr(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '📱 Usage : `.qr <texte ou URL>`\nEx: `.qr https://github.com` ou `.qr Mon texte secret`' }, { quoted: msg });
      return;
    }

    const text = args.join(' ');
    await sock.sendMessage(from, { text: '📱 Génération du QR code...' }, { quoted: msg });

    try {
      const buffer = await qrService.generate(text);
      await sock.sendMessage(from, { image: buffer, caption: `📱 *QR Code généré pour :*\n${text}` }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ Erreur : ${error.message}` }, { quoted: msg });
    }
  },

  async connect(sock, msg, from, sender, args) {
    await pairingService.generatePairingQR(sock, from);
  },

  async broadcast(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, { text: '📢 Usage : `.broadcast <message>`' }, { quoted: msg });
      return;
    }

    const text = args.join(' ');
    const users = userRepository.getAllActive();
    let sent = 0, failed = 0;

    await sock.sendMessage(from, { text: `📢 *Diffusion en cours...* (${users.length} contacts)` }, { quoted: msg });

    for (const user of users) {
      try {
        await sock.sendMessage(user.id, { text: `📢 *Message de l'admin :*\n${text}` });
        sent++;
        await new Promise(r => setTimeout(r, 100)); // Rate limit
      } catch (err) {
        failed++;
        logger.warn('Broadcast failed', { user: user.id, error: err.message });
      }
    }

    await sock.sendMessage(from, {
      text: `✅ *Broadcast terminé !*
━━━━━━━━━━━━━━━━━━━━
✅ *Envoyés :* ${sent}
❌ *Échecs :* ${failed}`,
    }, { quoted: msg });
  },
};