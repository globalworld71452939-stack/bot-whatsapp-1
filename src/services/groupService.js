import { logger } from '../utils/logger.js';

export const groupService = {
  // Tag all members in a group
  async tagAll(sock, groupJid, message) {
    try {
      const metadata = await sock.groupMetadata(groupJid);
      const participants = metadata.participants;

      const mentions = participants.map(p => p.id);
      const text = message || '📢 *Attention à tous !*';

      await sock.sendMessage(groupJid, {
        text,
        mentions
      });

      return participants.length;
    } catch (error) {
      logger.error('TagAll Error:', { error: error.message });
      throw new Error('Impossible de mentionner tout le monde (pas admin ou erreur).');
    }
  },

  // Kick a user from group
  async kick(sock, groupJid, targetJid) {
    try {
      await sock.groupParticipantsUpdate(groupJid, [targetJid], 'remove');
      return true;
    } catch (error) {
      logger.error('Kick Error:', { error: error.message });
      throw new Error('Impossible d\'expulser (pas admin ou erreur).');
    }
  },

  // Promote user to admin
  async promote(sock, groupJid, targetJid) {
    try {
      await sock.groupParticipantsUpdate(groupJid, [targetJid], 'promote');
      return true;
    } catch (error) {
      logger.error('Promote Error:', { error: error.message });
      throw new Error('Impossible de promouvoir (pas admin ou erreur).');
    }
  },

  // Demote admin
  async demote(sock, groupJid, targetJid) {
    try {
      await sock.groupParticipantsUpdate(groupJid, [targetJid], 'demote');
      return true;
    } catch (error) {
      logger.error('Demote Error:', { error: error.message });
      throw new Error('Impossible de rétrograder (pas admin ou erreur).');
    }
  },

  // Random roll (dice)
  roll(max = 100) {
    return Math.floor(Math.random() * max) + 1;
  },

  // Random choice from options
  choose(options) {
    return options[Math.floor(Math.random() * options.length)];
  },
};