import { advancedAiService } from '../../services/advancedAiService.js';
import { cryptoService } from '../../services/cryptoService.js';
import { dictionaryService } from '../../services/dictionaryService.js';
import { newsService } from '../../services/newsService.js';
import { calculatorService } from '../../services/calculatorService.js';
import { gamesService } from '../../services/gamesService.js';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'bot_data');

export const advancedHandlers = {
  // DALL-E 3 Image Generation
  async imagine(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, {
        text: '🎨 Usage : `.imagine <description>`\nEx: `.imagine un chat astronaute sur mars`',
      }, { quoted: msg });
      return;
    }

    const prompt = args.join(' ');
    await sock.sendMessage(from, { text: `🎨 Génération de l'image : "${prompt}"...` }, { quoted: msg });

    try {
      const imageUrl = await advancedAiService.generateImage(prompt);
      await sock.sendMessage(from, { image: { url: imageUrl }, caption: `🎨 *Image générée :*\n${prompt}` }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Whisper Audio Transcription
  async transcribe(sock, msg, from, sender, args) {
    const quotedMsg = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const audioMsg = quotedMsg?.audioMessage || quotedMsg?.videoMessage || msg.message.audioMessage || msg.message.videoMessage;

    if (!audioMsg) {
      await sock.sendMessage(from, {
        text: '🎙 Usage : Réponds à un message vocal/vidéo avec `.transcribe` pour le transformer en texte.',
      }, { quoted: msg });
      return;
    }

    await sock.sendMessage(from, { text: '🎙 Transcription en cours...' }, { quoted: msg });

    try {
      const tempFile = path.join(DATA_DIR, `audio_${Date.now()}.ogg`);
      const buffer = await sock.downloadMediaMessage({ message: audioMsg }, 'buffer', {}, { logger: { level: 'silent' } });
      fs.writeFileSync(tempFile, buffer);

      const text = await advancedAiService.transcribeAudio(tempFile);
      fs.unlinkSync(tempFile);

      await sock.sendMessage(from, {
        text: `🎙 *Transcription :*\n━━━━━━━━━━━━━━━━━━━━\n${text}`,
      }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Crypto Price
  async crypto(sock, msg, from, sender, args) {
    if (!args.length) {
      // Show top 10 cryptos
      await sock.sendMessage(from, { text: '💰 Récupération du top 10 cryptos...' }, { quoted: msg });
      try {
        const cryptos = await cryptoService.getTopCryptos();
        let text = '💰 *Top 10 Cryptos (en FCFA)* :\n━━━━━━━━━━━━━━━━━━━━\n';
        cryptos.forEach((c, i) => {
          const change = c.price_change_percentage_24h?.toFixed(2) || '0';
          const emoji = change >= 0 ? '📈' : '📉';
          text += `${i + 1}. ${c.name} (${c.symbol.toUpperCase()}) : ${c.current_price.toLocaleString()} XOF ${emoji} ${change}%\n`;
        });
        await sock.sendMessage(from, { text }, { quoted: msg });
      } catch (error) {
        await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
      }
      return;
    }

    const symbol = args[0].toLowerCase();
    await sock.sendMessage(from, { text: `💰 Recherche du prix pour ${symbol.toUpperCase()}...` }, { quoted: msg });

    try {
      const data = await cryptoService.getPrice(symbol);
      const coinData = data[symbol];
      if (!coinData) {
        await sock.sendMessage(from, { text: `❌ Crypto "${symbol}" non trouvée.` }, { quoted: msg });
        return;
      }

      const text = `💰 *${symbol.toUpperCase()}*
━━━━━━━━━━━━━━━━━━━━
💵 *Prix USD :* $${coinData.usd?.toLocaleString() || 'N/A'}
💶 *Prix EUR :* €${coinData.eur?.toLocaleString() || 'N/A'}
💵 *Prix XOF :* ${coinData.xof?.toLocaleString() || 'N/A'} FCFA
📊 *24h :* ${coinData.usd_24h_change?.toFixed(2) || '0'}%`;
      await sock.sendMessage(from, { text }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Dictionary
  async define(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, {
        text: '📚 Usage : `.define <mot>`\nEx: `.define intelligence`',
      }, { quoted: msg });
      return;
    }

    const word = args.join(' ');
    await sock.sendMessage(from, { text: `📚 Recherche de la définition pour "${word}"...` }, { quoted: msg });

    try {
      const data = await dictionaryService.define(word);
      if (!data) {
        await sock.sendMessage(from, { text: `❌ Aucune définition trouvée pour "${word}".` }, { quoted: msg });
        return;
      }

      const entry = data[0];
      let text = `📚 *Définition de : ${entry.word}*\n━━━━━━━━━━━━━━━━━━━━\n`;
      entry.meanings.forEach(m => {
        text += `\n📝 *${m.partOfSpeech}* :\n`;
        m.definitions.slice(0, 3).forEach((d, i) => {
          text += `${i + 1}. ${d.definition}\n`;
          if (d.example) text += `   💬 *Ex :* ${d.example}\n`;
        });
      });
      await sock.sendMessage(from, { text }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // News
  async news(sock, msg, from, sender, args) {
    const category = args[0] || 'general';
    await sock.sendMessage(from, { text: `📰 Récupération des actualités (${category})...` }, { quoted: msg });

    try {
      const articles = await newsService.getNews(category);
      if (!articles.length) {
        await sock.sendMessage(from, { text: '📭 Aucune actualité trouvée.' }, { quoted: msg });
        return;
      }

      let text = `📰 *Actualités (${category})* :\n━━━━━━━━━━━━━━━━━━━━\n`;
      articles.slice(0, 5).forEach((a, i) => {
        text += `\n${i + 1}. *${a.title}*\n`;
        if (a.description) text += `   ${a.description.slice(0, 100)}...\n`;
        text += `   🔗 ${a.url}\n`;
      });
      await sock.sendMessage(from, { text }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Calculator
  async calc(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, {
        text: '🧮 Usage : `.calc <expression>`\nEx: `.calc 2 + 2 * 5`\nFonctions : sqrt, cos, sin, tan, log, ln, abs, PI',
      }, { quoted: msg });
      return;
    }

    const expression = args.join(' ');
    try {
      const result = calculatorService.evaluate(expression);
      await sock.sendMessage(from, {
        text: `🧮 *Calculatrice*
━━━━━━━━━━━━━━━━━━━━
📝 *Expression :* ${expression}
✅ *Résultat :* ${result}`,
      }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Quiz
  async quiz(sock, msg, from, sender, args) {
    await sock.sendMessage(from, { text: '🎮 Récupération d\'un quiz...' }, { quoted: msg });
    try {
      const quiz = await gamesService.getQuiz();
      const options = [...quiz.incorrect_answers, quiz.correct_answer].sort(() => Math.random() - 0.5);
      const correctIndex = options.indexOf(quiz.correct_answer) + 1;

      let text = `🎮 *Quiz Time !*
━━━━━━━━━━━━━━━━━━━━
❓ *Question :* ${quiz.question}\n\n`;
      options.forEach((opt, i) => {
        text += `${i + 1}. ${opt}\n`;
      });
      text += `\n✅ Réponds avec le numéro (1-${options.length}) !`;

      // Store answer temporarily (in-memory simple solution)
      if (!global.quizAnswers) global.quizAnswers = new Map();
      global.quizAnswers.set(sender, correctIndex);

      await sock.sendMessage(from, { text }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Quiz answer handler
  async quizAnswer(sock, msg, from, sender, args) {
    if (!args.length || isNaN(args[0])) return false;
    if (!global.quizAnswers || !global.quizAnswers.has(sender)) return false;

    const userAnswer = parseInt(args[0]);
    const correctAnswer = global.quizAnswers.get(sender);

    if (userAnswer === correctAnswer) {
      await sock.sendMessage(from, { text: '✅ *Bonne réponse ! Bien joué !* 🎉' }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: `❌ *Mauvaise réponse !* La bonne était : ${correctAnswer}` }, { quoted: msg });
    }
    global.quizAnswers.delete(sender);
    return true;
  },

  // Pun / Joke
  async pun(sock, msg, from, sender, args) {
    try {
      const joke = await gamesService.getPun();
      await sock.sendMessage(from, {
        text: `😂 *Blague :*\n━━━━━━━━━━━━━━━━━━━━\n${joke.setup}\n\n🤣 *Réponse :* ${joke.punchline}`,
      }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Quote
  async quote(sock, msg, from, sender, args) {
    try {
      const quote = await gamesService.getQuote();
      await sock.sendMessage(from, {
        text: `💭 *Citation :*\n━━━━━━━━━━━━━━━━━━━━\n"${quote.content}"\n\n— *${quote.author}*`,
      }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },

  // Fun Fact
  async fact(sock, msg, from, sender, args) {
    try {
      const fact = await gamesService.getFunFact();
      await sock.sendMessage(from, {
        text: `🧠 *Le Saviez-vous ?*\n━━━━━━━━━━━━━━━━━━━━\n${fact.text}`,
      }, { quoted: msg });
    } catch (error) {
      await sock.sendMessage(from, { text: `❌ ${error.message}` }, { quoted: msg });
    }
  },
};