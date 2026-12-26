"use strict";
const {localDate, shift, status:courseStatus, entries, count, totals, toggle, validate} = Course;
const $ = selector => document.querySelector(selector);
const key = "kurs-tracker.sections.v2";
let book, current;
const activeKey=key+".current";
function activeSection(data) {return data.sections.find(s=>s.id===current)||data.sections[0]}
function showSection(id){
  current=id;
  diary=activeSection(book);
  current=diary?.id;
  try {
    if (diary) localStorage.setItem(activeKey,current);
    else localStorage.removeItem(activeKey);
  } catch {}
  sheet.close();
  render();
}
const sheet = $("#sheet"), content = $("#content");
const weekdays = ["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const dateLabel = (date, options={day:"numeric",month:"long"}) =>
  new Date(date+"T12:00:00").toLocaleDateString("ru-RU", options);
const full = date => dateLabel(date,{day:"numeric",month:"long",year:"numeric"}).replace(/ г\.$/,"");
const weekday = date => new Date(date+"T12:00:00").getDay();
let today = localDate(new Date()), selected = today;
let diary, snapshot, timer;
const plural = n => n%100>=11 && n%100<=14 ? "приёмов" : n%10===1 ? "приём" : [2,3,4].includes(n%10) ? "приёма" : "приёмов";
function message(node, text) {
  node.hidden=!text;
  node.textContent=text;
}
function toast(text) {
  clearTimeout(timer);
  message($("#toast"),text);
  timer=setTimeout(()=>message($("#toast"),""),2100);
}
function read() {
  try {
    const value = localStorage.getItem(key);
    book=value===null ? {version:2,sections:[]} : Sections.validateAll(JSON.parse(value));
    current=current || localStorage.getItem(activeKey);
    diary=activeSection(book);
    current=diary?.id;
    snapshot=value;
    message($("#error"),"");
    return true;
  } catch {
    message($("#error"),"Не удалось открыть дневник. Проверьте доступ к хранилищу браузера. Записи не изменены.");
    return false;
  }
}
function save(data) {
  const next=structuredClone(book);
  next.sections[next.sections.findIndex(s=>s.id===current)]=data;
  return saveBook(next,current);
}
function saveBook(data,id) {
  try {
    const next=Sections.validateAll(data,{allowEmpty:true});
    if (localStorage.getItem(key)!==snapshot) {
      refresh();
      throw Error("Дневник изменился в другом окне. Проверьте отметки.");
    }
    const value=next.sections.length?JSON.stringify(next):null;
    if (value===null) localStorage.removeItem(key);
    else localStorage.setItem(key,value);
    snapshot=value;
    book=next;
    message($("#error"),"");
    showSection(id);
    return true;
  } catch(e) {
    message($(sheet.open?"#warning":"#error"),e.name==="Error" ? e.message : "Не удалось сохранить запись. Проверьте свободное место и доступ к хранилищу.");
    return false;
  }
}
function select(date) {
  selected=date;
  render();
}
function render() {
  $("#welcome").hidden=!!diary;
  $("#switcher").hidden=$(".heading").hidden=$("nav").hidden=!diary;
  $("#preferences").disabled=false;
  if (!diary) {
    selected=today;
    $("#empty").hidden=$("#diary").hidden=true;
    $("#cards").replaceChildren();
    return;
  }
  const isToday = selected===today;
  $("#heading").textContent = isToday?"Сегодня":selected===shift(today,-1)?"Вчера":dateLabel(selected);
  const dayName=dateLabel(selected,{weekday:"long"});
  $("#subtitle").textContent = dayName[0].toUpperCase()+dayName.slice(1)+", "+(isToday||selected===shift(today,-1)?full(selected):selected.slice(0,4));
  $("#today").hidden = isToday;
  const monday=shift(selected,-((weekday(selected)+6)%7));
  $("#prev").disabled=monday<"1900-01-08";
  $("#next").disabled=shift(monday,7)>today;
  $("#next").onclick=()=>select(shift(selected,7)>today?today:shift(selected,7));
  $("#prev").onclick=()=>select(shift(selected,-7));
  const meds=diary.meds;
  $("#week").replaceChildren();
  for (let i=0;i<7;i++) {
    const date=shift(monday,i);
    const btn=document.createElement("button");
    const dow=document.createElement("small");
    dow.textContent=weekdays[weekday(date)];
    btn.append(dow,String(Number(date.slice(-2))));
    btn.disabled=date>today;
    btn.setAttribute("aria-pressed",String(date===selected));
    if (date===today) btn.setAttribute("aria-current","date");
    const {done,goal}=totals(meds,date);
    btn.setAttribute("aria-label",full(date)+", "+done+" "+plural(done));
    if (done) btn.className=done===goal?"marked complete":"marked";
    btn.onclick=()=>select(date);
    $("#week").append(btn);
  }
  $("#sectionName").textContent=diary.name;
  $("#choose").setAttribute("aria-label","Выбрать раздел · "+diary.name);
  $("#choose .section-icon use").setAttribute("href","#"+diary.icon);
  message($("#description"),diary.description);
  $("#empty").hidden=!!meds.length;
  $("#diary").hidden=!meds.length;
  $("#cards").replaceChildren();
  meds.forEach((m,index)=>{
    const card=$("#card").content.firstElementChild.cloneNode(true);
    const find=selector=>card.querySelector(selector);
    const {day,end,active}=courseStatus(m,selected);
    const times=entries(m,selected);
    const done=count(m,selected);
    const quickEdit=find(".quick-edit");
    quickEdit.querySelector("span").textContent=m.name;
    quickEdit.setAttribute("aria-label","Редактировать «"+m.name+"»");
    quickEdit.onclick=()=>edit(index,true);
    if (m.dose) message(find(".amount"),Course.formatDose(m.dose)+" за приём");
    message(find(".note"),m.note);
    find(".badge use").setAttribute("href","#"+m.icon);
    const group=find(".counter");
    group.setAttribute("role","group");
    group.setAttribute("aria-label",m.name);
    if (m.goal>3) card.classList.add("many");
    if (active) {
      for (let slot=0;slot<m.goal;slot++) {
        const label=element("label","",group);
        const checkbox=element("input","",label);
        checkbox.type="checkbox";
        checkbox.checked=times[slot]!==undefined && times[slot]!==false;
        checkbox.setAttribute("aria-label",m.name+", приём "+(slot+1)+" из "+m.goal);
        checkbox.id="dose-"+index+"-"+slot;
        checkbox.onchange=()=>mark(index,slot,checkbox.id);
        const box=element("span","",label);
        if (checkbox.checked) box.append($("#tick").content.cloneNode(true));
        else box.textContent=String(slot+1);
        box.setAttribute("aria-hidden","true");
        if (times.some(Boolean)) element("small",times[slot]||"",label);
      }
    }
    find(".last").textContent=active ? "Отмечено "+done+" из "+m.goal : "Вне курса";
    if (active && done===m.goal) card.classList.add("complete");
    find(".day").textContent=active && !m.days ? "День "+day : active ? "День "+day+" из "+m.days : day<1 ? "Курс не начался" : "Курс завершён";
    const boundary=day<1 ? m.start : end;
    find(".until").textContent=!boundary?"Без срока":(day<1?"Начало ":"По ")+(boundary.slice(0,4)===selected.slice(0,4)?dateLabel(boundary):full(boundary));
    const bar=find("progress");
    bar.hidden=!m.days;
    bar.max=m.days||1;
    bar.value=Math.max(0,Math.min(day,m.days));
    bar.setAttribute("aria-label","Дни курса — "+m.name);
    $("#cards").append(card);
  });
  const {done,goal}=totals(meds,selected);
  $("#total").textContent=goal ? done+" из "+goal : "Нет активных";
  $("#total").classList.toggle("complete",goal>0 && done===goal);
}
function mark(index,slot,id) {
  const now=new Date();
  if (localDate(now)!==today) {
    refresh();
    toast("Дата изменилась. Проверьте выбранный день.");
    return;
  }
  const next=structuredClone(diary);
  const med=next.meds[index];
  if (!toggle(med,selected,slot,now) || !save(next)) render();
  document.getElementById(id)?.focus({preventScroll:true});
}
function modal(title) {
  $("#title").textContent=title;
  content.replaceChildren();
  message($("#warning"),"");
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop=0;
}
function element(tag,text="",parent=content) {
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}
function action(label,fn,style="secondary",parent=content) {
  const btn=element("button",label,parent);
  btn.className=style;
  btn.type="button";
  btn.onclick=fn;
  return btn;
}
function field(form,label,type,value,attrs={}) {
  const input=element("input","",element("label",label,form));
  Object.assign(input,{type,value,required:true},attrs);
  return input;
}
function chooseDate() {
  modal("Выбрать дату");
  const form=element("form");
  const input=field(form,"День дневника","date",selected,{min:"1900-01-01",max:today});
  action("Открыть день",null,"primary",form).type="submit";
  form.onsubmit=e=>{e.preventDefault();sheet.close();select(input.value)};
}
function sectionIcon(id){
  const icon=$("#choose .section-icon").cloneNode(true);
  icon.querySelector("use").setAttribute("href","#"+id);
  icon.setAttribute("aria-hidden","true");
  return icon;
}
function sectionPicker(){
  modal("Мои разделы");
  for(const s of book.sections){
    const btn=action("",()=>showSection(s.id),"section-option");
    btn.append(sectionIcon(s.icon));
    const text=element("span","",btn);
    text.className="section-copy";
    element("b",s.name,text);
    if(s.description) element("small",s.description,text);
    btn.setAttribute("aria-pressed",String(s.id===current));
    if(s.id===current) btn.append($("#tick").content.cloneNode(true));
  }
  action("Изменить текущий раздел",()=>sectionForm(diary));
  action("Сохранить раздел в файл",()=>exportSection(diary,sectionPicker));
  action("＋ Создать раздел",()=>sectionForm(),"primary");
  action("Загрузить из файла",chooseFile);
}
function sectionForm(old){
  modal(old?"Изменить раздел":"Новый раздел");
  const form=element("form");
  const name=field(form,"Название раздела","text",old?.name||"",{maxLength:60,autocomplete:"off",placeholder:"Например, Витамины"});
  const desc=element("textarea","",element("label","Короткое описание (необязательно)",form));
  Object.assign(desc,{value:old?.description||"",rows:2,maxLength:160,placeholder:"Что входит в раздел и когда его открывать",autocomplete:"off"});
  const choices=element("fieldset","",form);
  choices.className="icon-field";
  element("legend","Значок раздела",choices);
  const grid=element("div","",choices);
  grid.className="icon-grid";
  for(const [id,title] of Object.entries(Sections.icons)){
    const label=element("label","",grid);
    label.title=title;
    const radio=element("input","",label);
    Object.assign(radio,{type:"radio",name:"icon",value:id,checked:id===(old?.icon||"jar")});
    radio.setAttribute("aria-label",title);
    label.append(sectionIcon(id));
  }
  action(old?"Сохранить":"Создать раздел",null,"primary",form).type="submit";
  form.onsubmit=e=>{
    e.preventDefault();
    const title=name.value.trim();
    if(!title) return message($("#warning"),"Укажите название раздела.");
    if(book.sections.some(s=>s.id!==old?.id && s.name.toLowerCase()===title.toLowerCase()))
      return message($("#warning"),"Раздел с таким названием уже есть.");
    const next=structuredClone(book);
    const section=old?activeSection(next):Sections.create(crypto.randomUUID(),title,"");
    section.name=title;
    section.description=desc.value.trim();
    section.icon=form.elements.namedItem("icon").value;
    if(!old) next.sections.push(section);
    if(saveBook(next,section.id)) toast(old?"Раздел обновлён":"Раздел создан");
  };
  if(!old) action("Загрузить из файла",chooseFile);
  if(old) action("Удалить раздел",()=>{
    modal("Удалить раздел?");
    const empty=old.meds.length===0;
    element("p",empty?"Пустой раздел «"+old.name+"» будет удалён.":"Раздел «"+old.name+"», все его позиции и отметки будут удалены.");
    element("p",book.sections.length===1?"Это последний раздел. Вы вернётесь на начальный экран.":"Остальные разделы сохранятся.");
    action("Отмена",()=>sectionForm(old)).focus();
    action(empty?"Удалить":"Удалить с отметками",()=>{
      const sections=book.sections.filter(s=>s.id!==old.id);
      if(saveBook({...book,sections},sections[0]?.id)) toast("Раздел удалён");
    },"danger");
  },"danger");
}
function settings() {
  modal("Настройки");
  if (diary) {
    element("h3",diary.name);
    action("Изменить раздел",()=>sectionForm(diary));
    action("Сохранить раздел в файл",()=>exportSection(diary,settings));
  }
  action("Создать раздел",()=>sectionForm());
  if (diary) {
    element("h3","Позиции раздела");
    action("Добавить позицию",()=>edit(),"primary");
    diary.meds.forEach((m,i)=>action(m.name,()=>edit(i),"edit"));
  }
  element("h3","Мои данные");
  element("p","Данные хранятся в этом браузере. Перед очисткой данных сайта или сменой устройства сохраните копию. Файл содержит все разделы и отметки.");
  if (diary) action("Сохранить все разделы",()=>download(book,"kurs-sections-"+today+".json"));
  action("Загрузить из файла",chooseFile);
  if(diary) action("Восстановить с заменой",()=>$("#backupFile").click());
  if(!standalone()) action("Как установить на телефон",installation);
}
function edit(i,fromCard=false) {
  const old=diary.meds[i];
  modal(old?"Изменить позицию":"Новая позиция");
  const form=element("form");
  const name=field(form,"Название","text",old?.name||"",{maxLength:60,autocomplete:"off",placeholder:"Препарат или добавка"});
  const goal=field(form,"Приёмов в день","number",old?.goal||1,{min:1,max:12,inputMode:"numeric"});
  const doseGroup=element("div","",form);
  doseGroup.className="dose-field";
  const doseLabel=element("label","Дозировка на один приём (необязательно)",doseGroup);
  doseLabel.htmlFor="dose-value";
  const row=element("div","",doseGroup);
  row.className="dose-row";
  const amount=element("input","",row);
  Object.assign(amount,{id:"dose-value",type:"text",inputMode:"decimal",autocomplete:"off",placeholder:"Количество",
    value:old?.dose?.amount.replace(".",",")||""});
  const units=element("select","",row);
  units.name="doseUnit";
  units.setAttribute("aria-label","Единица измерения");
  for (const unit of Course.doseUnits) units.add(new Option(unit,unit));
  units.value=old?.dose?.unit||"мг";
  const doseError=element("div","",doseGroup);
  doseError.id="dose-error";
  doseError.setAttribute("role","alert");
  amount.setAttribute("aria-describedby",doseError.id);
  amount.oninput=()=>{amount.removeAttribute("aria-invalid");doseError.textContent=""};
  const note=element("textarea","",element("label","Комментарий (необязательно)",form));
  Object.assign(note,{value:old?.note||"",rows:2,maxLength:500,placeholder:"Как и когда принимать",autocomplete:"off",spellcheck:false});
  const start=field(form,"Первый день","date",old?.start||selected,{min:"1900-01-01",max:"2199-12-31"});
  const days=field(form,"Длительность в днях","number",old?.days||"",{min:1,max:3650,inputMode:"numeric",required:false,placeholder:"Без срока"});
  const end=element("p","",form);
  function preview() {
    end.textContent=start.value && days.value && days.validity.valid && start.validity.valid ?
      "Последний день — "+full(shift(start.value,Number(days.value)-1)) : "";
  }
  start.oninput=days.oninput=preview;
  preview();
  action("Сохранить",null,"primary",form).type="submit";
  form.onsubmit=e=>{
    e.preventDefault();
    if (!name.value.trim()) return message($("#warning"),"Введите название.");
    let dose=null;
    try {
      if (amount.value.trim()) dose=Course.normalizeDose({amount:amount.value,unit:units.value});
    } catch(error) {
      doseError.textContent=error.message;
      amount.setAttribute("aria-invalid","true");
      amount.focus();
      return;
    }
    const med={name:name.value.trim(),start:start.value,days:Number(days.value),goal:Number(goal.value),dose,
      note:note.value.trim(),icon:old?.icon,log:old?.log||{}};
    const next=structuredClone(diary);
    next.meds[i??next.meds.length]=med;
    if (save(next)) {
      if (fromCard) $("#cards").children[i]?.querySelector(".quick-edit").focus({preventScroll:true});
      toast("Позиция сохранена");
    }
  };
  if (fromCard) action("Отмена",()=>sheet.close());
  else action("Назад",settings);
  if (old) action("Удалить позицию",()=>{
    modal("Удалить позицию?");
    element("p","«"+old.name+"» и все его отметки будут удалены.");
    action("Отмена",()=>edit(i,fromCard));
    action("Удалить с отметками",()=>{
      const next=structuredClone(diary);
      next.meds.splice(i,1);
      save(next);
    },"danger");
  },"danger");
}
function exportSection(section,back) {
  modal("Сохранить раздел в файл");
  element("h3",section.name);
  element("p","В файл попадёт только этот раздел. Перед отправкой проверьте описание, даты курса и комментарии. Они сохранятся в обоих вариантах.");
  function saveSection(withHistory){
    const copy=structuredClone(section);
    copy.id=crypto.randomUUID();
    if(!withHistory) for(const med of copy.meds) med.log={};
    const name=copy.name.replace(/[\\/:*?"<>|\x00-\x1f]/g,"_");
    const suffix=withHistory?"с-отметками":"без-отметок";
    download({version:2,sections:[copy]},"kurs-"+name+"-"+suffix+"-"+today+".json");
  }
  action("Сохранить без отметок",()=>saveSection(false),"primary");
  action("Сохранить с отметками",()=>saveSection(true));
  action("Назад",back);
}
function download(data,filename) {
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
  link.download=filename;
  sheet.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function chooseFile(){ $("#file").click(); }
$("#file").onchange=e=>importFile(e,false);
$("#backupFile").onchange=e=>importFile(e,true);
async function importFile(e,replace){
  const file=e.target.files[0];
  e.target.value="";
  if (!file) return;
  const before=snapshot;
  modal(replace?"Восстановить с заменой?":"Загрузить из файла");
  try {
    if (file.size>10000000) throw Error();
    const raw=JSON.parse(await file.text());
    if(!sheet.open || before!==snapshot) return;
    const single=raw.version===1;
    const sections=single?[Sections.create(crypto.randomUUID(),"Мой курс","",validate(raw).meds)]:Sections.validateAll(raw).sections;
    if(sections.some(s=>s.meds.some(m=>Object.keys(m.log).some(date=>date>today)))) throw Error();
    if(diary && !replace){
      const next=Sections.append(book,sections);
      if(saveBook(next,next.sections[book.sections.length].id)){
        select(today);
        toast("Добавлено разделов: "+sections.length);
      }
      return;
    }
    if(!diary) element("p","Загрузить дневник из файла?");
    else element("p",single?"Будут заменены только позиции и отметки раздела «"+diary.name+"».":"Все текущие разделы и отметки будут заменены данными из файла. Отменить замену нельзя.");
    element("p",(single?sections[0].meds:sections).map(m=>m.name).join(", "));
    action("Отмена",()=>sheet.close()).focus();
    action(!diary?"Загрузить":single?"Заменить данные раздела":"Заменить все разделы",()=>{
      const ok=single && diary ? save({...diary,meds:sections[0].meds}) : saveBook({version:2,sections},sections[0].id);
      if(ok) select(today);
    },diary?"danger":"primary");
  } catch {
    message($("#warning"),"Не удалось прочитать копию дневника. Проверьте файл и даты. Текущие записи сохранены.");
  }
}
function refresh() {
  const date=localDate(new Date());
  const rollover=today!==date;
  const before=snapshot;
  if (selected===today || selected>date) selected=date;
  today=date;
  if (read()) {
    if (sheet.open && (snapshot!==before || rollover)) sheet.close();
    render();
  } else {
    $("#preferences").disabled=true;
    $("#welcome").hidden=true;
  }
}
const standalone=()=>window.matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
let installEvent;
function installation(){
  modal("Установка на телефон");
  if(installEvent) action("Установить КУРС",async()=>{
    const prompt=installEvent;
    installEvent=null;
    sheet.close();
    await prompt.prompt();
  },"primary");
  element("h3","iPhone · Safari");
  element("p","Нажмите «Поделиться» → «На экран Домой». Включите «Открыть как веб-приложение», если этот переключатель есть, и нажмите «Добавить».");
  element("h3","Android · Chrome");
  element("p","Откройте меню ⋮ и выберите «Установить приложение» или «Добавить на главный экран». Подтвердите установку.");
  element("p","Откройте КУРС с нового значка и создайте раздел или загрузите копию дневника.");
}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvent=e});
window.addEventListener("appinstalled",()=>{installEvent=null;$("#installHelp").hidden=true});
$("#installHelp").hidden=standalone();
$("#installHelp").onclick=installation;
$("#begin").onclick=()=>sectionForm();
$("#restore").onclick=chooseFile;
$("#dismiss").onclick=()=>sheet.close();
$("#preferences").onclick=settings;
$("#choose").onclick=sectionPicker;
$("#newSection").onclick=()=>sectionForm();
$("#addItem").onclick=()=>edit();
$("#today").onclick=()=>select(today);
$("#calendar").onclick=chooseDate;
$("#first").onclick=()=>edit();

window.addEventListener("storage",e=>{if (!e.key || e.key===key) refresh()});
window.addEventListener("pageshow",refresh);
document.addEventListener("visibilitychange",()=>{if (!document.hidden) refresh()});
setInterval(()=>{if (today!==localDate(new Date())) refresh()},10000);

refresh();
if ("serviceWorker" in navigator && location.protocol!=="file:") {
  const workers=navigator.serviceWorker;
  const script=document.querySelector('script[src^="./app.js"]');
  const pageVersion=new URL(script.src).searchParams.get("v");
  const checkVersion=()=>workers.controller?.postMessage("get-version");
  workers.addEventListener("message",event=>{
    if(event.source===workers.controller && event.data?.type==="kurs-version") {
      $("#applyUpdate").hidden=event.data.version===pageVersion;
    }
  });
  $("#applyUpdate").onclick=()=>location.replace(new URL("./",location.href));
  workers.addEventListener("controllerchange",checkVersion);
  workers.register("./sw.js",{updateViaCache:"none"}).then(registration=>{
    checkVersion();
    const checkForUpdate=()=>{
      if(navigator.onLine) registration.update().catch(()=>{});
    };
    checkForUpdate();
    document.addEventListener("visibilitychange",()=>{
      if(!document.hidden) checkForUpdate();
    });
    window.addEventListener("pageshow",event=>{if(event.persisted) checkForUpdate();});
    window.addEventListener("online",checkForUpdate);
  }).catch(()=>toast("Для следующего запуска может понадобиться интернет"));
}
