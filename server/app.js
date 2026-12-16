import {defaultRules} from '../engine/rules.js';
import {createAdmin} from './admin/index.js';
import {serveWeb} from './web.js';
import {readFileSync} from 'node:fs';
import {recommend} from '../engine/recommend.js';

const menu = JSON.parse(readFileSync(new URL('../data/menu.json', import.meta.url)));
export function createApp(menuData = menu) {
  const menu = structuredClone(menuData);
  const rules = structuredClone(defaultRules);
  const admin = createAdmin({menu, rules});
  return async function handle(req, res) {
    function send(status, value) {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(JSON.stringify(value));
    }
    const path = req.url.split('?')[0];
    if (!path.startsWith('/api/')) return serveWeb(req, res);
    if (await admin(req, res)) return;
    if (req.method === 'GET' && path === '/api/menu') return send(200, menu);
    if (req.method !== 'POST' || path !== '/api/recommend') return send(404, {error:'Маршрут не найден'});
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 32768) return send(413,{error:'Слишком большой запрос'});
      }
      const input = JSON.parse(raw);
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError();
      send(200, recommend(menu,input,rules));
    } catch {
      send(400,{error:'Проверьте JSON и параметры запроса'});
    }
  };
}
