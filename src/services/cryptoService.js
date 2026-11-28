import axios from 'axios';
import { logger } from '../utils/logger.js';

export const cryptoService = {
  async getPrice(symbol) {
    try {
      // CoinGecko free API - no key needed
      const response = await axios.get(
        `https://api.coingecko.com/api/v3/simple/price?ids=${symbol.toLowerCase()}&vs_currencies=usd,eur,xof&include_24hr_change=true`,
        { timeout: 10000 }
      );
      return response.data;
    } catch (error) {
      logger.error('Crypto Price Error:', { error: error.message });
      throw new Error('Impossible de récupérer le prix de la crypto.');
    }
  },

  async getTopCryptos() {
    try {
      const response = await axios.get(
        'https://api.coingecko.com/api/v3/coins/markets?vs_currency=xof&order=market_cap_desc&per_page=10&page=1&sparkline=false',
        { timeout: 10000 }
      );
      return response.data;
    } catch (error) {
      logger.error('Top Cryptos Error:', { error: error.message });
      throw new Error('Impossible de récupérer les tops cryptos.');
    }
  }
};