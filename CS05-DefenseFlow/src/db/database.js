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
  const fields = new Set(db.prepare('PRAGMA table_info(users)').all().map(c=>c.name));
  const additions = {email_verified_at:"TEXT",status:"TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending','approved','rejected'))",department:"TEXT NOT NULL DEFAULT ''",school_id:"TEXT NOT NULL DEFAULT ''",photo:"TEXT NOT NULL DEFAULT ''",verifier:'INTEGER NOT NULL DEFAULT 0',reviewed_by:'INTEGER REFERENCES users(id)',reviewed_at:'TEXT',review_reason:"TEXT NOT NULL DEFAULT ''"};
  db.exec('BEGIN IMMEDIATE');
  try {
    for(const [name,definition] of Object.entries(additions)) if(!fields.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
    if(!fields.has('status')) db.exec("UPDATE users SET status='pending' WHERE email NOT LIKE '%@example.test'");
    if(!fields.has("email_verified_at")) db.exec("UPDATE users SET status='pending' WHERE email NOT LIKE '%@example.test' AND verifier=0");
    db.exec(`CREATE TABLE IF NOT EXISTS email_challenges(user_id INTEGER PRIMARY KEY REFERENCES users(id),digest TEXT NOT NULL,expires_at INTEGER NOT NULL,sent_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS account_reviews(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),verifier_id INTEGER NOT NULL REFERENCES users(id),decision TEXT NOT NULL,reason TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE IF NOT EXISTS group_students(group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,user_id INTEGER NOT NULL REFERENCES users(id),PRIMARY KEY(group_id,user_id));
      CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),defense_id INTEGER NOT NULL,kind TEXT NOT NULL,title TEXT NOT NULL,message TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,read_at TEXT,email_state TEXT NOT NULL CHECK(email_state IN ('queued','sent','failed','demo','superseded','skipped')),attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS notification_user ON notifications(user_id,id DESC);
      CREATE INDEX IF NOT EXISTS notification_queue ON notifications(email_state,next_attempt);
      CREATE UNIQUE INDEX IF NOT EXISTS one_real_verifier ON users(verifier) WHERE verifier=1 AND email NOT LIKE '%@example.test';
      CREATE UNIQUE INDEX IF NOT EXISTS one_demo_verifier ON users(verifier) WHERE verifier=1 AND email LIKE '%@example.test';`);
    db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');db.close();throw e;}
  // Connection-local views isolate synthetic data from real accounts in both modes.
  const demo=process.env.DEMO_MODE==='true'||(process.env.DEMO_MODE!=='false'&&process.env.NODE_ENV!=='production');
  db.exec(`CREATE TEMP VIEW scoped_users AS SELECT * FROM users WHERE (email LIKE '%@example.test')=${Number(demo)};
    CREATE TEMP VIEW active_users AS SELECT * FROM scoped_users WHERE status='approved';
    CREATE TEMP VIEW active_groups AS SELECT g.* FROM groups g JOIN active_users u ON u.id=g.owner_id;
    CREATE TEMP VIEW active_defenses AS SELECT d.* FROM defenses d JOIN groups g ON g.id=d.group_id JOIN scoped_users o ON o.id=g.owner_id JOIN scoped_users u ON u.id=d.panel_id;
    CREATE TEMP VIEW active_availability AS SELECT a.* FROM availability a JOIN active_users u ON u.id=a.panel_id;`);
  return db;
}
export const all = (db, sql, ...p) => db.prepare(sql).all(...p);
export const one = (db, sql, ...p) => db.prepare(sql).get(...p);
export const run = (db, sql, ...p) => db.prepare(sql).run(...p);
