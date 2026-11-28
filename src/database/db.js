import { createClient } from '@libsql/client';
import path from 'path';
import fs from 'fs';
import { config } from '../config/index.js';

const dbPath = path.join(config.sessionDir, 'bot.db');
fs.mkdirSync(config.sessionDir, { recursive: true });

// Use libsql client with file: protocol for local SQLite
export const db = createClient({
  url: `file:${dbPath}`,
});

export async function initDatabase() {
  // Users & Contacts
  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      phone TEXT,
      name TEXT,
      is_admin BOOLEAN DEFAULT 0,
      is_banned BOOLEAN DEFAULT 0,
      is_muted BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Message History Log
  await db.execute(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id TEXT UNIQUE,
      chat_id TEXT,
      sender_id TEXT,
      sender_name TEXT,
      content TEXT,
      media_type TEXT,
      direction TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Reminders
  await db.execute(`
    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      chat_id TEXT,
      reminder_text TEXT,
      remind_at DATETIME,
      is_sent BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Polls
  await db.execute(`
    CREATE TABLE IF NOT EXISTS polls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id TEXT UNIQUE,
      creator_id TEXT,
      question TEXT,
      options TEXT,
      votes TEXT,
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Scheduled Broadcasts / Messages
  await db.execute(`
    CREATE TABLE IF NOT EXISTS scheduled_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id TEXT,
      message TEXT,
      cron_expression TEXT,
      send_at DATETIME,
      is_sent BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // System Analytics / Stats Cache
  await db.execute(`
    CREATE TABLE IF NOT EXISTS stats_cache (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Todo Table
  await db.execute(`
    CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      task TEXT,
      is_completed BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Indexes for performance
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(remind_at, is_sent);`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_polls_active ON polls(is_active);`);

  console.log('✅ Database initialized');
}