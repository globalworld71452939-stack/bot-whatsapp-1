import { config } from '../config/index.js';
import { userRepository } from '../database/repositories/userRepository.js';
import { logger } from '../utils/logger.js';

// In-memory rate limiter (per user)
const rateLimitMap = new Map();

export function rateLimiter(max = config.rateLimitMax, windowMs = config.rateLimitWindow) {
  return (userId) => {
    const now = Date.now();
    const userRequests = rateLimitMap.get(userId) || [];
    const recent = userRequests.filter(t => now - t < windowMs);

    if (recent.length >= max) {
      const oldest = recent[0];
      const waitMs = windowMs - (now - oldest);
      return { allowed: false, retryAfter: Math.ceil(waitMs / 1000) };
    }

    recent.push(now);
    rateLimitMap.set(userId, recent);
    return { allowed: true };
  };
}

export function checkPermissions(sock) {
  return async (msg, from, sender) => {
    // Ensure user exists in DB
    if (!userRepository.getById(sender)) {
      userRepository.upsert({ id: sender, phone: sender.replace('@s.whatsapp.net', ''), name: '' });
    }

    // Check admin FIRST - admins bypass ban/mute/rate-limit
    const admin = isAdmin(sender);
    if (admin) {
      return true; // Immunité totale pour l'admin
    }

    // Check banned
    if (await userRepository.isBanned(sender)) {
      await sock.sendMessage(from, { text: '🚫 Tu es banni du bot.' });
      return false;
    }

    // Check muted
    if (await userRepository.isMuted(sender)) {
      await sock.sendMessage(from, { text: '🔇 Tu es muet, impossible d\'utiliser les commandes.' });
      return false;
    }

    // Rate limit (applies to non-admins)
    const rl = rateLimiter()(sender);
    if (!rl.allowed) {
      await sock.sendMessage(from, { text: `⏳ Trop de requêtes. Réessaie dans ${rl.retryAfter}s.` });
      return false;
    }

    return true;
  };
}

export function isAdmin(sender) {
  return config.adminNumbers.includes(sender) || userRepository.isAdmin(sender);
}