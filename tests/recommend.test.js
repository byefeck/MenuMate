import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend} from '../engine/recommend.js';
const menu = JSON.parse(readFileSync(new URL('../data/menu.json',import.meta.url)));
const base = {stage:'main',cart:['fish'],budget:1500,likes:['кислое']};
const ids = (options = {}, data = menu) => recommend(data,{...base,...options}).items.map(i=>i.id);
test('Уместная пара и остаток личного бюджета',()=>{
  assert.equal(recommend(menu,base).remaining,610);
  assert.equal(ids()[0],'mors');
  assert.deepEqual(ids({budget:990}),['water']);
  assert.equal(recommend(menu,{...base,budget:989}).status,'empty');
});
test('Изменение наличия и ограничений',()=>{
  const changed=menu.map(d=>d.id==='mors'?{...d,available:false}:d);
  assert.ok(!ids({},changed).includes('mors'));
  assert.ok(!ids({exclude:['клюква']}).includes('mors'));
  assert.ok(!ids({hidden:['mors']}).includes('mors'));
});
test('Аллерген и неизвестный состав исключены',()=>{
  assert.deepEqual(ids({stage:'dessert',allergies:['арахис'],hidden:['water','tea','mors']}),['sorbet']);
});
test('Возраст и отключение советов',()=>{
  assert.ok(!ids().includes('wine'));
  assert.ok(ids({adult:true}).includes('wine'));
  assert.equal(recommend(menu,{...base,enabled:false}).status,'off');
  assert.deepEqual(ids({enabled:false}),[]);
});
test('Лимит, стартовый этап и проверка входа',()=>{
  assert.equal(ids().length,5);
  assert.equal(ids({limit:3}).length,3);
  assert.ok(ids({stage:'start',cart:[]}).includes('salad'));
  for(const params of [{limit:6},{adult:'false'},{cart:['missing']},{budget:-5}])
    assert.throws(()=>ids(params),TypeError);
});
test('Правила ресторана ограничивают количество вариантов и категории',()=>{
  const rules={limit:3,stages:{main:['side','drink']}};
  assert.equal(recommend(menu,base,rules).items.length,3);
  assert.equal(recommend(menu,{...base,limit:1},rules).items.length,1);
  rules.stages.main=['side'];
  assert.deepEqual(recommend(menu,base,rules).items.map(x=>x.id),['rice','veg']);
});
