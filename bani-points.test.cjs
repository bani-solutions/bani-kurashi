const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
class E{showModal(){this.open=true}close(){this.open=false;this.listeners.close?.()}pause(){this.paused=true}constructor(){this.children=[];this.value='';this.dataset={};this.listeners={};this.classList={add(){},remove(){},toggle(){}}}addEventListener(k,f){this.listeners[k]=f}appendChild(x){this.children.push(x)}setAttribute(){}getAttribute(){return ''}focus(){}select(){}remove(){}append(...xs){this.children.push(...xs)}get textContent(){return this.text||''}set textContent(x){this.text=x;this.children=[]}}
const pk='bani-kurashi-points-v1',lk='bani-kurashi-test-v2';
const item=(id,done=true,type='shopping')=>({id,name:'項目'+id,done,type,due:type==='todo'?'2026-10-27T10:00':''});
function setup({items=[],balance=0,nextReward=0,storage=new Map(),pointsRaw,failKey,failQueue=false}={}){
 if(!storage.has(lk))storage.set(lk,JSON.stringify(items));
 if(pointsRaw!==undefined)storage.set(pk,pointsRaw);else if(!storage.has(pk)&&balance)storage.set(pk,JSON.stringify({version:1,balance,nextReward,claimed:[]}));
 const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,new E());return elements.get(id)};let failure=failKey;
 const body=new E();
 const danceElements=new Map();
 function cloneDance(){
  const dialog=new E();
  for(const id of ['dance-video','dance-error','dance-retry','dance-close'])danceElements.set(id,new E());
  danceElements.get('dance-video').dataset.src='banihei-dance-50p.mp4';
  danceElements.get('dance-video').removeAttribute=()=>{};
  dialog.querySelector=selector=>danceElements.get(selector.slice(1));
  dialog.remove=()=>{for(const id of danceElements.keys())elements.delete(id);elements.delete('dance-dialog')};
  return dialog;
 }
 $('dance-template').content={firstElementChild:{cloneNode:cloneDance}};
 body.appendChild=dialog=>{elements.set('dance-dialog',dialog);for(const [id,element] of danceElements)elements.set(id,element)};
 const ctx={document:{getElementById:id=>id.startsWith('dance-')?elements.get(id)||null:$(id),createTextNode:t=>({textContent:t}),createElement:()=>new E(),querySelectorAll:()=>[],body},localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>{if(k===failure)throw Error('full');storage.set(k,v)},removeItem:k=>storage.delete(k)},Image:class{},window:{},setTimeout:()=>0,clearTimeout(){},Date,console,Blob,URL,confirm:()=>true,navigator:{},location:{hash:''},URLSearchParams};
 vm.createContext(ctx);const source=fs.readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];vm.runInContext(source.replace('})();','window.PointTest={state:function(){return baniPoints},backup:buildBackup,restore:function(value){pendingBackup=value},rewards:pointRewards};})();'),ctx);
 const api=ctx.window.BaniFamily,test=ctx.window.PointTest;
 return {ctx,$,storage,api,test,dance:()=>elements.get('dance-dialog'),exchange:()=>$('clear-done').listeners.click(),message:()=>$('host-message').textContent,points:()=>test.state().balance,fail:k=>failure=k};
}
// Only checked items of the selected list count. Checking alone and ordinary deletion do not earn points.
const a=setup({items:[item('a'),item('b'),item('c'),item('todo',true,'todo'),item('open',false)]});assert.equal(a.points(),0);a.exchange();assert.equal(a.points(),3);assert.equal(a.api.snapshot().length,2);assert.equal(a.$('bani-points').textContent,'3 バニP');a.exchange();assert.equal(a.points(),3);a.$('undo').listeners.click();assert.equal(a.api.snapshot().length,5);a.exchange();assert.equal(a.points(),3,'undo must not allow another credit');a.$('todo').listeners.click();a.exchange();assert.equal(a.points(),4);a.$('clear-all').listeners.click();assert.equal(a.points(),4);
const b=setup({items:[item('a'),item('b'),item('c')],balance:49});b.exchange();assert.equal(b.points(),2);assert.match(b.message(),/50バニP達成/);assert.match(b.message(),/持ち越しは2/);assert.equal(b.test.state().nextReward,1);const reloaded=setup({storage:b.storage});assert.equal(reloaded.points(),2);assert.equal(reloaded.test.state().nextReward,1);
const exact=setup({items:[item('only')],balance:49});exact.exchange();assert.equal(exact.points(),0);
const many=setup({items:Array.from({length:205},(_,i)=>item('many-'+i))});many.exchange();assert.equal(many.points(),5);assert.equal(many.test.state().nextReward,4);assert.ok(many.message().includes(many.test.rewards[0]));assert.ok(many.message().includes(many.test.rewards[1]));assert.equal(new Set(many.test.rewards).size,10);many.test.rewards.forEach(t=>assert.match(t,/バニ[。！]?$/));
// Nothing disappears and no points are earned if either storage or the shared queue rejects the operation.
for(const failKey of [pk,lk]){const f=setup({items:[item('failure')],balance:99,failKey});const oldPoints=f.storage.get(pk);f.exchange();assert.equal(f.points(),99);assert.equal(f.storage.get(pk),oldPoints);assert.equal(f.api.snapshot().length,1);assert.equal(JSON.parse(f.storage.get(lk)).length,1);assert.match(f.message(),/保存できなかった/)}
const q=setup({items:[item('local',false)],balance:98});q.api.activate('user-house',[item('shared')],()=>{throw Error('queue full')},'user');q.exchange();assert.equal(q.points(),98);assert.equal(q.api.snapshot().length,1);assert.equal(JSON.parse(q.storage.get(pk)).balance,98);assert.equal(JSON.parse(q.storage.get(lk))[0].id,'local');
const shared=setup({items:[item('local',false)]});shared.api.activate('user-house',[item('s1')],()=>{},'user');shared.exchange();assert.equal(shared.points(),0);assert.equal(shared.api.snapshot().length,1);shared.api.deactivate();assert.equal(shared.api.snapshot()[0].id,'local');
// A stale second tab reads the current ledger, so it cannot exchange the same IDs twice.
const staleItems=[item('same')],store=new Map([[lk,JSON.stringify(staleItems)]]);const tab1=setup({storage:store}),tab2=setup({storage:store});tab1.exchange();tab2.exchange();assert.equal(JSON.parse(store.get(pk)).balance,1);
// Points travel in backups. Old backups preserve points; restore undo restores the previous point state.
const backup=b.test.backup();assert.equal(backup.baniPoints.balance,2);assert.equal(backup.baniPoints.history[0].items.length,3);const restored=setup({balance:42,items:[item('old',false)]});restored.test.restore(backup);restored.$('restore-confirm').listeners.click();assert.equal(restored.points(),2);assert.equal(restored.test.backup().baniPoints.history[0].items.length,3);restored.$('restore-undo').listeners.click();assert.equal(restored.points(),42);const legacy={app:'bani-kurashi',version:1,items:[item('legacy',false)],chat:[],host:null};restored.test.restore(legacy);restored.$('restore-confirm').listeners.click();assert.equal(restored.points(),42);assert.equal(restored.api.snapshot()[0].id,'legacy');
const claimed=setup({items:[item('claimed')]});claimed.exchange();claimed.$('undo').listeners.click();const exported=claimed.test.backup();const moved=setup();moved.test.restore(exported);moved.$('restore-confirm').listeners.click();moved.exchange();assert.equal(moved.points(),1,'backup restores of exchanged IDs cannot re-credit');
for(const pointsRaw of ['broken','',JSON.stringify({version:1,balance:100,nextReward:0,claimed:[]})]){const bad=setup({items:[item('keep')],pointsRaw});bad.exchange();assert.equal(bad.storage.get(pk),pointsRaw);assert.equal(bad.api.snapshot().length,1);assert.match(bad.$('bani-points').textContent,/読込エラー/)}
// Web Locks may delay an exchange. Do not act on a different list or later arrivals.
const delayed=setup({items:[item('waiting')]});let lockRun;delayed.ctx.navigator.locks={request:(name,fn)=>{lockRun=fn;return Promise.resolve()}};delayed.exchange();delayed.$('todo').listeners.click();lockRun();assert.equal(delayed.points(),0);assert.equal(delayed.api.snapshot().length,1);
const arrivals=setup({items:[item('ready')]});arrivals.ctx.navigator.locks={request:(name,fn)=>{lockRun=fn;return Promise.resolve()}};arrivals.exchange();arrivals.api.receive([item('ready'),item('later')]);lockRun();assert.equal(arrivals.points(),1);assert.equal(arrivals.api.snapshot().length,1);assert.equal(arrivals.api.snapshot()[0].id,'later');
const almost=setup({items:[item('near')],balance:44});almost.exchange();assert.equal(almost.points(),45);assert.match(almost.$('host-message').textContent,/あともうちょっと/);
console.log('PASS: checked-only exchange, per-list counts, no ordinary-delete credit, undo deduplication, 100-point rewards and carryover, multiple milestones, reload, shared queue rollback, scope preservation, stale-tab deduplication, backup/legacy/restore undo and corrupt-data protection');

const oldBalance=setup({items:[item('legacy-80')],balance:80});assert.equal(oldBalance.points(),80);oldBalance.exchange();assert.equal(oldBalance.points(),31);assert.match(oldBalance.message(),/50バニP達成/);



// Dance is unlocked only by the durable point ledger, and opens after a successful milestone.
assert.doesNotMatch(fs.readFileSync('index.html','utf8'), /id="dance-reward"/);
const dance=setup({items:[item('to50')],balance:49});
assert.equal(dance.dance(),undefined);
dance.$('todo').listeners.click();
assert.equal(dance.dance(),undefined);
dance.$('shopping').listeners.click();
dance.exchange();
assert.equal(dance.points(),0);
assert.equal(dance.dance()?.open,true);
dance.$('dance-close').listeners.click();
assert.equal(dance.dance(),undefined);
const dReload=setup({storage:dance.storage});
assert.ok(!dReload.dance()?.open);
dReload.$('todo').listeners.click();
assert.equal(dReload.dance(),undefined);
dReload.$('shopping').listeners.click();
assert.equal(dReload.dance(),undefined);
const dFail=setup({items:[item('fail50')],balance:49,failKey:pk});
dFail.exchange();
assert.ok(!dFail.dance()?.open);
const cycle=setup({balance:49,nextReward:9,items:[item('tenth')]});
cycle.exchange();
assert.equal(cycle.test.state().nextReward,0);
assert.equal(cycle.dance()?.open,true);
const familyDance=setup();
familyDance.api.activate('couple',[item('shared50')],()=>{},'wife');
familyDance.api.sharedPoints({version:1,balance:49,nextReward:1,claimed:[]});
assert.ok(!familyDance.dance()?.open);
familyDance.api.configurePoints(async ids=>({added:1,rewards:1,rewardIndex:1,removed:ids,points:{balance:0}}));
familyDance.exchange();
setImmediate(()=>{
 assert.equal(familyDance.dance()?.open,true);
 familyDance.api.deactivate();
 assert.equal(familyDance.dance(),undefined);
 console.log('PASS: 50P dance on successful exchange only, close, reload, failed exchange, family exchange, tenth milestone');
});
