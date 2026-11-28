import { makeWASocket, useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import pino from 'pino';
import fs from 'fs';
import path from 'path';
import { qrService } from './qrService.js';
import { logger } from '../utils/logger.js';
import { config } from '../config/index.js';

export const pairingService = {
  async generatePairingQR(adminSock, adminChatId) {
    const tempSessionDir = path.join(config.sessionDir, `pairing_${Date.now()}`);
    fs.mkdirSync(tempSessionDir, { recursive: true });

    await adminSock.sendMessage(adminChatId, { text: '⏳ Génération d\'un nouveau QR Code de connexion... Veuillez patienter 5 secondes.' });

    const { state, saveCreds } = await useMultiFileAuthState(tempSessionDir);

    const tempSock = makeWASocket({
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: ['Bot WhatsApp (Client)', 'Chrome', '2.0.0'],
    });

    tempSock.ev.on('creds.update', saveCreds);

    return new Promise((resolve) => {
      let qrSent = false;

      tempSock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr && !qrSent) {
          qrSent = true;
          try {
            const buffer = await qrService.generate(qr);
            await adminSock.sendMessage(adminChatId, {
              image: buffer,
              caption: '🔐 *QR CODE DE CONNEXION BOT*\n\nScanne ce QR code avec l\'application WhatsApp (Appareils connectés -> Connecter un appareil) pour connecter un nouvel utilisateur autorisé !\n\n_Ce QR code expire dans 60 secondes._',
            });
            resolve(true);
          } catch (err) {
            logger.error('Failed to send pairing QR', { error: err.message });
            await adminSock.sendMessage(adminChatId, { text: `❌ Erreur génération QR : ${err.message}` });
            resolve(false);
          } finally {
            // Nettoyage après envoi
            setTimeout(() => {
              try {
                tempSock.end(undefined);
              } catch (e) {}
            }, 5000);
          }
        }

        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          if (statusCode === DisconnectReason.loggedOut) {
            logger.info('Pairing session logged out');
          }
        } else if (connection === 'open') {
          await adminSock.sendMessage(adminChatId, { text: '✅ Appareil connecté avec succès via le QR code administrateur !' });
          tempSock.end(undefined);
        }
      });

      // Timeout après 60 secondes si non scanné
      setTimeout(async () => {
        if (!qrSent) {
          try {
            tempSock.end(undefined);
          } catch (e) {}
          await adminSock.sendMessage(adminChatId, { text: '❌ Temps écoulé : Aucun scan détecté pour le QR code.' });
          resolve(false);
        }
      }, 60000);
    });
  },
};
