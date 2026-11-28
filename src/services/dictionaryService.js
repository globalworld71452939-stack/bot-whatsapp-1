import axios from 'axios';
import { logger } from '../utils/logger.js';

export const dictionaryService = {
  async define(word, lang = 'fr') {
    try {
      // Using Free Dictionary API (no key needed)
      const response = await axios.get(
        `https://api.dictionaryapi.dev/api/v2/entries/${lang}/${encodeURIComponent(word)}`,
        { timeout: 10000 }
      );
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      logger.error('Dictionary Error:', { error: error.message });
      throw new Error('Impossible de récupérer la définition.');
    }
  },
};