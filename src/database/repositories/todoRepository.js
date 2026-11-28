import { db } from '../db.js';

export const todoRepository = {
  async add(userId, task) {
    await db.execute({
      sql: 'INSERT INTO todos (user_id, task) VALUES (?, ?)',
      args: [userId, task]
    });
  },

  async getByUser(userId) {
    const rs = await db.execute({
      sql: 'SELECT * FROM todos WHERE user_id = ? AND is_completed = 0 ORDER BY created_at DESC',
      args: [userId]
    });
    return rs.rows || [];
  },

  async complete(id, userId) {
    const rs = await db.execute({
      sql: 'UPDATE todos SET is_completed = 1 WHERE id = ? AND user_id = ?',
      args: [id, userId]
    });
    return rs.rowsAffected > 0;
  },

  async clear(userId) {
    await db.execute({
      sql: 'DELETE FROM todos WHERE user_id = ?',
      args: [userId]
    });
  }
};