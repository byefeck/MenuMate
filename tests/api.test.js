import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {createApp} from '../server/app.js';

async function request(path, body) {
  const req = Readable.from(body ? [JSON.stringify(body)] : []);
  Object.assign(req, {url:path,method:body?'POST':'GET',headers:{}});
  const res = {
    writeHead(status, headers) {this.status = status; this.headers = headers; return this;},
    end(data) {this.body = data?.toString();}
  };
  await createApp()(req,res);
  return res;
}
test('Публичные страницы и модули',async()=>{
  for (const path of ['/?table=7','/admin/','/theme.css','/guest/index.js','/cart/index.js','/admin/index.js'])
    assert.equal((await request(path)).status,200,path);
  for (const path of ['/server/app.js','/../server/app.js','/%2e%2e/server/app.js','/CONTEXT.md'])
    assert.equal((await request(path)).status,404,path);
});
test('Учебное меню и правила доступны через API',async()=>{
  const dishes = JSON.parse((await request('/api/menu')).body);
  assert.ok(dishes.some(d => d.id === 'fish'));
  assert.equal(JSON.parse((await request('/api/rules')).body).limit,5);
});
test('Гостевой пример и лимит',async()=>{
  const response=await request('/api/recommend',{stage:'main',cart:['fish'],budget:1500,likes:['кислое'],limit:3});
  const {remaining,items}=JSON.parse(response.body);
  assert.equal(remaining,610);
  assert.equal(items[0].id,'mors');
  assert.equal(items.length,3);
  assert.equal((await request('/api/recommend',{limit:6})).status,400);
});
