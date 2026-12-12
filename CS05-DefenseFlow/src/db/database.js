import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function openDatabase(path = process.env.DATABASE_PATH || './data/defenseflow.sqlite') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','panel','coordinator')));
  CREATE TABLE IF NOT EXISTS groups(id INTEGER PRIMARY KEY, title TEXT NOT NULL, members TEXT NOT NULL, owner_id INTEGER NOT NULL REFERENCES users(id), UNIQUE(owner_id,title));
  CREATE TABLE IF NOT EXISTS defenses(id INTEGER PRIMARY KEY, group_id INTEGER NOT NULL REFERENCES groups(id), panel_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, room TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','approved','declined','completed')), notes TEXT NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS availability(id INTEGER PRIMARY KEY, panel_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, UNIQUE(panel_id,day,start,end));
  CREATE TABLE IF NOT EXISTS teaching_imports(panel_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, busy_json TEXT NOT NULL, PRIMARY KEY(panel_id,day));`);
  return db;
}
export const all = (db, sql, ...p) => db.prepare(sql).all(...p);
export const one = (db, sql, ...p) => db.prepare(sql).get(...p);
export const run = (db, sql, ...p) => db.prepare(sql).run(...p);
