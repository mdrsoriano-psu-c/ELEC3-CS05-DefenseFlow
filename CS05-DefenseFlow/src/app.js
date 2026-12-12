import { createServer } from 'node:http';
import { readFile } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve,extname } from 'node:path';
import { apiRouter } from './routes/api.js';
import { headers,logger,errorHandler } from './middleware/http.js';
import { HttpError } from './services/validation.js';
import { createHolidayService } from './services/holidays.js';
const root=fileURLToPath(new URL('../',import.meta.url));const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
export function handler(db,holiday=createHolidayService()){const api=apiRouter(db,holiday);return async(req,res)=>{const url=new URL(req.originalUrl||req.url,'http://localhost');if(url.pathname.startsWith('/api/'))return api(req,res,url);if(req.method!=='GET')throw new HttpError(404,'Not found.');const map={'/':'public/index.html','/architecture':'docs/architecture.html','/compare':'docs/compare.html','/style.css':'public/style.css','/app.js':'public/app.js','/theme.js':'public/theme.js'};let file=map[url.pathname];if(/^\/screenshots\/[a-zA-Z0-9_-]+\.png$/.test(url.pathname))file='docs'+url.pathname;if(!file)throw new HttpError(404,'Page not found.');const path=resolve(root,file);const data=await new Promise((ok,fail)=>readFile(path,(error,content)=>error?fail(new HttpError(404,'Page not found.')):ok(content)));res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(data);};}
export function nativeServer(db,holiday){const handle=handler(db,holiday);return createServer((req,res)=>{headers(res);logger(req,res,()=>{handle(req,res).catch(e=>errorHandler(e,req,res));});});}
export async function createApp(db,holiday){const {default:express}=await import('express');const {default:helmet}=await import('helmet');const app=express();app.disable('x-powered-by');app.use(helmet({contentSecurityPolicy:false}));app.use((req,res,next)=>{headers(res);next();});app.use(logger);app.use(express.json({limit:'64kb'}));app.use((req,res,next)=>{handlerInstance(req,res).catch(next);});const handlerInstance=handler(db,holiday);app.use(errorHandler);return app;}
