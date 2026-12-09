(function(){
  "use strict";

  // ------- Minimal state shape -------
  const STORAGE_KEY = "pp-resume-v1";
  const emptyState = {
    version: 1,
    contact: { fullName:"", title:"", email:"", phone:"", location:"", links:[{label:"", url:""}] },
    summary: "",
    skills: [],
    experience: [],
    education: [],
    projects: []
  };

  const sectionKeys=["summary","skills","experience","education","projects","licenses","certifications","awards","research","others","references"];
  function normalize(data){
 if(!data || typeof data!=="object" || Array.isArray(data)) throw new Error("Invalid resume");
 const str=v=>typeof v==="string"?v:"";
 const obj=v=>v && typeof v==="object" && !Array.isArray(v)?v:{};
 const list=v=>Array.isArray(v)?v.filter(x=>x && typeof x==="object"&&!Array.isArray(x)).map(x=>Object.fromEntries(Object.entries(x).filter(([k])=>!["__proto__","constructor","prototype"].includes(k)).map(([k,v])=>[k,Array.isArray(v)?v.filter(y=>typeof y==="string"):str(v)]))):[];
 const contact=obj(data.contact), others=obj(data.others);
 const out={version:1,contact:{fullName:str(contact.fullName),title:str(contact.title),email:str(contact.email),phone:str(contact.phone),location:str(contact.location),links:list(contact.links)},summary:str(data.summary),skills:Array.isArray(data.skills)?data.skills.filter(x=>typeof x==="string"):[],others:{sectionTitle:str(others.sectionTitle)||"Others",items:list(others.items)}};
 for(const k of ["experience","education","projects","licenses","certifications","awards","research","references"]) out[k]=list(data[k]);
 out.sectionOrder=[...new Set([...(Array.isArray(data.sectionOrder)?data.sectionOrder.filter(k=>sectionKeys.includes(k)):[]),...sectionKeys])]; out.hiddenSections=Array.isArray(data.hiddenSections)?data.hiddenSections.filter(k=>sectionKeys.includes(k)):[];
 const layout=obj(data.layout);out.layout={size:layout.size==="Letter"?"Letter":"A4",margin:[0.5,0.7,1].includes(Number(layout.margin))?Number(layout.margin):0.7,font:[10,11,12].includes(Number(layout.font))?Number(layout.font):11,numbers:layout.numbers===true,template:["classic","modern","executive","academic"].includes(layout.template)?layout.template:"classic"};
 out.customSections=Array.isArray(data.customSections)?data.customSections.filter(x=>x&&typeof x.title==="string").map(x=>({title:str(x.title).slice(0,80),hidden:x.hidden===true,items:list(x.items)})):[];
 return out;
 }
 function safeUrl(v){try{const u=new URL(v);return ["http:","https:"].includes(u.protocol)?escapeHtml(u.href):"#";}catch{return "#";}}
 function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3500);}
 function ask(title,message,action){const d=document.getElementById("appDialog");document.getElementById("dialogTitle").textContent=title;document.getElementById("dialogText").textContent=message;document.getElementById("dialogCancel").onclick=()=>d.close();document.getElementById("dialogOK").onclick=()=>{d.close();if(action)action();};d.showModal();}
 
  const PROFILE_KEY="vitae-profiles-v1";
  function readProfiles(){try{const p=JSON.parse(localStorage.getItem(PROFILE_KEY));if(p&&Array.isArray(p.items)&&p.items.some(x=>x.id===p.active&&!x.archived))return p;}catch{}return {active:"original",items:[{id:"original",name:"My resume",archived:false,data:load()||emptyState}]};}
  let profiles=readProfiles();
  const MASTER_ID="vitae-master";
  let masterMode=false;
  function readMaster(){try{return normalize(JSON.parse(localStorage.getItem("vitae-career-v1"))||emptyState);}catch{return normalize(emptyState);}}
  let master=readMaster();
  let state=normalize(profiles.items.find(x=>x.id===profiles.active).data);
  function persistProfiles(){try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profiles));$("#storageWarning").hidden=true;return true;}catch(e){$("#storageWarning").hidden=false;toast("Storage unavailable or full. Export a backup.");return false;}}


  // ------- Utilities -------
  const $  = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function save(){
    if(masterMode){master=state;try{localStorage.setItem("vitae-career-v1",JSON.stringify(master));}catch{toast("Could not save career profile.");}return;}const p=profiles.items.find(x=>x.id===profiles.active);if(p){p.data=state;p.updated=Date.now();persistProfiles();}
  }
  let saveTimer;
  function autosave(){ clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
  function load(){
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? normalize(JSON.parse(raw)) : null; }
    catch(e){ return null; }
  }
  function sanitize(str){ return (str || "").toString().trim(); }
  function splitSkills(str){
    return (str || "").split(",").map(s => sanitize(s)).filter(Boolean);
  }
  function escapeHtml(str){
    return (str || "").toString()
      .replaceAll("&","&amp;")
      .replaceAll("<","&lt;")
      .replaceAll(">","&gt;")
      .replaceAll('"',"&quot;")
      .replaceAll("'","&#39;");
  }


  function formatMonth(v){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v||""))return v||"";const [y,m]=v.split("-");return new Date(Number(y),Number(m)-1,1).toLocaleDateString("en-US",{month:"short",year:"numeric"});}
  function renderLinks(){const host=$("#extraLinks");host.replaceChildren();state.contact.links.slice(1).forEach((link,i)=>{const row=document.createElement("div");row.className="link-row";const label=document.createElement("input"),url=document.createElement("input"),del=document.createElement("button");label.placeholder="Link label (optional)";label.setAttribute("aria-label","Link label");label.value=link.label||"";url.type="url";url.placeholder="https://";url.setAttribute("aria-label","Additional link URL");url.value=link.url||"";label.oninput=()=>{link.label=label.value;update();};url.oninput=()=>{link.url=url.value;update();};del.textContent="Remove link";del.onclick=()=>{state.contact.links.splice(i+1,1);renderLinks();update();};row.append(label,url,del);host.append(row);});}
  const sectionNames={summary:"Summary",skills:"Skills",experience:"Experience",education:"Education",projects:"Projects",licenses:"Licenses",certifications:"Certifications",awards:"Awards",research:"Published Research",others:"Others",references:"References"};
  function arrangeEditor(){const editor=$("#editor"),host=$("#sectionControls");host.replaceChildren();for(const k of ["contact",...state.sectionOrder]){const sec=$("#sec-"+k);if(!sec)continue;editor.append(sec);const b=document.createElement("button");b.textContent=k==="contact"?"Contact":sectionNames[k];b.onclick=()=>{sec.classList.remove("collapsed");sec.scrollIntoView({behavior:"smooth",block:"start"});};host.append(b);if(!sec.dataset.ready){sec.dataset.ready="1";const title=sec.querySelector("h2");const toggle=document.createElement("button");toggle.className="section-toggle";toggle.textContent="−";toggle.setAttribute("aria-label","Collapse or expand section");toggle.onclick=()=>{const closed=sec.classList.toggle("collapsed");toggle.textContent=closed?"+":"−";toggle.setAttribute("aria-expanded",String(!closed));};title.append(toggle);}}}
  function renderArrange(){const host=$("#arrangeList");host.replaceChildren();state.sectionOrder.forEach((k,i)=>{const row=document.createElement("div");row.className="arrange-row";const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.checked=!state.hiddenSections.includes(k);label.append(check,sectionNames[k]);check.onchange=()=>{state.hiddenSections=state.hiddenSections.filter(x=>x!==k);if(!check.checked)state.hiddenSections.push(k);update();};row.append(label);for(const delta of [-1,1]){const b=document.createElement("button");b.textContent=delta<0?"↑":"↓";b.setAttribute("aria-label",(delta<0?"Move up ":"Move down ")+sectionNames[k]);b.disabled=i+delta<0||i+delta>=state.sectionOrder.length;b.onclick=()=>{move(state.sectionOrder,i,i+delta);arrangeEditor();renderArrange();update();};row.append(b);}host.append(row);});}

  // ------- Bind simple fields -------
  function initFields(){
    $("#fullName").value = state.contact.fullName || "";
    $("#title").value    = state.contact.title    || "";
    $("#email").value    = state.contact.email    || "";
    $("#phone").value    = state.contact.phone    || "";
    $("#location").value = state.contact.location || "";
    $("#link1").value    = (state.contact.links?.[0]?.url) || "";
    $("#summary").value  = state.summary || "";
    $("#skills").value   = state.skills.join(", ");
    renderLinks();

    $("#fullName").oninput = e => { state.contact.fullName = e.target.value; update(); };
    $("#title").oninput = e => { state.contact.title    = e.target.value; update(); };
    $("#email").oninput = e => { state.contact.email    = e.target.value; update(); };
    $("#phone").oninput = e => { state.contact.phone    = e.target.value; update(); };
    $("#location").oninput = e => { state.contact.location = e.target.value; update(); };
    $("#link1").oninput = e => { state.contact.links[0] = {...state.contact.links[0],url:e.target.value}; update(); };
    $("#summary").oninput = e => { state.summary = e.target.value; update(); };
    $("#skills").oninput = e => { state.skills  = splitSkills(e.target.value); update(); };
  }

  // ------- Helpers for repeatable lists -------
  function actionIcon(button,label,path){button.type="button";button.classList.add("compact-action");button.setAttribute("aria-label",label);button.title=label;button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';return button;}
  function unifyActions(node){const actions=node.querySelector(":scope > .item-actions");if(!actions)return;const bullet=node.querySelector(":scope > .bullet-editor > .bullet-actions");if(bullet){for(const b of Array.from(bullet.children).reverse())actions.prepend(b);bullet.remove();}actions.classList.add("compact-toolbar");}
  function makeBulletInputs(arr, onChange){
    const wrap = document.createElement("div");
    wrap.className = "items bullet-editor";
    (arr||[]).forEach((val, idx) => {
      const line = document.createElement("div");
      line.className = "row-1";
      line.innerHTML = `
        <div>
          <label>Bullet ${idx+1}</label>
          <input type="text" value="${escapeHtml(val || "")}">
        </div>`;
      const input = line.querySelector("input");
      input.addEventListener("input", e => onChange({ type:"edit", index: idx, value: e.target.value }));
      wrap.appendChild(line);
    });
    const buttons = document.createElement("div");
    buttons.className = "btns bullet-actions";
    const add = document.createElement("button");
    add.className = "quiet"; actionIcon(add,"Add bullet","M12 5v14M5 12h14");
    add.addEventListener("click", () => onChange({ type:"add" }));
    buttons.appendChild(add);
    if(arr?.length){
      const del = document.createElement("button");
      del.className = "danger"; actionIcon(del,"Remove last bullet","M5 12h14");
      del.addEventListener("click", () => onChange({ type:"remove-last" }));
      buttons.appendChild(del);
    }
    wrap.appendChild(buttons);
    return wrap;
  }

  function move(arr, from, to){
    if(to < 0 || to >= arr.length) return;
    const [it] = arr.splice(from,1);
    arr.splice(to,0,it);
  }

  // ------- Render Experience -------
  function renderExperience(){
    const host = $("#expList"); host.innerHTML = "";
    state.experience.forEach((exp, i) => {
      const node = document.createElement("div");
      node.className = "item";
      node.innerHTML = `
        <div class="row">
          <div>
            <label>Role</label>
            <input type="text" value="${escapeHtml(exp.role || "")}">
          </div>
          <div>
            <label>Company</label>
            <input type="text" value="${escapeHtml(exp.company || "")}">
          </div>
        </div>
        <div class="row">
          <div>
            <label>Location</label>
            <input type="text" value="${escapeHtml(exp.location || "")}">
          </div>
          <div class="row">
            <div>
              <label>Start</label>
              <input type="text" value="${escapeHtml(exp.start || "")}">
            </div>
            <div>
              <label>End (or “Present”)</label>
              <input type="text" value="${escapeHtml(exp.end || "")}">
            </div>
          </div>
        </div>
      `;
      const inputs = node.querySelectorAll("input");
      for(const [input,key] of [[inputs[3],"start"],[inputs[4],"end"]]){
        const raw=exp[key]||"";
        const picker=document.createElement("input");picker.type="month";picker.setAttribute("aria-label",key==="start"?"Start month":"End month");
        const parsed=/^\d{4}-\d{2}$/.test(raw)?raw:"";
        picker.value=parsed;picker.addEventListener("change",()=>{input.value=picker.value;exp[key]=picker.value;update();});
        input.after(picker);input.placeholder="Or enter date manually";
        input.addEventListener("input",()=>{picker.value=/^\d{4}-\d{2}$/.test(input.value)?input.value:"";});
        if(key==="end"){const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.checked=/^present$/i.test(raw);label.append(check," Current role");picker.after(label);check.onchange=()=>{input.value=check.checked?"Present":"";picker.value="";exp.end=input.value;update();};input.addEventListener("input",()=>{check.checked=/^present$/i.test(input.value);});}
      }
      inputs[0].addEventListener("input", e => { exp.role = e.target.value; update(); });
      inputs[1].addEventListener("input", e => { exp.company = e.target.value; update(); });
      inputs[2].addEventListener("input", e => { exp.location = e.target.value; update(); });
      inputs[3].addEventListener("input", e => { exp.start = e.target.value; update(); });
      inputs[4].addEventListener("input", e => { exp.end   = e.target.value; update(); });

      const bulletsWrap = makeBulletInputs(exp.bullets || [], (evt) => {
        if(evt.type === "edit"){
          exp.bullets[evt.index] = evt.value;
          update();
        } else if (evt.type === "add"){
          (exp.bullets ||= []).push("");
          update(); renderExperience();
        } else if (evt.type === "remove-last"){
          exp.bullets.pop();
          update(); renderExperience();
        }
      });
      node.appendChild(bulletsWrap);

      const actions = document.createElement("div");
      actions.className = "item-actions";
      actions.innerHTML = `
        <button class="quiet">▲</button>
        <button class="quiet">▼</button>
        <button class="danger">Delete</button>`;
      const [up, down, del] = actions.querySelectorAll("button");
      actionIcon(up,"Move entry up","m6 14 6-6 6 6");actionIcon(down,"Move entry down","m6 10 6 6 6-6");actionIcon(del,"Delete entry","M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7");
      up.addEventListener("click", () => { move(state.experience, i, i-1); update(); renderExperience(); });
      down.addEventListener("click", () => { move(state.experience, i, i+1); update(); renderExperience(); });
      del.addEventListener("click", () => { state.experience.splice(i,1); update(); renderExperience(); });
      node.appendChild(actions);

      unifyActions(node);host.appendChild(node);
    });
  }

  // ------- Render Education -------
  function renderEducation(){
    const host = $("#eduList"); host.innerHTML = "";
    state.education.forEach((edu, i) => {
      const node = document.createElement("div");
      node.className = "item";
      node.innerHTML = `
        <div class="row">
          <div>
            <label>Degree</label>
            <input type="text" value="${escapeHtml(edu.degree || "")}">
          </div>
          <div>
            <label>School</label>
            <input type="text" value="${escapeHtml(edu.school || "")}">
          </div>
        </div>
        <div class="row">
          <div>
            <label>Location</label>
            <input type="text" value="${escapeHtml(edu.location || "")}">
          </div>
          <div>
            <label>Year (e.g., 2024)</label>
            <input type="text" value="${escapeHtml(edu.year || "")}">
          </div>
        </div>
      `;
      const inputs = node.querySelectorAll("input");
      inputs[0].addEventListener("input", e => { edu.degree  = e.target.value; update(); });
      inputs[1].addEventListener("input", e => { edu.school  = e.target.value; update(); });
      inputs[2].addEventListener("input", e => { edu.location= e.target.value; update(); });
      inputs[3].addEventListener("input", e => { edu.year    = e.target.value; update(); });

      const detailsWrap = makeBulletInputs(edu.details || [], (evt) => {
        if(evt.type === "edit"){
          (edu.details ||= [])[evt.index] = evt.value;
          update();
        } else if (evt.type === "add"){
          (edu.details ||= []).push("");
          update(); renderEducation();
        } else if (evt.type === "remove-last"){
          edu.details.pop();
          update(); renderEducation();
        }
      });
      node.appendChild(detailsWrap);

      const actions = document.createElement("div");
      actions.className = "item-actions";
      actions.innerHTML = `
        <button class="quiet">▲</button>
        <button class="quiet">▼</button>
        <button class="danger">Delete</button>`;
      const [up, down, del] = actions.querySelectorAll("button");
      actionIcon(up,"Move entry up","m6 14 6-6 6 6");actionIcon(down,"Move entry down","m6 10 6 6 6-6");actionIcon(del,"Delete entry","M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7");
      up.addEventListener("click", () => { move(state.education, i, i-1); update(); renderEducation(); });
      down.addEventListener("click", () => { move(state.education, i, i+1); update(); renderEducation(); });
      del.addEventListener("click", () => { state.education.splice(i,1); update(); renderEducation(); });
      node.appendChild(actions);

      unifyActions(node);host.appendChild(node);
    });
  }

  // ------- Render Projects -------
  function renderProjects(){
    const host = $("#projList"); host.innerHTML = "";
    state.projects.forEach((p, i) => {
      const node = document.createElement("div");
      node.className = "item";
      node.innerHTML = `
        <div class="row">
          <div>
            <label>Name</label>
            <input type="text" value="${escapeHtml(p.name || "")}">
          </div>
          <div>
            <label>Link (URL)</label>
            <input type="url" value="${escapeHtml(p.link || "")}">
          </div>
        </div>
        <div class="row-1">
          <div>
            <label>One-line summary</label>
            <input type="text" value="${escapeHtml(p.summary || "")}">
          </div>
        </div>
      `;
      const inputs = node.querySelectorAll("input");
      inputs[0].addEventListener("input", e => { p.name    = e.target.value; update(); });
      inputs[1].addEventListener("input", e => { p.link    = e.target.value; update(); });
      inputs[2].addEventListener("input", e => { p.summary = e.target.value; update(); });

      const bulletsWrap = makeBulletInputs(p.bullets || [], (evt) => {
        if(evt.type === "edit"){
          (p.bullets ||= [])[evt.index] = evt.value;
          update();
        } else if (evt.type === "add"){
          (p.bullets ||= []).push("");
          update(); renderProjects();
        } else if (evt.type === "remove-last"){
          p.bullets.pop();
          update(); renderProjects();
        }
      });
      node.appendChild(bulletsWrap);

      const actions = document.createElement("div");
      actions.className = "item-actions";
      actions.innerHTML = `
        <button class="quiet">▲</button>
        <button class="quiet">▼</button>
        <button class="danger">Delete</button>`;
      const [up, down, del] = actions.querySelectorAll("button");
      actionIcon(up,"Move entry up","m6 14 6-6 6 6");actionIcon(down,"Move entry down","m6 10 6 6 6-6");actionIcon(del,"Delete entry","M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7");
      up.addEventListener("click", () => { move(state.projects, i, i-1); update(); renderProjects(); });
      down.addEventListener("click", () => { move(state.projects, i, i+1); update(); renderProjects(); });
      del.addEventListener("click", () => { state.projects.splice(i,1); update(); renderProjects(); });
      node.appendChild(actions);

      unifyActions(node);host.appendChild(node);
    });
  }

  // ------- Build resume HTML (single flow of sections) -------
  function buildResumeHtml(){
    const c = state.contact || {};
    const link = (c.links||[]).filter(x=>x.url).map(x=>`<span> • <a href="${safeUrl(x.url)}">${escapeHtml(x.label||x.url)}</a></span>`).join("");

    const summary = sanitize(state.summary);
    const skills  = state.skills || [];
    const exp = state.experience || [];
    const edu = state.education || [];
    const pro = state.projects || [];

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="r-header">
        <div class="r-name">${escapeHtml(c.fullName || "")}</div>
        <div class="r-title">${escapeHtml(c.title || "")}</div>
        <div class="r-contact">
          ${escapeHtml(c.email || "") ? `<span>${escapeHtml(c.email)}</span>` : ""}
          ${escapeHtml(c.phone || "") ? `<span> • ${escapeHtml(c.phone)}</span>` : ""}
          ${escapeHtml(c.location || "") ? `<span> • ${escapeHtml(c.location)}</span>` : ""}
          ${link}
        </div>
      </div>

      ${summary ? `
        <div class="r-section">
          <h3>Summary</h3>
          <div>${escapeHtml(summary)}</div>
        </div>` : ""}

      ${skills.length ? `
        <div class="r-section">
          <h3>Skills</h3>
          <div>${skills.map(s=>escapeHtml(s)).join(" · ")}</div>
        </div>` : ""}

      ${exp.length ? `
        <div class="r-section">
          <h3>Experience</h3>
          ${exp.map(e => `
            <div class="r-item">
              <div class="r-role">${escapeHtml(e.role || "")} — ${escapeHtml(e.company || "")}</div>
              <div class="r-meta">${escapeHtml(e.location || "")}${(e.location && (e.start||e.end)) ? " • " : ""}${escapeHtml(formatMonth(e.start) + (e.end? " – " + formatMonth(e.end) : ""))}</div>
              ${Array.isArray(e.bullets) && e.bullets.length ? `
                <ul class="r-bullets">
                  ${e.bullets.filter(Boolean).map(b=>`<li>${escapeHtml(b)}</li>`).join("")}
                </ul>` : ""}
            </div>
          `).join("")}
        </div>` : ""}

      ${edu.length ? `
        <div class="r-section">
          <h3>Education</h3>
          ${edu.map(ed => `
            <div class="r-item">
              <div class="r-role">${escapeHtml(ed.degree || "")} — ${escapeHtml(ed.school || "")}</div>
              <div class="r-meta">${escapeHtml(ed.location || "")}${(ed.location && ed.year) ? " • " : ""}${escapeHtml(ed.year || "")}</div>
              ${Array.isArray(ed.details) && ed.details.length ? `
                <ul class="r-bullets">
                  ${ed.details.filter(Boolean).map(b=>`<li>${escapeHtml(b)}</li>`).join("")}
                </ul>` : ""}
            </div>
          `).join("")}
        </div>` : ""}

      ${pro.length ? `
        <div class="r-section">
          <h3>Projects</h3>
          ${pro.map(p => `
            <div class="r-item">
              <div class="r-role">${escapeHtml(p.name || "")}${p.link ? ` — <a href="${safeUrl(p.link)}">${escapeHtml(p.link)}</a>` : ""}</div>
              ${p.summary ? `<div>${escapeHtml(p.summary)}</div>` : ""}
              ${Array.isArray(p.bullets) && p.bullets.length ? `
                <ul class="r-bullets">
                  ${p.bullets.filter(Boolean).map(b=>`<li>${escapeHtml(b)}</li>`).join("")}
                </ul>` : ""}
            </div>
          `).join("")}
        </div>` : ""}
    `;
    return wrap;
  }

  // ------- Pagination helpers -------
  function applyLayout(){
    const l=state.layout,root=document.documentElement;
    root.dataset.template=l.template||"classic";
    root.style.setProperty("--page-w",l.size==="A4"?"210mm":"8.5in");
    root.style.setProperty("--page-h",l.size==="A4"?"297mm":"11in");
    root.style.setProperty("--paper-margin",l.margin+"in");
    root.style.setProperty("--paper-font",l.font+"pt");
    let style=document.getElementById("dynamicPrint");if(!style){style=document.createElement("style");style.id="dynamicPrint";document.head.append(style);}
    style.textContent="@page { size: "+l.size+"; margin: 0; }";
  }
  function makeEmptyPage(){
    const frame=document.createElement("div");frame.className="paper-frame";
    const page=document.createElement("div");page.className="page";
    const inner=document.createElement("div");inner.className="page-inner";
    page.append(inner);frame.append(page);return frame;
  }
  function paginateIntoPages(){
    applyLayout();
    const stack=$("#pageStack"),panel=$(".preview-panel");stack.replaceChildren();
    let counter=panel.querySelector(".preview-counter");if(!counter){counter=document.createElement("div");counter.className="preview-counter";panel.prepend(counter);}
    let inner;
    function newPage(){const frame=makeEmptyPage();stack.append(frame);inner=frame.querySelector(".page-inner");}
    function fits(){return inner.scrollHeight<=inner.clientHeight+1;}
    function appendBlock(block){inner.append(block);if(!fits()&&inner.children.length>1){block.remove();newPage();inner.append(block);} }
    newPage();
    const content=buildResumeHtml();
    for(const sec of Array.from(content.children)){
      if(!sec.classList.contains("r-section")){appendBlock(sec.cloneNode(true));continue;}
      const heading=sec.querySelector(":scope > h3");
      const items=Array.from(sec.children).filter(x=>x!==heading);
      let shell;
      function newShell(){shell=sec.cloneNode(false);if(heading)shell.append(heading.cloneNode(true));inner.append(shell);}
      newShell();
      for(const original of items){
        const item=original.cloneNode(true);shell.append(item);
        if(fits())continue;
        item.remove();
        if(shell.children.length>(heading?1:0)||inner.children.length>1){
          if(shell.children.length===(heading?1:0))shell.remove();
          newPage();newShell();
        }
        shell.append(item);
        if(fits())continue;
        // Split oversized entries at bullet boundaries; keep the role and metadata together.
        const bullets=item.querySelector(".r-bullets");
        if(bullets&&bullets.children.length>1){
          const entries=Array.from(bullets.children);bullets.replaceChildren();let list=bullets;
          for(const li of entries){
            list.append(li);
            if(!fits()&&(list.children.length>1||inner.children.length>1)){
              li.remove();if(!list.children.length)list.remove();newPage();newShell();
              const continuation=document.createElement("div");continuation.className="r-item";
              list=document.createElement("ul");list.className="r-bullets";continuation.append(list);shell.append(continuation);list.append(li);
            }
          }
        }
      }
    }
    const pages=$$(".page");let overflow=false;
    pages.forEach((page,i)=>{const p=page.querySelector(".page-inner");if(p.scrollHeight>p.clientHeight+1){overflow=true;page.classList.add("paper-overflow");}if(state.layout.numbers){const n=document.createElement("div");n.className="page-footer";n.textContent=(i+1)+" / "+pages.length;page.append(n);}});
    counter.textContent=pages.length+(pages.length===1?" page":" pages")+(overflow?" · Long entry exceeds page; shorten it or reduce font size.":"");
    counter.dataset.overflow=String(overflow);
    scalePagesToFit();
  }
  function scalePagesToFit(){
    const panel=$(".preview-panel");for(const frame of $$(".paper-frame")){const page=frame.firstElementChild;const w=page.offsetWidth,h=page.offsetHeight;const scale=Math.min(1,Math.max(0.1,(panel.clientWidth-12)/w));page.style.transform="scale("+scale+")";frame.style.width=w*scale+"px";frame.style.height=h*scale+"px";}
  }
  function printResume(){paginateIntoPages();if($(".preview-counter").dataset.overflow==="true"){ask("Review long entries","At least one entry exceeds a page. Reduce the font size or shorten the entry before exporting.");return;}save();window.print();}

// ------- Update & boot with scroll restore -------
function update(){
  autosave();
  const panel = document.querySelector(".preview-panel");
  const prevScroll = panel.scrollTop;   // remember scroll

  paginateIntoPages();

  // restore scroll after rebuild
  panel.scrollTop = prevScroll;
}

  function boot(){
    initFields();
    renderExperience();
    renderEducation();
    renderProjects();
    paginateIntoPages();
  }
  boot();

  // Add / Remove items
  $("#addExp").addEventListener("click", () => {
    state.experience.push({ role:"", company:"", location:"", start:"", end:"", bullets:[] });
    update(); renderExperience();
  });
  $("#addEdu").addEventListener("click", () => {
    state.education.push({ degree:"", school:"", location:"", year:"", details:[] });
    update(); renderEducation();
  });
  $("#addProj").addEventListener("click", () => {
    state.projects.push({ name:"", link:"", summary:"", bullets:[] });
    update(); renderProjects();
  });

  // Export / Import / Reset / Print
  $("#btnExport").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {type: "application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = masterMode?"career-profile.json":(profiles.items.find(x=>x.id===profiles.active)?.name||"resume").replace(/[^a-z0-9_-]+/gi,"-")+".json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $("#fileImport").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try{
        const data = JSON.parse(reader.result);
        if(!data.contact || typeof data.contact!=="object") throw new Error("Invalid resume"); state = normalize(data);
        save();
        boot();
      }catch(err){
        ask("Import failed","Choose a valid resume JSON backup.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  $("#btnReset").addEventListener("click", () => {
    ask("Reset resume?","This will clear the current resume only. Other resumes are unaffected.",()=>{
      state = normalize(emptyState);
      save();
      boot(); toast("Resume reset");
    });
  });

  $("#btnPrint").addEventListener("click", () => {
    printResume();
  });

  // Resize: rescale preview pages
  window.addEventListener("resize", scalePagesToFit);
  setTimeout(scalePagesToFit, 50);

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s"){
      e.preventDefault(); save();
    }
  });

  /* ========= ADD-ON: Optional Sections (Licenses, Certifications, Awards, Research, Others, References) ========= */

  /* 1) Ensure default keys exist in state (non-breaking) */
  const __ADDON_DEFAULTS__ = {
    licenses: [],
    certifications: [],
    awards: [],
    research: [],
    others: { sectionTitle: "Others", items: [] },
    references: []
  };
  Object.entries(__ADDON_DEFAULTS__).forEach(([k, v]) => {
    if (state[k] === undefined) state[k] = JSON.parse(JSON.stringify(v));
  });

  /* 2) Small helpers */
  function ensureArray(obj, key){ if(!Array.isArray(obj[key])) obj[key] = []; }
  function textInputRow(labelTxt, value, onInput, type="text"){
    const wrap = document.createElement("div");
    wrap.className = "row-1";
    wrap.innerHTML = `
      <div>
        <label>${labelTxt}</label>
        <input type="${type}" value="${escapeHtml(value || "")}">
      </div>`;
    const input = wrap.querySelector("input");
    input.addEventListener("input", e => onInput(e.target.value));
    return wrap;
  }
  function twoColRow(pairs){
    const wrap = document.createElement("div");
    wrap.className = "row";
    pairs.forEach(p => {
      const cell = document.createElement("div");
      cell.innerHTML = `
        <label>${p.label}</label>
        <input type="${p.type || "text"}" value="${escapeHtml(p.value || "")}">
      `;
      const input = cell.querySelector("input");
      input.addEventListener("input", e => p.onInput(e.target.value));
      wrap.appendChild(cell);
    });
    return wrap;
  }
  function actionsBar(arr, idx, rerender){
    const actions = document.createElement("div");
    actions.className = "item-actions";
    actions.innerHTML = `
      <button class="quiet">▲</button>
      <button class="quiet">▼</button>
      <button class="danger">Delete</button>`;
    const [up, down, del] = actions.querySelectorAll("button");
      actionIcon(up,"Move entry up","m6 14 6-6 6 6");actionIcon(down,"Move entry down","m6 10 6 6 6-6");actionIcon(del,"Delete entry","M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7");
    up.addEventListener("click",   () => { move(arr, idx, idx-1); update(); rerender(); });
    down.addEventListener("click", () => { move(arr, idx, idx+1); update(); rerender(); });
    del.addEventListener("click",  () => { arr.splice(idx,1); update(); rerender(); });
    return actions;
  }

  /* 3) RENDERERS */

  function renderLicenses(){
    ensureArray(state, "licenses");
    const host = document.getElementById("licList");
    if(!host) return;
    host.innerHTML = "";
    state.licenses.forEach((it, i) => {
      const node = document.createElement("div");
      node.className = "item";

      node.appendChild(twoColRow([
        { label: "Name/Title", value: it.name, onInput: v => { it.name=v; update(); } },
        { label: "Issuing Authority", value: it.issuer, onInput: v => { it.issuer=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Issued (e.g., Jun 2024)", value: it.issued, onInput: v => { it.issued=v; update(); } },
        { label: "Expires (optional)", value: it.expires, onInput: v => { it.expires=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Credential ID (optional)", value: it.credId, onInput: v => { it.credId=v; update(); } },
        { label: "Credential URL (optional)", value: it.credUrl, onInput: v => { it.credUrl=v; update(); }, type:"url" },
      ]));
      node.appendChild(textInputRow("Location (optional)", it.location, v => { it.location=v; update(); }));

      const bullets = makeBulletInputs(it.bullets || [], evt => {
        (it.bullets ||= []);
        if(evt.type==="edit"){ it.bullets[evt.index]=evt.value; update(); }
        if(evt.type==="add"){ it.bullets.push(""); update(); renderLicenses(); }
        if(evt.type==="remove-last"){ it.bullets.pop(); update(); renderLicenses(); }
      });
      node.appendChild(bullets);

      node.appendChild(actionsBar(state.licenses, i, renderLicenses));
      unifyActions(node);host.appendChild(node);
    });
  }

  function renderCertifications(){
    ensureArray(state, "certifications");
    const host = document.getElementById("certList");
    if(!host) return;
    host.innerHTML = "";
    state.certifications.forEach((it, i) => {
      const node = document.createElement("div");
      node.className = "item";

      node.appendChild(twoColRow([
        { label: "Name/Title", value: it.name, onInput: v => { it.name=v; update(); } },
        { label: "Issuing Authority", value: it.issuer, onInput: v => { it.issuer=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Issued (e.g., Jun 2024)", value: it.issued, onInput: v => { it.issued=v; update(); } },
        { label: "Expires (optional)", value: it.expires, onInput: v => { it.expires=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Credential ID (optional)", value: it.credId, onInput: v => { it.credId=v; update(); } },
        { label: "Credential URL (optional)", value: it.credUrl, onInput: v => { it.credUrl=v; update(); }, type:"url" },
      ]));
      node.appendChild(textInputRow("Location (optional)", it.location, v => { it.location=v; update(); }));

      const bullets = makeBulletInputs(it.bullets || [], evt => {
        (it.bullets ||= []);
        if(evt.type==="edit"){ it.bullets[evt.index]=evt.value; update(); }
        if(evt.type==="add"){ it.bullets.push(""); update(); renderCertifications(); }
        if(evt.type==="remove-last"){ it.bullets.pop(); update(); renderCertifications(); }
      });
      node.appendChild(bullets);

      node.appendChild(actionsBar(state.certifications, i, renderCertifications));
      unifyActions(node);host.appendChild(node);
    });
  }

  function renderAwards(){
    ensureArray(state, "awards");
    const host = document.getElementById("awardList");
    if(!host) return;
    host.innerHTML = "";
    state.awards.forEach((it, i) => {
      const node = document.createElement("div");
      node.className = "item";

      node.appendChild(twoColRow([
        { label: "Title", value: it.title, onInput: v => { it.title=v; update(); } },
        { label: "Issuer/Organizer", value: it.issuer, onInput: v => { it.issuer=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Date", value: it.date, onInput: v => { it.date=v; update(); } },
        { label: "Scope (e.g., Company, National)", value: it.scope, onInput: v => { it.scope=v; update(); } },
      ]));
      node.appendChild(textInputRow("Location (optional)", it.location, v => { it.location=v; update(); }));
      node.appendChild(textInputRow("One-line description (optional)", it.summary, v => { it.summary=v; update(); }));

      const bullets = makeBulletInputs(it.bullets || [], evt => {
        (it.bullets ||= []);
        if(evt.type==="edit"){ it.bullets[evt.index]=evt.value; update(); }
        if(evt.type==="add"){ it.bullets.push(""); update(); renderAwards(); }
        if(evt.type==="remove-last"){ it.bullets.pop(); update(); renderAwards(); }
      });
      node.appendChild(bullets);

      node.appendChild(actionsBar(state.awards, i, renderAwards));
      unifyActions(node);host.appendChild(node);
    });
  }

  function renderResearch(){
    ensureArray(state, "research");
    const host = document.getElementById("resList");
    if(!host) return;
    host.innerHTML = "";
    state.research.forEach((it, i) => {
      const node = document.createElement("div");
      node.className = "item";

      node.appendChild(twoColRow([
        { label: "Title", value: it.title, onInput: v => { it.title=v; update(); } },
        { label: "Venue (Journal/Conference/Repository)", value: it.venue, onInput: v => { it.venue=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Publication Date", value: it.pubDate, onInput: v => { it.pubDate=v; update(); } },
        { label: "DOI / URL (optional)", value: it.url, onInput: v => { it.url=v; update(); }, type:"url" },
      ]));
      node.appendChild(textInputRow("Co-authors (comma-separated)", it.authors, v => { it.authors=v; update(); }));
      node.appendChild(textInputRow("One-line summary (optional)", it.summary, v => { it.summary=v; update(); }));

      const bullets = makeBulletInputs(it.bullets || [], evt => {
        (it.bullets ||= []);
        if(evt.type==="edit"){ it.bullets[evt.index]=evt.value; update(); }
        if(evt.type==="add"){ it.bullets.push(""); update(); renderResearch(); }
        if(evt.type==="remove-last"){ it.bullets.pop(); update(); renderResearch(); }
      });
      node.appendChild(bullets);

      node.appendChild(actionsBar(state.research, i, renderResearch));
      unifyActions(node);host.appendChild(node);
    });
  }

  function renderOthers(){
    if(!state.others || typeof state.others !== "object"){
      state.others = { sectionTitle: "Others", items: [] };
    }
    const titleEl = document.getElementById("otherTitle");
    if(titleEl){
      titleEl.value = state.others.sectionTitle || "Others";
      titleEl.oninput = e => {
        state.others.sectionTitle = e.target.value || "Others";
        update();
      };
    }

    const host = document.getElementById("otherList");
    if(!host) return;
    host.innerHTML = "";
    ensureArray(state.others, "items");

    state.others.items.forEach((it, i) => {
      const node = document.createElement("div");
      node.className = "item";

      node.appendChild(twoColRow([
        { label: "Heading", value: it.heading, onInput: v => { it.heading=v; update(); } },
        { label: "Subheading", value: it.subheading, onInput: v => { it.subheading=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Meta (date/location/tags)", value: it.meta, onInput: v => { it.meta=v; update(); } },
        { label: "Link (optional)", value: it.link, onInput: v => { it.link=v; update(); }, type:"url" },
      ]));

      const bullets = makeBulletInputs(it.bullets || [], evt => {
        (it.bullets ||= []);
        if(evt.type==="edit"){ it.bullets[evt.index]=evt.value; update(); }
        if(evt.type==="add"){ it.bullets.push(""); update(); renderOthers(); }
        if(evt.type==="remove-last"){ it.bullets.pop(); update(); renderOthers(); }
      });
      node.appendChild(bullets);

      node.appendChild(actionsBar(state.others.items, i, renderOthers));
      unifyActions(node);host.appendChild(node);
    });
  }

  function renderReferences(){
    ensureArray(state, "references");
    const host = document.getElementById("refList");
    if(!host) return;
    host.innerHTML = "";
    state.references.forEach((it, i) => {
      const node = document.createElement("div");
      node.className = "item";

      node.appendChild(twoColRow([
        { label: "Name", value: it.name, onInput: v => { it.name=v; update(); } },
        { label: "Title/Role", value: it.role, onInput: v => { it.role=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Company/Organization", value: it.company, onInput: v => { it.company=v; update(); } },
        { label: "Relationship (optional)", value: it.rel, onInput: v => { it.rel=v; update(); } },
      ]));
      node.appendChild(twoColRow([
        { label: "Email (optional)", value: it.email, onInput: v => { it.email=v; update(); }, type:"email" },
        { label: "Phone (optional)", value: it.phone, onInput: v => { it.phone=v; update(); }, type:"tel" },
      ]));
      node.appendChild(textInputRow("URL (LinkedIn/Website) (optional)", it.url, v => { it.url=v; update(); }, "url"));
      node.appendChild(textInputRow("Note (e.g., Available upon request)", it.note, v => { it.note=v; update(); }));

      const bullets = makeBulletInputs(it.bullets || [], evt => {
        (it.bullets ||= []);
        if(evt.type==="edit"){ it.bullets[evt.index]=evt.value; update(); }
        if(evt.type==="add"){ it.bullets.push(""); update(); renderReferences(); }
        if(evt.type==="remove-last"){ it.bullets.pop(); update(); renderReferences(); }
      });
      node.appendChild(bullets);

      node.appendChild(actionsBar(state.references, i, renderReferences));
      unifyActions(node);host.appendChild(node);
    });
  }

  /* 4) Wire the “Add …” buttons */
  function wireOptionalButtons(){
    const addLic   = document.getElementById("addLic");
    const addCert  = document.getElementById("addCert");
    const addAward = document.getElementById("addAward");
    const addRes   = document.getElementById("addRes");
    const addOther = document.getElementById("addOther");
    const addRef   = document.getElementById("addRef");

    if(addLic) addLic.addEventListener("click", () => {
      state.licenses.push({ name:"", issuer:"", issued:"", expires:"", credId:"", credUrl:"", location:"", bullets:[] });
      update(); renderLicenses();
    });
    if(addCert) addCert.addEventListener("click", () => {
      state.certifications.push({ name:"", issuer:"", issued:"", expires:"", credId:"", credUrl:"", location:"", bullets:[] });
      update(); renderCertifications();
    });
    if(addAward) addAward.addEventListener("click", () => {
      state.awards.push({ title:"", issuer:"", date:"", scope:"", location:"", summary:"", bullets:[] });
      update(); renderAwards();
    });
    if(addRes) addRes.addEventListener("click", () => {
      state.research.push({ title:"", venue:"", pubDate:"", url:"", authors:"", summary:"", bullets:[] });
      update(); renderResearch();
    });
    if(addOther) addOther.addEventListener("click", () => {
      (state.others ||= {sectionTitle:"Others", items:[]});
      ensureArray(state.others, "items");
      state.others.items.push({ heading:"", subheading:"", meta:"", link:"", bullets:[] });
      update(); renderOthers();
    });
    if(addRef) addRef.addEventListener("click", () => {
      state.references.push({ name:"", role:"", company:"", rel:"", email:"", phone:"", url:"", note:"", bullets:[] });
      update(); renderReferences();
    });
  }

  /* 5) Extend the preview by wrapping original buildResumeHtml() */
  const __orig_buildResumeHtml = buildResumeHtml;
  buildResumeHtml = function(){
    const wrap = __orig_buildResumeHtml();

    function esc(s){ return escapeHtml(s || ""); }
    function makeSection(title){
      const sec = document.createElement("div");
      sec.className = "r-section";
      const h = document.createElement("h3");
      h.textContent = title;
      sec.appendChild(h);
      return sec;
    }
    function appendItem(sec, roleHtml, metaHtml, summaryHtml, bulletsArr){
      const item = document.createElement("div");
      item.className = "r-item";
      if(roleHtml){
        const role = document.createElement("div");
        role.className = "r-role";
        role.innerHTML = roleHtml;
        item.appendChild(role);
      }
      if(metaHtml){
        const meta = document.createElement("div");
        meta.className = "r-meta";
        meta.innerHTML = metaHtml;
        item.appendChild(meta);
      }
      if(summaryHtml){
        const p = document.createElement("div");
        p.innerHTML = summaryHtml;
        item.appendChild(p);
      }
      if(Array.isArray(bulletsArr) && bulletsArr.filter(Boolean).length){
        const ul = document.createElement("ul");
        ul.className = "r-bullets";
        bulletsArr.filter(Boolean).forEach(b => {
          const li = document.createElement("li");
          li.textContent = b;
          ul.appendChild(li);
        });
        item.appendChild(ul);
      }
      sec.appendChild(item);
    }

    /* Licenses */
    if(Array.isArray(state.licenses) && state.licenses.length){
      const sec = makeSection("Licenses");
      state.licenses.forEach(l => {
        const role = `${esc(l.name)} — ${esc(l.issuer)}`;
        const meta = [esc(l.issued), esc(l.expires)].filter(Boolean).join(" – ")
                     + ((l.location && (l.issued || l.expires)) ? " • " : "")
                     + esc(l.location || "");
        const creds = [l.credId ? `ID: ${esc(l.credId)}` : "", l.credUrl ? `<a href="${safeUrl(l.credUrl)}">${esc(l.credUrl)}</a>` : ""]
                      .filter(Boolean).join(" • ");
        appendItem(sec, role, meta, creds || "", l.bullets);
      });
      wrap.appendChild(sec);
    }

    /* Certifications */
    if(Array.isArray(state.certifications) && state.certifications.length){
      const sec = makeSection("Certifications");
      state.certifications.forEach(c => {
        const role = `${esc(c.name)} — ${esc(c.issuer)}`;
        const meta = [esc(c.issued), esc(c.expires)].filter(Boolean).join(" – ")
                     + ((c.location && (c.issued || c.expires)) ? " • " : "")
                     + esc(c.location || "");
        const creds = [c.credId ? `ID: ${esc(c.credId)}` : "", c.credUrl ? `<a href="${safeUrl(c.credUrl)}">${esc(c.credUrl)}</a>` : ""]
                      .filter(Boolean).join(" • ");
        appendItem(sec, role, meta, creds || "", c.bullets);
      });
      wrap.appendChild(sec);
    }

    /* Awards */
    if(Array.isArray(state.awards) && state.awards.length){
      const sec = makeSection("Awards");
      state.awards.forEach(a => {
        const role = `${esc(a.title)} — ${esc(a.issuer)}`;
        const meta = [esc(a.date), esc(a.scope), esc(a.location)].filter(Boolean).join(" • ");
        appendItem(sec, role, meta, esc(a.summary || ""), a.bullets);
      });
      wrap.appendChild(sec);
    }

    /* Published Research */
    if(Array.isArray(state.research) && state.research.length){
      const sec = makeSection("Published Research");
      state.research.forEach(r => {
        const role = `${esc(r.title)} — ${esc(r.venue)}`;
        const meta = [esc(r.pubDate), r.url ? `<a href="${safeUrl(r.url)}">${esc(r.url)}</a>` : "", esc(r.authors)]
                      .filter(Boolean).join(" • ");
        appendItem(sec, role, meta, esc(r.summary || ""), r.bullets);
      });
      wrap.appendChild(sec);
    }

    /* Others (renameable) */
    if(state.others && Array.isArray(state.others.items) && state.others.items.length){
      const title = state.others.sectionTitle || "Others";
      const sec = makeSection(title);
      state.others.items.forEach(o => {
        const role = `${esc(o.heading || "")}${o.subheading ? " — " + esc(o.subheading) : ""}`;
        const meta = [esc(o.meta || ""), o.link ? `<a href="${safeUrl(o.link)}">${esc(o.link)}</a>` : ""].filter(Boolean).join(" • ");
        appendItem(sec, role, meta, "", o.bullets);
      });
      wrap.appendChild(sec);
    }

    /* References */
    if(Array.isArray(state.references) && state.references.length){
      const sec = makeSection("References");
      state.references.forEach(rf => {
        const role = `${esc(rf.name)} — ${esc(rf.role)}`;
        const metaParts = [
          esc(rf.company || ""),
          esc(rf.rel || ""),
          esc(rf.email || ""),
          esc(rf.phone || ""),
          rf.url ? `<a href="${safeUrl(rf.url)}">${esc(rf.url)}</a>` : ""
        ].filter(Boolean);
        const meta = metaParts.join(" • ");
        appendItem(sec, role, meta, esc(rf.note || ""), rf.bullets);
      });
      wrap.appendChild(sec);
    }

    const sections=Array.from(wrap.querySelectorAll(":scope > .r-section"));const byKey=new Map();for(const sec of sections){const title=sec.querySelector("h3")?.textContent;const key=Object.keys(sectionNames).find(k=>k!=="others"&&sectionNames[k]===title)||"others";byKey.set(key,sec);sec.remove();}for(const k of state.sectionOrder){if(!state.hiddenSections.includes(k)&&byKey.has(k))wrap.append(byKey.get(k));}for(const custom of state.customSections||[]){if(custom.hidden||!custom.items.some(x=>x.heading||x.description))continue;const sec=makeSection(custom.title);for(const item of custom.items){if(item.heading||item.description)appendItem(sec,esc(item.heading),"",esc(item.description),[]);}wrap.append(sec);}
    return wrap;
  };

  /* 6) Patch boot so imports/reset also render these sections */
  const __orig_boot = boot;
  boot = function(){
    __orig_boot();
    renderLicenses();
    renderCertifications();
    renderAwards();
    renderResearch();
    renderOthers();
    renderReferences();
    arrangeEditor();
    paginateIntoPages();
  };

  /* 7) First-time render/wire in the current session */
  renderLicenses();
  renderCertifications();
  renderAwards();
  renderResearch();
  renderOthers();
  renderReferences();
  wireOptionalButtons();

  paginateIntoPages();
  arrangeEditor();
  $("#sectionSettings").onclick=()=>{renderArrange();$("#sectionDialog").showModal();};
  $("#closeArrange").onclick=()=>$("#sectionDialog").close();
  $("#addLink").onclick=()=>{if(!state.contact.links.length)state.contact.links.push({label:"",url:$("#link1").value});state.contact.links.push({label:"",url:""});renderLinks();update();};
  $("#previewPrint").onclick=printResume;
  $("#pdfSettings").onclick=()=>{const l=state.layout;$("#paperSize").value=l.size;$("#paperMargin").value=l.margin;$("#paperFont").value=l.font;$("#paperNumbers").checked=l.numbers;$("#pdfDialog").showModal();};
  $("#pdfDone").onclick=()=>{state.layout={...state.layout,size:$("#paperSize").value,margin:Number($("#paperMargin").value),font:Number($("#paperFont").value),numbers:$("#paperNumbers").checked};$("#pdfDialog").close();update();save();};

  function activeLabel(){if(masterMode){$("#activeResume").textContent="Career profile · Return to resume";return;}const p=profiles.items.find(x=>x.id===profiles.active);$("#activeResume").textContent=p?.name||"My resume";}
  function switchProfile(id){const p=profiles.items.find(x=>x.id===id&&!x.archived);if(!p)return;clearTimeout(saveTimer);save();masterMode=false;profiles.active=id;state=normalize(p.data);persistProfiles();boot();activeLabel();renderProfiles();}
  function nameProfile(title,initial,action){const d=$("#profileNameDialog"),input=$("#profileName");$("#profileNameTitle").textContent=title;input.value=initial;$("#profileNameError").textContent="";$("#profileNameCancel").onclick=()=>d.close();$("#profileNameSave").onclick=()=>{const name=input.value.trim();if(!name){$("#profileNameError").textContent="Enter a resume name.";return;}d.close();action(name);};d.showModal();input.focus();}
  function addProfile(name,data){save();const id=globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);profiles.items.push({id,name,archived:false,data:normalize(data),updated:Date.now()});switchProfile(id);}
  function renderProfiles(){const host=$("#profilesList");host.replaceChildren();for(const p of [...profiles.items].sort((a,b)=>Number(a.archived)-Number(b.archived))){const row=document.createElement("div");row.className="profile-row";const title=document.createElement("strong");title.textContent=p.name;const status=document.createElement("small");status.textContent=p.archived?"Archived":p.id===profiles.active?"Current resume":"Saved resume";row.append(title,status);const actions=document.createElement("div");actions.className="profile-actions";function button(label,fn,disabled=false){const b=document.createElement("button");b.textContent=label;b.disabled=disabled;b.onclick=fn;actions.append(b);}
  if(p.archived){button("Restore",()=>{p.archived=false;persistProfiles();renderProfiles();});}else{button("Open",()=>{switchProfile(p.id);$("#profilesDialog").close();},p.id===profiles.active);button("Rename",()=>nameProfile("Rename resume",p.name,name=>{p.name=name;persistProfiles();activeLabel();renderProfiles();}));button("Duplicate",()=>nameProfile("Duplicate resume",p.name+" copy",name=>{save();addProfile(name,p.data);}));button("Archive",()=>{if(profiles.items.filter(x=>!x.archived).length<2){toast("Keep at least one active resume.");return;}ask("Archive resume?","You can restore it later.",()=>{if(p.id===profiles.active){const next=profiles.items.find(x=>!x.archived&&x.id!==p.id);switchProfile(next.id);}p.archived=true;persistProfiles();renderProfiles();});});}row.append(actions);host.append(row);}}
  function openProfiles(){if(masterMode)switchProfile(profiles.active);save();renderProfiles();$("#profilesDialog").showModal();}

  $("#profilesOpen").onclick=()=>{document.getElementById("menu").hidden=true;document.getElementById("shade").hidden=true;document.getElementById("menuOpen").setAttribute("aria-expanded","false");openProfiles();};
  $("#activeResume").onclick=()=>{if(masterMode){switchProfile(profiles.active);toast("Returned to resume");}else openProfiles();};
  $("#profilesDone").onclick=()=>$("#profilesDialog").close();
  $("#newProfile").onclick=()=>nameProfile("New resume","",name=>addProfile(name,emptyState));

  function masterSave(){try{localStorage.setItem("vitae-career-v1",JSON.stringify(master));}catch{toast("Could not save career profile.");}}
  function mergeEntries(a,b){const result=JSON.parse(JSON.stringify(a||[]));const seen=new Set(result.map(x=>JSON.stringify(x)));for(const x of b||[]){const key=JSON.stringify(x);if(!seen.has(key)){result.push(JSON.parse(key));seen.add(key);}}return result;}
  function mergeContact(a,b){const out={...a};for(const k of ["fullName","title","email","phone","location"])if(b[k])out[k]=b[k];out.links=mergeEntries(a.links,b.links);return out;}
  function captureCareer(){save();master.contact=mergeContact(master.contact,state.contact);if(state.summary)master.summary=state.summary;for(const k of sectionKeys){if(k==="summary")continue;if(k==="others"){master.others.items=mergeEntries(master.others.items,state.others.items);if(state.others.sectionTitle!=="Others")master.others.sectionTitle=state.others.sectionTitle;}else master[k]=mergeEntries(master[k],state[k]);}masterSave();renderCareer();toast("Career profile updated");}
  function renderCareer(){const host=$("#careerEntries");host.replaceChildren();$("#careerStatus").textContent=masterMode?"You are editing the master career profile.":"Master information is separate from your saved resumes.";$("#careerEdit").disabled=masterMode;$("#careerCapture").disabled=masterMode;$("#careerApply").disabled=masterMode;$("#careerReplace").checked=false;
  for(const k of ["contact",...sectionKeys]){let entries=k==="contact"?[master.contact]:k==="summary"?(master.summary?[master.summary]:[]):k==="others"?master.others.items:master[k];if(k==="contact"&&!Object.values(master.contact).some(v=>typeof v==="string"&&v.trim())&&!master.contact.links.some(x=>x.url))continue;if(!entries?.length)continue;const group=document.createElement("div");group.className="career-group";const title=document.createElement("strong");title.textContent=k==="contact"?"Contact":sectionNames[k];group.append(title);entries.forEach((entry,i)=>{const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.dataset.section=k;check.dataset.index=i;const desc=typeof entry==="string"?entry:[entry.role,entry.company,entry.degree,entry.school,entry.name,entry.title,entry.heading,entry.issuer,entry.fullName].filter(Boolean).join(" · ")||"Untitled entry";label.append(check,document.createTextNode(desc));group.append(label);});host.append(group);}if(!host.children.length)host.textContent="No career information yet. Edit the master profile or add your current resume.";
  }
  function openCareer(){save();renderCareer();$("#careerDialog").showModal();}
  function editCareer(){save();masterMode=true;state=normalize(master);$("#careerDialog").close();boot();activeLabel();document.body.dataset.view="editor";window.scrollTo(0,0);}
  function applyCareer(){if(masterMode)return;const selected={};for(const check of $("#careerEntries").querySelectorAll("input:checked")){(selected[check.dataset.section]||=[]).push(Number(check.dataset.index));}if(!Object.keys(selected).length){toast("Select at least one entry.");return;}const replace=$("#careerReplace").checked;const apply=()=>{for(const [k,indices] of Object.entries(selected)){if(k==="contact"){state.contact=replace?JSON.parse(JSON.stringify(master.contact)):mergeContact(state.contact,master.contact);}else if(k==="summary"){state.summary=master.summary;}else if(k==="others"){const items=indices.map(i=>master.others.items[i]);state.others.items=replace?JSON.parse(JSON.stringify(items)):mergeEntries(state.others.items,items);if(replace||state.others.sectionTitle==="Others")state.others.sectionTitle=master.others.sectionTitle;}else{const items=indices.map(i=>master[k][i]);state[k]=replace?JSON.parse(JSON.stringify(items)):mergeEntries(state[k],items);}}save();boot();$("#careerDialog").close();toast("Selected career information copied");};if(replace)ask("Replace selected sections?","Existing entries in selected sections will be replaced.",apply);else apply();}
  $("#careerOpen").onclick=()=>{$("#menu").hidden=true;$("#shade").hidden=true;$("#menuOpen").setAttribute("aria-expanded","false");openCareer();};
  $("#careerShortcut").onclick=openCareer;$("#careerDone").onclick=()=>$("#careerDialog").close();$("#careerEdit").onclick=editCareer;$("#careerCapture").onclick=()=>ask("Update career profile?","Merge current resume entries into the master profile. Contact fields and summary may be updated.",captureCareer);$("#careerApply").onclick=applyCareer;

  activeLabel();save();

  const templateOptions=[["classic","Classic ATS","Plain, single-column layout with restrained headings."],["modern","Modern Professional","Clean sans-serif typography and muted teal headings."],["executive","Executive","Serif name, strong hierarchy and understated rules."],["academic","Academic CV","Traditional serif typography for detailed academic records."]];
  function renderTemplates(){const host=$("#templateList");host.replaceChildren();for(const [key,name,description] of templateOptions){const b=document.createElement("button");b.className="template-choice";b.setAttribute("aria-pressed",String(state.layout.template===key));const sample=document.createElement("div");sample.className="template-sample sample-"+key;sample.setAttribute("aria-hidden","true");const n=document.createElement("strong");n.textContent="Your Name";const t=document.createElement("small");t.textContent="Professional title";sample.append(n,t);for(const heading of ["EXPERIENCE","EDUCATION"]){const title=document.createElement("span");title.textContent=heading;sample.append(title);for(let i=0;i<2;i++){const line=document.createElement("i");sample.append(line);}}const info=document.createElement("div");const label=document.createElement("strong");label.textContent=name;const desc=document.createElement("small");desc.textContent=description;info.append(label,desc);b.append(sample,info);b.onclick=()=>{state.layout.template=key;update();save();renderTemplates();};host.append(b);}}
  function openTemplates(){renderTemplates();$("#templatesDialog").showModal();}
  $("#templatesOpen").onclick=openTemplates;
  $("#templatesMenu").onclick=()=>{$("#menu").hidden=true;$("#shade").hidden=true;$("#menuOpen").setAttribute("aria-expanded","false");openTemplates();};
  $("#templatesDone").onclick=()=>$("#templatesDialog").close();


  const actionWords=new Set("achieved administered analyzed analysed assessed automated built collaborated completed conducted coordinated created delivered designed developed directed enhanced established evaluated executed facilitated generated implemented improved increased introduced launched led maintained managed mentored monitored negotiated operated optimized optimised organized organised oversaw performed planned prepared processed produced provided reduced resolved reviewed saved streamlined supported supervised trained transformed validated verified wrote".split(" "));
  const stopWords=new Set("about above across after again also among and are because been before being below both but can could does doing each employer for from further had has have having here how into its job may more most must not now our out over per role should some such than that the their them then there these they this those through under until upon use using very was were what when where which while who will with would you your years year required preferred ability responsibilities qualifications candidate candidates work working experience including related relevant strong excellent skills knowledge team company position".split(" "));
  function checkerTokens(text){return (String(text).toLowerCase().match(/[a-z][a-z0-9+#.-]*/g)||[]).map(x=>x.replace(/[.-]+$/,"")).filter(x=>x.length>=3&&!stopWords.has(x));}
  function runChecker(){
    const host=$("#checkerResults");host.replaceChildren();
    const content=buildResumeHtml(),resume=content.textContent||"",visible=k=>!state.hiddenSections.includes(k),contact=state.contact;
    const bullets=Array.from(content.querySelectorAll(".r-bullets li")).map(x=>x.textContent.trim()).filter(Boolean);
    const actionCount=bullets.filter(x=>actionWords.has((x.match(/^[a-z]+/i)||[""])[0].toLowerCase())).length;
    const measured=bullets.filter(x=>/\d+(?:[.,]\d+)?\s*(?:%|percent|hours?|days?|weeks?|months?|years?|customers?|clients?|users?|employees?|projects?|transactions?|reports?|accounts?|students?|items?|million|billion|k\b)|[$₱€£]\s*\d|\b\d+\s+(?:to|–|-)\s*\d+/i.test(x)).length;
    const checks=[
      ["Name",!!contact.fullName.trim(),"Add your full name."],
      ["Contact details",/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)||contact.phone.replace(/\D/g,"").length>=7,"Add a valid email or reachable phone number."],
      ["Professional title",!!contact.title.trim(),"Add a title relevant to the target role."],
      ["Summary",visible("summary")&&state.summary.trim().length>=40,"Consider a concise, tailored summary if appropriate."],
      ["Skills",visible("skills")&&state.skills.filter(x=>x.trim()).length>=3,"Include relevant skills you can demonstrate."],
      ["Experience or projects",visible("experience")&&state.experience.some(x=>x.role&&x.company)||visible("projects")&&state.projects.some(x=>x.name),"Include relevant work, volunteer experience or projects."],
      ["Education",visible("education")&&state.education.some(x=>x.degree&&x.school),"Include education or training when relevant."],
      ["Experience dates",!visible("experience")||!state.experience.length||state.experience.every(x=>x.start&&x.end),"Complete employment dates or use Present for a current role."],
      ["Action verbs",bullets.length>0&&actionCount/bullets.length>=0.5,"Start achievement bullets with specific action verbs where natural."],
      ["Measurable outcomes",measured>0,"Where accurate, quantify scope, results or improvements. Never invent numbers."]
    ];
    function heading(t){const el=document.createElement("h3");el.textContent=t;host.append(el);}
    function line(t,cls){const el=document.createElement("p");el.className=cls||"";el.textContent=t;host.append(el);}
    heading("Resume review");line(checks.filter(x=>x[1]).length+" of "+checks.length+" guidance checks met","checker-total");
    line(bullets.length+" bullets · "+actionCount+" start with recognized action verbs · "+measured+" contain recognized measurable indicators","checker-meta");
    for(const [name,ok,tip] of checks){const row=document.createElement("div");row.className="checker-row";const title=document.createElement("strong");title.textContent=(ok?"✓ ":"○ ")+name;row.append(title);if(!ok){const desc=document.createElement("small");desc.textContent=tip;row.append(desc);}host.append(row);}
    const job=$("#jobDescription").value.trim();if(job){heading("Job description keyword overlap");const freq=new Map();for(const word of checkerTokens(job))freq.set(word,(freq.get(word)||0)+1);const terms=[...freq.keys()].sort((a,b)=>freq.get(b)-freq.get(a)).slice(0,30),present=new Set(checkerTokens(resume)),matched=terms.filter(x=>present.has(x)),missing=terms.filter(x=>!present.has(x));if(!terms.length){line("Not enough keywords to compare.");}else{line(matched.length+" of "+terms.length+" extracted terms found ("+Math.round(matched.length/terms.length*100)+"%)","checker-total");for(const [label,words] of [["Found",matched],["Not found",missing]]){const group=document.createElement("div");group.className="keyword-group";const title=document.createElement("strong");title.textContent=label;group.append(title);const tags=document.createElement("div");for(const word of words){const tag=document.createElement("span");tag.textContent=word;tags.append(tag);}if(!words.length)tags.textContent="None";group.append(tags);host.append(group);}line("Review missing terms for relevance. Include only skills and experience you actually possess. Exact word matching may miss synonyms and phrases.","checker-meta");}}
    line("These checks are general heuristics, not a hiring prediction. Some sections may be unnecessary for your role.","checker-meta");
  }
  function openChecker(){ $("#checkerResults").replaceChildren();$("#checkerDialog").showModal();runChecker();}
  $("#checkerOpen").onclick=openChecker;
  $("#checkerMenu").onclick=()=>{$("#menu").hidden=true;$("#shade").hidden=true;$("#menuOpen").setAttribute("aria-expanded","false");openChecker();};
  $("#runChecker").onclick=runChecker;
  $("#checkerDone").onclick=()=>$("#checkerDialog").close();



  function plusButton(label){const b=document.createElement("button");b.type="button";b.className="icon-add";b.setAttribute("aria-label",label);b.title=label;b.innerHTML='<svg class="add-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';return b;}
  function renderCustom(){document.querySelectorAll(".custom-section").forEach(x=>x.remove());for(const [index,sec] of state.customSections.entries()){const card=document.createElement("section");card.className="section custom-section";const head=document.createElement("h2");head.textContent=sec.title;const add=plusButton("Add item to "+sec.title);add.onclick=()=>{sec.items.push({heading:"",description:""});renderCustom();update();document.querySelectorAll(".custom-section")[index]?.querySelector(".item:last-of-type input")?.focus();};head.append(add);card.append(head);const title=document.createElement("input");title.value=sec.title;title.setAttribute("aria-label","Custom section name");title.oninput=()=>{sec.title=title.value;head.firstChild.textContent=sec.title;update();};card.append(title);for(const [i,item] of sec.items.entries()){const row=document.createElement("div");row.className="item";const a=document.createElement("input");a.placeholder="Heading";a.setAttribute("aria-label","Item heading");a.value=item.heading||"";a.oninput=()=>{item.heading=a.value;update();};const b=document.createElement("textarea");b.placeholder="Description";b.setAttribute("aria-label","Item description");b.value=item.description||"";b.oninput=()=>{item.description=b.value;update();};const del=document.createElement("button");del.textContent="Remove item";del.className="danger";del.onclick=()=>ask("Remove item?","This removes the custom entry.",()=>{sec.items.splice(i,1);renderCustom();update();});row.append(a,b,del);card.append(row);}const controls=document.createElement("div");controls.className="btns";const hide=document.createElement("button");hide.textContent=sec.hidden?"Show in resume":"Hide from resume";hide.onclick=()=>{sec.hidden=!sec.hidden;renderCustom();update();};const del=document.createElement("button");del.className="danger";del.textContent="Remove section";del.onclick=()=>ask("Remove section?","This deletes the custom section and its entries.",()=>{state.customSections.splice(index,1);renderCustom();update();});controls.append(hide,del);card.append(controls);$("#editor").append(card);}}
  $("#addCustom").onclick=()=>{$("#customTitle").value="";$("#customDialog").showModal();$("#customTitle").focus();};
  $("#customCancel").onclick=()=>$("#customDialog").close();
  $("#customSave").onclick=()=>{const title=$("#customTitle").value.trim();if(!title){$("#customTitle").focus();return;}state.customSections.push({title,hidden:false,items:[]});$("#customDialog").close();renderCustom();update();document.querySelector(".custom-section:last-child")?.scrollIntoView({block:"start"});};
  const previousBoot=boot;boot=function(){previousBoot();renderCustom();};renderCustom();

  const sectionToggle=$("#toggleSections"),sectionTools=$(".editor-tools");
  function setSectionsCollapsed(closed){sectionTools.classList.toggle("tools-collapsed",closed);sectionToggle.setAttribute("aria-expanded",String(!closed));actionIcon(sectionToggle,closed?"Expand resume sections":"Collapse resume sections",closed?"m6 9 6 6 6-6":"m6 15 6-6 6 6");}
  let sectionsCollapsed=false;try{sectionsCollapsed=localStorage.getItem("vitae-sections-collapsed")==="1";}catch{}setSectionsCollapsed(sectionsCollapsed);sectionToggle.onclick=()=>{sectionsCollapsed=!sectionsCollapsed;setSectionsCollapsed(sectionsCollapsed);try{localStorage.setItem("vitae-sections-collapsed",sectionsCollapsed?"1":"0");}catch{}};
  $("#quickPrint").onclick=printResume;
  $("#backupAll").onclick=()=>{save();const data={format:"vitae-backup",version:1,profiles,master};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="vitae-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  $("#restoreAll").onchange=async e=>{const file=e.target.files[0];e.target.value="";if(!file)return;try{const data=JSON.parse(await file.text());if(data.format!=="vitae-backup"||data.version!==1||!Array.isArray(data.profiles?.items)||!data.profiles.items.length)throw Error("Invalid backup");const ids=new Set();const items=data.profiles.items.map(p=>{if(typeof p.id!=="string"||!p.id||ids.has(p.id)||typeof p.name!=="string"||!p.name.trim())throw Error("Invalid profile");ids.add(p.id);return {id:p.id,name:p.name.slice(0,100),archived:p.archived===true,data:normalize(p.data)};});const active=items.find(p=>p.id===data.profiles.active&&!p.archived);if(!active)throw Error("Invalid active profile");const restoredMaster=normalize(data.master);ask("Restore entire backup?","This replaces all local resumes and career information. Export a backup first if needed.",()=>{clearTimeout(saveTimer);masterMode=false;profiles={active:active.id,items};master=restoredMaster;state=normalize(active.data);masterSave();persistProfiles();boot();activeLabel();toast("Backup restored");});}catch{toast("Invalid Vitae backup file.");}};
  $("#helpOpen").onclick=()=>{$("#menuOpen").click();$("#welcomeDialog").showModal();};
  $("#welcomeDone").onclick=()=>{if($("#welcomeNever").checked){try{localStorage.setItem("vitae-welcome","1");}catch{}}$("#welcomeDialog").close();};
  try{if(!localStorage.getItem("vitae-welcome"))$("#welcomeDialog").showModal();}catch{}
  window.addEventListener("pagehide",save);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)save();});
  document.getElementById("refreshApp").onclick=async()=>{save();const b=$("#refreshApp");b.disabled=true;try{const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.update();const worker=reg.waiting||reg.installing;if(worker){await new Promise(resolve=>{let timer=setTimeout(done,4000);function done(){clearTimeout(timer);navigator.serviceWorker.removeEventListener("controllerchange",done);resolve();}navigator.serviceWorker.addEventListener("controllerchange",done,{once:true});worker.postMessage({type:"SKIP_WAITING"});});}}location.reload();}catch{b.disabled=false;toast("Update unavailable. Try again when online.");}};
})();
(()=>{const menu=document.getElementById("menu"),shade=document.getElementById("shade"),trigger=document.getElementById("menuOpen");function toggle(open){menu.hidden=shade.hidden=!open;trigger.setAttribute("aria-expanded",String(open));if(open){menu.querySelector("button")?.focus();}else trigger.focus();}menu.addEventListener("click",e=>{if(e.target===menu)toggle(false);});menu.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const a=[...menu.querySelectorAll("button:not([disabled]),input:not([hidden]),label[tabindex]")].filter(x=>x.getClientRects().length);if(!a.length)return;if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus();}});trigger.onclick=()=>toggle(menu.hidden);shade.onclick=()=>toggle(false);document.addEventListener("keydown",e=>{if(e.key==="Escape")toggle(false);});function selectView(view){document.body.dataset.view=view;document.querySelectorAll("[data-view],[data-quick]").forEach(x=>{if((x.dataset.view||x.dataset.quick)===view)x.setAttribute("aria-current","page");else x.removeAttribute("aria-current");});toggle(false);window.scrollTo(0,0);window.dispatchEvent(new Event("resize"));}document.querySelectorAll("[data-view],[data-quick]").forEach(b=>b.onclick=()=>selectView(b.dataset.view||b.dataset.quick));let prompt;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;});document.getElementById("installApp").onclick=async()=>{if(prompt){await prompt.prompt();prompt=null;}else{const d=document.getElementById("appDialog");document.getElementById("dialogTitle").textContent="Install Vitae";document.getElementById("dialogText").textContent="On iPhone, open Safari, tap Share, then Add to Home Screen. On Android, use the browser menu to install.";document.getElementById("dialogCancel").onclick=document.getElementById("dialogOK").onclick=()=>d.close();d.showModal();}};if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});})();