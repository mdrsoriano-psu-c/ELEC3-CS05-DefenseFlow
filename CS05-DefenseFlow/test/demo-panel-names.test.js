import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openDatabase,one,all,run} from '../src/db/database.js';
import {seed,demoPanelName,migrateDemoPanelNames} from '../src/db/seed.js';
test('demo panel display labels preserve role, account counts and credentials',()=>{
 const db=openDatabase(':memory:');try{seed(db);seed(db);
 const rows=all(db,"SELECT * FROM users WHERE role='panel' ORDER BY email");assert.equal(rows.length,20);assert.equal(rows.filter(u=>u.name.startsWith('Panel Chair')).length,4);assert.deepEqual(rows.map(u=>u.name),Array.from({length:20},(_,i)=>demoPanelName(i+1)));assert.equal(one(db,'SELECT count(*) n FROM users').n,60);
 const u=rows[0];const d=one(db,'SELECT * FROM defenses WHERE panel_id=?',u.id);
 run(db,'UPDATE users SET name=? WHERE id=?','Panel Demo 01',u.id);
 run(db,"UPDATE notifications SET message=replace(message,?,?) WHERE defense_id=?",'Panel: Panel Chair 01','Panel: Panel Demo 01',d.id);
 run(db,"INSERT INTO users(name,email,password,role) VALUES('Panel Demo 01','real@example.org','hash','panel')");
 run(db,"UPDATE users SET name='Custom Panel' WHERE email='panel02@example.test'");
 assert.equal(migrateDemoPanelNames(db),1);assert.equal(migrateDemoPanelNames(db),0);
 assert.deepEqual(one(db,'SELECT * FROM users WHERE id=?',u.id),u);assert.deepEqual(one(db,'SELECT * FROM defenses WHERE id=?',d.id),d);
 assert.ok(all(db,'SELECT message FROM notifications WHERE defense_id=?',d.id).every(n=>n.message.endsWith('Panel: Panel Chair 01')));
 assert.equal(one(db,"SELECT name FROM users WHERE email='real@example.org'").name,'Panel Demo 01');assert.equal(one(db,"SELECT name FROM users WHERE email='panel02@example.test'").name,'Custom Panel');
 }finally{db.close();}
});
test('website uses existing app icon as brand and favicon without visible case-study code',()=>{
 for(const f of ['public/index.html','docs/architecture.html','docs/compare.html']){
  const s=readFileSync(new URL('../'+f,import.meta.url),'utf8');assert.match(s,/rel="icon"[^>]+icon-192\.png/);assert.match(s,/<span class="mark"><img src="\/icons\/icon-192\.png"/);assert.doesNotMatch(s,/CS-05/i);
 }
 assert.ok(readFileSync(new URL('../public/icons/icon-192.png',import.meta.url)).length>0);
});
