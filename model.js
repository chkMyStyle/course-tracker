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
      return {name, start:m.start, days:m.days, goal:m.goal, icon, note:note.trim(), log};
    });
    return {version:1, meds};
  }
  return {localDate, localTime, shift, validDate, status, entries, count, totals, toggle, validate};
})();
if (typeof module !== "undefined") module.exports=Course;
