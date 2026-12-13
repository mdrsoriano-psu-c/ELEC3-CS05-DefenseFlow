import {deliverQueued} from './services/notifications.js';
import { openDatabase,one } from './db/database.js';
import { seed,migrateDemoGroupTitles,migrateDemoPanelNames } from './db/seed.js';
import { createApp,nativeServer } from './app.js';
import {bootstrapVerifier} from './services/accounts.js';
const db=openDatabase();if(process.env.AUTO_SEED!=='false'&&!one(db,'SELECT id FROM users LIMIT 1'))seed(db);if(process.env.DEMO_MODE==='true'||(process.env.DEMO_MODE!=='false'&&process.env.NODE_ENV!=='production')){migrateDemoGroupTitles(db);migrateDemoPanelNames(db);}bootstrapVerifier(db);const port=Number(process.env.PORT||3000);
// Offline review mode is explicit; normal npm start always uses real Express + Helmet.
const app=process.env.OFFLINE_REVIEW==='true'?nativeServer(db):await createApp(db);const server=app.listen(port,'0.0.0.0',()=>console.log(`DefenseFlow listening on http://localhost:${port}`));
let delivery;const tick=()=>{if(!delivery)delivery=deliverQueued(db).catch(e=>console.error('Notification delivery check failed:',e.message)).finally(()=>{delivery=null;});};const timer=setInterval(tick,15000);tick();
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{clearInterval(timer);server.close(async()=>{await delivery;db.close();process.exit(0);});});
