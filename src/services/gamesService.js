import axios from 'axios';
import { logger } from '../utils/logger.js';

export const gamesService = {
  async getQuiz() {
    try {
      const response = await axios.get('https://opentdb.com/api.php?amount=1&type=multiple', { timeout: 10000 });
      return response.data.results[0];
    } catch (error) {
      logger.error('Quiz Error:', { error: error.message });
      throw new Error('Impossible de récupérer le quiz.');
    }
  },

  async getPun() {
    try {
      const response = await axios.get('https://official-joke-api.appspot.com/random_joke', { timeout: 10000 });
      return response.data;
    } catch (error) {
      logger.error('Pun Error:', { error: error.message });
      throw new Error('Impossible de récupérer la blague.');
    }
  },

  async getQuote() {
    try {
      const response = await axios.get('https://api.quotable.io/random', { timeout: 10000 });
      return response.data;
    } catch (error) {
      logger.error('Quote Error:', { error: error.message });
      throw new Error('Impossible de récupérer la citation.');
    }
  },

  async getFunFact() {
    try {
      const response = await axios.get('https://uselessfacts.jsph.pl/random.json?language=fr', { timeout: 10000 });
      return response.data;
    } catch (error) {
      logger.error('FunFact Error:', { error: error.message });
      throw new Error('Impossible de récupérer le fait amusant.');
    }
  },
};