import axios from 'axios';
import { logger } from '../utils/logger.js';

export const speedTestService = {
  async testSpeed() {
    try {
      // Test de téléchargement rapide d'un fichier de test (ex: 1 Mo depuis Cloudflare/Fast.com ou un CDN)
      const testFileUrl = 'https://speed.hetzner.de/1MB.bin';
      const startTime = Date.now();

      const response = await axios.get(testFileUrl, {
        responseType: 'arraybuffer',
        timeout: 10000,
      });

      const endTime = Date.now();
      const durationSeconds = (endTime - startTime) / 1000;
      const fileSizeInBytes = response.data.byteLength;

      // Vitesse en Mbps (Megabits par seconde)
      const speedBps = (fileSizeInBytes * 8) / durationSeconds;
      const speedMbps = (speedBps / (1024 * 1024)).toFixed(2);
      const pingMs = Math.round(durationSeconds * 100);

      return {
        downloadSpeed: speedMbps,
        ping: pingMs,
      };
    } catch (error) {
      logger.error('SpeedTest Error:', { error: error.message });
      throw new Error('Impossible de mesurer la vitesse de connexion.');
    }
  },
};
