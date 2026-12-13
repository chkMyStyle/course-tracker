"use strict";

const Course = (() => {
  const DAY = 86400000;
  const two = value => String(value).padStart(2, "0");
  const localDate = d => [d.getFullYear(), two(d.getMonth()+1), two(d.getDate())].join("-");
  const localTime = d => two(d.getHours()) + ":" + two(d.getMinutes());
  const epoch = key => Date.parse(key + "T00:00:00Z");
  const shift = (key, days) => new Date(epoch(key) + days*DAY).toISOString().slice(0,10);
  const validDate = key => typeof key === "string" && /^(19|20|21)\d\d-\d\d-\d\d$/.test(key)
    && Number.isFinite(epoch(key)) && shift(key,0) === key;
  function status(med, date) {
    const day = 1 + (epoch(date)-epoch(med.start))/DAY;
    return { day, end: med.days ? shift(med.start, med.days-1) : null, active: day>=1 && (!med.days || day<=med.days) };
  }
  function entries(med, date) { return med.log[date] || []; }
  function count(med, date) {
    return entries(med,date).filter(t=>t!==false).length;
  }
  function totals(meds, date) {
    const active=meds.filter(m=>status(m,date).active);
    return {
      done:active.reduce((sum,m)=>sum+count(m,date),0),
      goal:active.reduce((sum,m)=>sum+m.goal,0)
    };
  }
  function toggle(med, date, slot, now) {
    const today = localDate(now);
    if (!status(med,date).active || date>today || !Number.isInteger(slot) || slot<0 || slot>=med.goal) return false;
    const list = entries(med,date);
    while (list.length<=slot) list.push(false);
    list[slot] = list[slot]===false ? (date===today ? localTime(now) : null) : false;
    while (list.at(-1)===false) list.pop();
    if (list.length) med.log[date]=list;
    else delete med.log[date];
    return true;
  }
  const unitForms={
    "мг":["мг","мг","мг"],
    "г":["г","г","г"],
    "мл":["мл","мл","мл"],
    "таблетки":["таблетка","таблетки","таблеток"],
    "капсулы":["капсула","капсулы","капсул"],
    "капли":["капля","капли","капель"],
    "мерные ложки":["мерная ложка","мерные ложки","мерных ложек","мерной ложки"]
  };
  const doseUnits=Object.freeze(Object.keys(unitForms));
  function formatDose({amount,unit}) {
    // Only the last two digits matter for Russian integer plurals.
    const n=Number(amount.slice(-2));
    let form=2;
    // Fractions use the genitive singular, which differs for some adjectives.
    if (amount.includes(".")) form=unitForms[unit][3] ? 3 : 1;
    else if (n<11 || n>14) {
      if (n%10===1) form=0;
      if (n%10>=2 && n%10<=4) form=1;
    }
    return amount.replace(".",",")+"\u00a0"+unitForms[unit][form];
  }
  // Keep the decimal as text to avoid rounding or converting the selected unit.
  function normalizeDose(dose) {
    if (dose==null) return null;
    const amount=typeof dose.amount==="string" ? dose.amount.trim().replace(",",".") : "";
    if (!doseUnits.includes(dose.unit) || amount.length+(amount.startsWith(".")?1:0)>24 ||
        !/^(?:\d+|\d*\.\d+)$/.test(amount) || !/[1-9]/.test(amount)) {
      throw Error("Введите положительное число для дозировки или оставьте поле пустым.");
    }
    const [whole,decimal]=amount.split(".");
    const integer=whole.replace(/^0+/,"")||"0";
    const fraction=decimal?.replace(/0+$/,"");
    return {amount:fraction?integer+"."+fraction:integer, unit:dose.unit};
  }
  function validate(data) {
    const fail = () => { throw Error("Проверьте формат файла, даты и длительность курсов."); };
    if (!data || data.version!==1 || !Array.isArray(data.meds)) fail();
    const meds=data.meds.map(m=>{
      if (!m || typeof m.name!=="string" || !m.name.trim() || m.name.length>60 ||
          !validDate(m.start) || !Number.isInteger(m.days) || m.days<0 || m.days>3650 ||
          !Number.isInteger(m.goal) || m.goal<1 || m.goal>12 ||
          !m.log || typeof m.log!=="object" || Array.isArray(m.log)) fail();
      const log={};
      for (const [date,times] of Object.entries(m.log)) {
        if (!validDate(date) || !Array.isArray(times) ||
          !times.every(t=>t===false || t===null || (typeof t==="string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))) fail();
        if (times.length>m.goal) throw Error("У «"+m.name+"» уже есть отметки в убираемых ячейках. Сохраните прежнее число приёмов.");
        if (!status(m,date).active) throw Error("За пределами курса есть отметки. Проверьте даты для «"+m.name+"».");
        if (times.length) log[date]=times.slice();
      }
      const icon=["tablet","drop","pill"].includes(m.icon)?m.icon:"pill";
      const name=m.name.trim();
      const note=m.note??"";
      if (typeof note!=="string" || note.length>500) fail();
      return {name, start:m.start, days:m.days, goal:m.goal, icon, note:note.trim(), dose:normalizeDose(m.dose), log};
    });
    return {version:1, meds};
  }
  return {localDate, localTime, shift, validDate, status, entries, count, totals, toggle, doseUnits, formatDose, normalizeDose, validate};
})();
if (typeof module !== "undefined") module.exports=Course;
