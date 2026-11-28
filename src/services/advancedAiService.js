import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';

export const advancedAiService = {
  // DALL-E 3 Image Generation
  async generateImage(prompt) {
    if (!config.openaiApiKey || config.openaiApiKey.startsWith('sk-...')) {
      throw new Error("Clé API OpenAI non configurée.");
    }

    const response = await axios.post(
      'https://api.openai.com/v1/images/generations',
      {
        model: 'dall-e-3',
        prompt,
        n: 1,
        size: '1024x1024',
        response_format: 'url',
      },
      {
        headers: {
          'Authorization': `Bearer ${config.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 45000,
      }
    );

    return response.data.data[0].url;
  },

  // Whisper Audio Transcription
  async transcribeAudio(audioFilePath) {
    if (!config.openaiApiKey || config.openaiApiKey.startsWith('sk-...')) {
      throw new Error("Clé API OpenAI non configurée.");
    }

    const form = new FormData();
    form.append('file', fs.createReadStream(audioFilePath));
    form.append('model', 'whisper-1');
    form.append('language', 'fr');

    const response = await axios.post(
      'https://api.openai.com/v1/audio/transcriptions',
      form,
      {
        headers: {
          ...form.getHeaders(),
          'Authorization': `Bearer ${config.openaiApiKey}`,
        },
        timeout: 60000,
      }
    );

    return response.data.text;
  },
};