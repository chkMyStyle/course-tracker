const test=require("node:test");
const assert=require("node:assert/strict");
const {toggle,totals,status,validate,shift,formatDose}=require("../model.js");
const start="2000-02-28";
const item=()=>({name:"Тест",start,days:2,goal:2,log:{}});

test("Единицы дозировки сохраняются и согласуются с числом",()=>{
  for (const [unit,amount,word] of [
    ["г","5","г"],["г","1,25","г"],
    ["мерные ложки","1","мерная ложка"],["мерные ложки","2","мерные ложки"],
    ["мерные ложки","5","мерных ложек"],["мерные ложки","12","мерных ложек"],
    ["мерные ложки","21","мерная ложка"],["мерные ложки","0,5","мерной ложки"],
    ["мерные ложки","1,5","мерной ложки"],
    ["таблетки","1","таблетка"],["таблетки","2","таблетки"],["таблетки","11","таблеток"],
    ["таблетки","0,5","таблетки"],["капсулы","21","капсула"],["капсулы","4","капсулы"],
    ["капсулы","14","капсул"],["капли","1","капля"],["капли","22","капли"],
    ["капли","15","капель"],["капли","112","капель"],["мг","2","мг"],["мл","2,5","мл"]
  ]) {
    const data=validate({version:1,meds:[{...item(),dose:{amount,unit}}]});
    const {dose}=validate(JSON.parse(JSON.stringify(data))).meds[0];
    assert.equal(dose.unit,unit);
    assert.equal(formatDose(dose),amount+"\u00a0"+word);
  }
});

test("Старые копии хранят отметки без дозировки",()=>{
  const m=item();
  m.log[start]=[false,"08:05"];
  const [saved]=validate({version:1,meds:[m]}).meds;
  assert.equal(saved.dose,null);
  assert.deepEqual(saved.log,m.log);
});

test("Десятичная запятая и точка без округления и смены единиц",()=>{
  for (const unit of ["мг","мл","г","мерные ложки"]) {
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
  assert.throws(()=>validate({version:1,meds:[{...item(),dose:{amount:"5",unit:"неизвестно"}}]}));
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
