const test=require("node:test");
const assert=require("node:assert/strict");
const {toggle,totals,status,validate,shift}=require("../model.js");
const start="2000-02-28";
const item=()=>({name:"Тест",start,days:2,goal:2,log:{}});

test("Курс включает первый и последний день",()=>{
  const m=item();
  assert.equal(status(m,start).day,1);
  assert.equal(status(m,start).end,"2000-02-29");
  assert.equal(totals([m],shift(start,2)).goal,0);
  m.days=0;
  assert.equal(totals([m],shift(start,2)).goal,2);
});

test("Независимые чекбоксы, сохранение и отмена",()=>{
  const m=item(), now=new Date(2000,1,28,8,5);
  assert.ok(toggle(m,start,1,now));
  assert.equal(toggle(m,shift(start,1),0,now),false);
  assert.deepEqual(validate({version:1,meds:[m]}).meds[0].log[start],[false,"08:05"]);
  m.goal=1;
  assert.throws(()=>validate({version:1,meds:[m]}));
  m.goal=2;
  assert.ok(toggle(m,start,1,now));
  assert.deepEqual(m.log,{});
});
