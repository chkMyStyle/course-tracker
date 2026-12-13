const test=require("node:test");
const assert=require("node:assert/strict");
const {toggle,totals,status,validate,shift}=require("../model.js");
const start="2000-02-28";
const item=()=>({name:"Тест",start,days:2,goal:2,log:{}});

test("Старые копии хранят отметки без дозировки",()=>{
  const m=item();
  m.log[start]=[false,"08:05"];
  const [saved]=validate({version:1,meds:[m]}).meds;
  assert.equal(saved.dose,null);
  assert.deepEqual(saved.log,m.log);
});

test("Десятичная запятая и точка без округления и смены единиц",()=>{
  for (const unit of ["мг","мл"]) {
    for (const amount of [" 0,025 ",".025","0.0250"]) {
      const original={version:1,meds:[{...item(),dose:{amount,unit}}]};
      const copy=validate(JSON.parse(JSON.stringify(validate(original))));
      assert.deepEqual(copy.meds[0].dose,{amount:"0.025",unit});
    }
  }
});

test("Нельзя загрузить неверное число или неизвестную единицу",()=>{
  for (const amount of ["0","0,0","-1","5,2.3","1e2","1 000","2мг",null]) {
    assert.throws(()=>validate({version:1,meds:[{...item(),dose:{amount,unit:"мг"}}]}));
  }
  assert.throws(()=>validate({version:1,meds:[{...item(),dose:{amount:"5",unit:"г"}}]}));
});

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
