import axios from 'axios';
import { logger } from '../utils/logger.js';

// Using exchangerate.host (free, no API key needed, supports crypto too)
const API_BASE = 'https://api.exchangerate.host';

export const currencyService = {
  async convertToXOF(amount, fromCurrency) {
    const from = fromCurrency.toUpperCase();
    const to = 'XOF'; // Franc CFA (BCEAO)

    try {
      // Handle crypto symbols (BTC, ETH, etc.) - exchangerate.host supports them
      const response = await axios.get(`${API_BASE}/convert`, {
        params: {
          from,
          to,
          amount,
        },
        timeout: 10000,
      });

      const data = response.data;

      if (!data.success || data.result === null || data.result === undefined) {
        throw new Error(`Conversion impossible pour ${from} → XOF`);
      }

      const rate = data.info?.rate || (data.result / amount);
      const result = data.result;

      return {
        from,
        to,
        amount,
        result: Math.round(result), // XOF has no decimals
        rate: rate.toFixed(2),
        date: data.date,
      };
    } catch (error) {
      logger.error('Currency conversion error:', {
        error: error?.response?.data?.error || error.message,
        from,
        amount
      });

      if (error?.response?.status === 400) {
        throw new Error(`Devise "${from}" non reconnue. Exemples : USD, EUR, BTC, ETH, GBP, CNY, NGN...`);
      }
      throw new Error(`Erreur de conversion : ${error.message}`);
    }
  },

  async getSupportedCurrencies() {
    try {
      const response = await axios.get(`${API_BASE}/symbols`, { timeout: 5000 });
      return response.data.symbols || {};
    } catch {
      return {};
    }
  },

  formatOutput(data) {
    const { from, to, amount, result, rate, date } = data;

    // Format numbers with spaces for thousands
    const formatNum = (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

    return `💱 *Conversion vers Franc CFA (XOF)*
━━━━━━━━━━━━━━━━━━━━
💰 *Montant :* ${formatNum(amount)} ${from}
📊 *Taux :* 1 ${from} = ${formatNum(rate)} ${to}
💵 *Résultat :* **${formatNum(result)} ${to}**
📅 *Taux du :* ${date}`;
  },
};