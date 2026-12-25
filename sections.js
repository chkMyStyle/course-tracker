"use strict";

const Sections = (() => {
  const icons=Object.freeze({
    jar:"Баночка", pill:"Капсула", tablet:"Таблетка", drop:"Капля", heart:"Сердце",
    sport:"Гантель", moon:"Луна", sun:"Солнце", leaf:"Лист", bolt:"Молния"
  });
  const create=(id,name,description,meds=[],icon="jar")=>({id,name,description,meds,icon});
  function validateAll(data,{allowEmpty=false}={}) {
    const fail=()=>{throw Error("Проверьте названия и содержимое разделов.")};
    if(data?.version!==2 || !Array.isArray(data.sections) || (!allowEmpty && !data.sections.length)) fail();
    const ids=new Set();
    const sections=data.sections.map(s=>{
      if(!s || typeof s.id!=="string" || !s.id || ids.has(s.id) ||
         typeof s.name!=="string" || !s.name.trim() || s.name.length>60 ||
         typeof s.description!=="string" || s.description.length>160) fail();
      ids.add(s.id);
      const {meds}=Course.validate({version:1,meds:s.meds});
      const icon=typeof s.icon==="string" && Object.hasOwn(icons,s.icon)?s.icon:"jar";
      return create(s.id,s.name.trim(),s.description.trim(),meds,icon);
    });
    return {version:2,sections};
  }
  function append(book,incoming) {
    const names=new Set(book.sections.map(s=>s.name.toLowerCase()));
    const added=incoming.map(section=>{
      let name=section.name;
      for(let i=2;names.has(name.toLowerCase());i++){
        const suffix=" ("+i+")";
        const stem=section.name.slice(0,60-suffix.length).replace(/[\uD800-\uDBFF]$/,"").trimEnd();
        name=stem+suffix;
      }
      names.add(name.toLowerCase());
      return {...section,id:crypto.randomUUID(),name};
    });
    return {...book,sections:[...book.sections,...added]};
  }
  return {icons,create,validateAll,append};
})();
