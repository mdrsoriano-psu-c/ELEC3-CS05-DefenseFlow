import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase,one,all,run} from '../src/db/database.js';
import {seed,demoGroupTitle,migrateDemoGroupTitles} from '../src/db/seed.js';
test('demo group labels cover four sample sections without adding records',()=>{
 const db=openDatabase(':memory:');try{seed(db);seed(db);
 assert.deepEqual(all(db,'SELECT title FROM groups ORDER BY title').map(g=>g.title),Array.from({length:20},(_,i)=>demoGroupTitle(i+1)));
 assert.equal(one(db,'SELECT count(*) n FROM defenses').n,20);
 assert.equal(one(db,'SELECT count(*) n FROM users').n,60);
 }finally{db.close();}
});
test('legacy demo labels migrate without changing schedules or real/custom groups',()=>{
 const db=openDatabase(':memory:');try{seed(db);
 const g=one(db,'SELECT id,owner_id FROM groups WHERE title=?',demoGroupTitle(1));
 const d=one(db,'SELECT * FROM defenses WHERE group_id=?',g.id);
 run(db,'UPDATE groups SET title=? WHERE id=?','Sample Capstone 01',g.id);
 run(db,'UPDATE notifications SET message=replace(message,?,?) WHERE defense_id=?',demoGroupTitle(1),'Sample Capstone 01',d.id);
 run(db,"INSERT INTO users(name,email,password,role) VALUES('Real','real@example.org','hash','student')");
 const real=one(db,"SELECT id FROM users WHERE email='real@example.org'");
 run(db,"INSERT INTO groups(title,members,owner_id) VALUES('Sample Capstone 01','Real',?)",real.id);
 const custom=one(db,"SELECT id FROM users WHERE email='student02@example.test'");
 run(db,"INSERT INTO groups(title,members,owner_id) VALUES('Sample Capstone 02','Custom',?)",custom.id);
 assert.equal(migrateDemoGroupTitles(db),1);assert.equal(migrateDemoGroupTitles(db),0);
 assert.equal(one(db,'SELECT title FROM groups WHERE id=?',g.id).title,demoGroupTitle(1));
 assert.deepEqual(one(db,'SELECT * FROM defenses WHERE id=?',d.id),d);
 assert.equal(one(db,'SELECT count(*) n FROM group_students').n,20);
 assert.ok(all(db,'SELECT message FROM notifications WHERE defense_id=?',d.id).every(n=>n.message.startsWith(demoGroupTitle(1)+'\n')));
 assert.equal(one(db,'SELECT title FROM groups WHERE owner_id=?',real.id).title,'Sample Capstone 01');
 assert.ok(one(db,"SELECT id FROM groups WHERE owner_id=? AND title='Sample Capstone 02'",custom.id));
 }finally{db.close();}
});
