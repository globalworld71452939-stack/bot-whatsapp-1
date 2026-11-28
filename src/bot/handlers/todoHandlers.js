import { todoRepository } from '../../database/repositories/todoRepository.js';
import { logger } from '../../utils/logger.js';

export const todoHandlers = {
  async todo(sock, msg, from, sender, args) {
    if (!args.length) {
      await sock.sendMessage(from, {
        text: '✅ Usage : `.todo <description de la tâche>`\n\nExemple : `.todo Acheter du lait`\n\nTape `.todolist` pour voir toutes tes tâches.',
      }, { quoted: msg });
      return;
    }

    const task = args.join(' ');
    await todoRepository.add(sender, task);

    await sock.sendMessage(from, {
      text: `✅ Tâche ajoutée !\n━━━━━━━━━━━━━━━━━━━━\n📝 *Tâche :* ${task}\n🆔 *ID* : ${Date.now()}`,
    }, { quoted: msg });
  },

  async todolist(sock, msg, from, sender, args) {
    const tasks = await todoRepository.getByUser(sender);
    if (tasks.length === 0) {
      await sock.sendMessage(from, { text: '📭 Tu n\'as aucune tâche en cours.' }, { quoted: msg });
      return;
    }

    let text = `📋 *Tes tâches (${tasks.length})* :
━━━━━━━━━━━━━━━━━━━━\n`;
    tasks.forEach((t, i) => {
      const checkbox = '☐';
      text += `${i + 1}. ${checkbox} ${t.task}\n`;
    });
    text += `━━━━━━━━━━━━━━━━━━━━`;
    await sock.sendMessage(from, { text }, { quoted: msg });
  },

  async done(sock, msg, from, sender, args) {
    if (!args.length || isNaN(args[0])) {
      await sock.sendMessage(from, {
        text: '❌ Usage : `.done <numéro>`\nExemple : `.done 1` pour cocher la première tâche.',
      }, { quoted: msg });
      return;
    }

    const taskId = parseInt(args[0], 10);
    const success = await todoRepository.complete(taskId, sender);

    if (success) {
      await sock.sendMessage(from, {
        text: `✅ Tâche n°${taskId} marquée comme terminée !`,
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, {
        text: `❌ Tâche n°${taskId} introuvable ou déjà terminée.`,
      }, { quoted: msg });
    }
  },
};