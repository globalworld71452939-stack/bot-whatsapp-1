import axios from 'axios';
import { logger } from '../utils/logger.js';

export const newsService = {
  async getNews(category = 'general', country = 'fr', limit = 5) {
    try {
      // Using GNews free API or similar
      // For now using a free news API endpoint
      const response = await axios.get(
        `https://gnews.io/api/v4/top-headlines?category=${category}&lang=${country}&max=${limit}&apikey=demo`,
        { timeout: 10000 }
      );
      return response.data.articles || [];
    } catch (error) {
      // Fallback to a free alternative
      try {
        const response = await axios.get(
          `https://newsapi.org/v2/top-headlines?country=${country}&category=${category}&pageSize=${limit}&apiKey=demo`,
          { timeout: 10000 }
        );
        return response.data.articles || [];
      } catch (err) {
        logger.error('News Error:', { error: err.message });
        throw new Error('Impossible de récupérer les actualités.');
      }
    }
  },
};