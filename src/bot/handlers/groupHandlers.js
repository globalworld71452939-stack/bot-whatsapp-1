import { groupService } from '../../services/groupService.js';
import { isAdmin } from '../middleware.js';

export const groupHandlers = {
  // Tag all
  async tagall(sock, msg, from, sender, args) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: '❌ Cette commande ne fonctionne que dans les groupes.' }, { quoted: msg });
      return;
    }

    // Check if sender is admin
    const metadata = await sock.groupMetadata(from);
    const senderIsAdmin = metadata.participants.find(p => p.id === sender && (p.admin === 'admin' || p.admin === 'superadmin'));
    if (!senderIsAdmin && !isAdmin(sender)) {
      await sock.sendMessage(from, { text: '🛡️ Seuls les admins du groupe peuvent utiliser cette commande.' }, { quoted: msg });
      return;
    }

    const message = args.join(' ') || '📢 *Attention à tous !*';
    try {
      const count = await groupService.tagAll(sock, from, message);
      await sock.sendMessage(from, { text: `✅ ${count} membres mentionnés !` }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Kick
  async kick(sock, msg, from, sender, args) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: '❌ Cette commande ne fonctionne que dans les groupes.' }, { quoted: msg });
      return;
    }

    const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const target = quotedMsg?.key?.participant || (args[0] ? args[0].replace(/\D/g, '') + '@s.whatsapp.net' : null);

    if (!target) {
      await sock.sendMessage(from, { text: '👢 Usage : `.kick` (en répondant à un message) ou `.kick <numéro>`' }, { quoted: msg });
      return;
    }

    // Check admin
    const metadata = await sock.groupMetadata(from);
    const senderIsAdmin = metadata.participants.find(p => p.id === sender && (p.admin === 'admin' || p.admin === 'superadmin'));
    if (!senderIsAdmin && !isAdmin(sender)) {
      await sock.sendMessage(from, { text: '🛡️ Seuls les admins du groupe peuvent utiliser cette commande.' }, { quoted: msg });
      return;
    }

    // Protect admins
    const targetIsAdmin = metadata.participants.find(p => p.id === target && (p.admin === 'admin' || p.admin === 'superadmin'));
    if (targetIsAdmin) {
      await sock.sendMessage(from, { text: '🛡️ Impossible d\'expulser un administrateur.' }, { quoted: msg });
      return;
    }

    try {
      await groupService.kick(sock, from, target);
      await sock.sendMessage(from, { text: `✅ *${target.split('@')[0]}* a été expulsé du groupe.` }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Promote
  async promote(sock, msg, from, sender, args) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: '❌ Cette commande ne fonctionne que dans les groupes.' }, { quoted: msg });
      return;
    }

    const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const target = quotedMsg?.key?.participant || (args[0] ? args[0].replace(/\D/g, '') + '@s.whatsapp.net' : null);

    if (!target) {
      await sock.sendMessage(from, { text: '⬆️ Usage : `.promote` (en répondant) ou `.promote <numéro>`' }, { quoted: msg });
      return;
    }

    // Only superadmin or bot admin can promote
    if (!isAdmin(sender)) {
      await sock.sendMessage(from, { text: '🛡️ Seuls les admins du bot peuvent promouvoir.' }, { quoted: msg });
      return;
    }

    try {
      await groupService.promote(sock, from, target);
      await sock.sendMessage(from, { text: `✅ *${target.split('@')[0]}* est maintenant admin !` }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Demote
  async demote(sock, msg, from, sender, args) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: '❌ Cette commande ne fonctionne que dans les groupes.' }, { quoted: msg });
      return;
    }

    const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const target = quotedMsg?.key?.participant || (args[0] ? args[0].replace(/\D/g, '') + '@s.whatsapp.net' : null);

    if (!target) {
      await sock.sendMessage(from, { text: '⬇️ Usage : `.demote` (en répondant) ou `.demote <numéro>`' }, { quoted: msg });
      return;
    }

    // Only superadmin or bot admin can demote
    if (!isAdmin(sender)) {
      await sock.sendMessage(from, { text: '🛡️ Seuls les admins du bot peuvent rétrograder.' }, { quoted: msg });
      return;
    }

    try {
      await groupService.demote(sock, from, target);
      await sock.sendMessage(from, { text: `✅ *${target.split('@')[0]}* n'est plus admin.` }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Roll dice
  async roll(sock, msg, from, sender, args) {
    const max = args[0] ? parseInt(args[0]) : 100;
    if (isNaN(max) || max < 1) {
      await sock.sendMessage(from, { text: '🎲 Usage : `.roll [max]` (défaut: 100)' }, { quoted: msg });
      return;
    }
    const result = groupService.roll(max);
    await sock.sendMessage(from, { text: `🎲 *Lancé de dé (1-${max}) :* ${result}` }, { quoted: msg });
  },

  // Choose random
  async choose(sock, msg, from, sender, args) {
    if (args.length < 2) {
      await sock.sendMessage(from, { text: '🤔 Usage : `.choose <option1> | <option2> | ...`' }, { quoted: msg });
      return;
    }
    const options = args.join(' ').split('|').map(o => o.trim()).filter(o => o);
    if (options.length < 2) {
      await sock.sendMessage(from, { text: '🤔 Usage : `.choose <option1> | <option2> | ...`' }, { quoted: msg });
      return;
    }
    const choice = groupService.choose(options);
    await sock.sendMessage(from, { text: `🤔 *Choix aléatoire :* ${choice}` }, { quoted: msg });
  },
};