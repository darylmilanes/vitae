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

  function normalize(data){
 if(!data || typeof data!=="object" || Array.isArray(data)) throw new Error("Invalid resume");
 const str=v=>typeof v==="string"?v:"";
 const obj=v=>v && typeof v==="object" && !Array.isArray(v)?v:{};
 const list=v=>Array.isArray(v)?v.filter(x=>x && typeof x==="object"&&!Array.isArray(x)).map(x=>Object.fromEntries(Object.entries(x).filter(([k])=>!["__proto__","constructor","prototype"].includes(k)).map(([k,v])=>[k,Array.isArray(v)?v.filter(y=>typeof y==="string"):str(v)]))):[];
 const contact=obj(data.contact), others=obj(data.others);
 const out={version:1,contact:{fullName:str(contact.fullName),title:str(contact.title),email:str(contact.email),phone:str(contact.phone),location:str(contact.location),links:list(contact.links)},summary:str(data.summary),skills:Array.isArray(data.skills)?data.skills.filter(x=>typeof x==="string"):[],others:{sectionTitle:str(others.sectionTitle)||"Others",items:list(others.items)}};
 for(const k of ["experience","education","projects","licenses","certifications","awards","research","references"]) out[k]=list(data[k]);
 return out;
 }
 function safeUrl(v){try{const u=new URL(v);return ["http:","https:"].includes(u.protocol)?escapeHtml(u.href):"#";}catch{return "#";}}
 function toast(message){const el=document.getElementById("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),3500);}
 function ask(title,message,action){const d=document.getElementById("appDialog");document.getElementById("dialogTitle").textContent=title;document.getElementById("dialogText").textContent=message;document.getElementById("dialogCancel").onclick=()=>d.close();document.getElementById("dialogOK").onclick=()=>{d.close();if(action)action();};d.showModal();}
 
  let state = normalize(load() || emptyState);

  // ------- Utilities -------
  const $  = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function save(){
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e){ toast("Could not save locally. Export a backup."); }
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

    $("#fullName").oninput = e => { state.contact.fullName = e.target.value; update(); };
    $("#title").addEventListener("input",    e => { state.contact.title    = e.target.value; update(); });
    $("#email").addEventListener("input",    e => { state.contact.email    = e.target.value; update(); });
    $("#phone").addEventListener("input",    e => { state.contact.phone    = e.target.value; update(); });
    $("#location").oninput = e => { state.contact.location = e.target.value; update(); };
    $("#link1").addEventListener("input",    e => { state.contact.links = [{label:"", url:e.target.value}]; update(); });
    $("#summary").addEventListener("input",  e => { state.summary = e.target.value; update(); });
    $("#skills").addEventListener("input",   e => { state.skills  = splitSkills(e.target.value); update(); });
  }

  // ------- Helpers for repeatable lists -------
  function makeBulletInputs(arr, onChange){
    const wrap = document.createElement("div");
    wrap.className = "items";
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
    buttons.className = "btns";
    const add = document.createElement("button");
    add.className = "quiet"; add.textContent = "+ Add Bullet";
    add.addEventListener("click", () => onChange({ type:"add" }));
    buttons.appendChild(add);
    if(arr?.length){
      const del = document.createElement("button");
      del.className = "danger"; del.textContent = "Remove last";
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
      up.addEventListener("click", () => { move(state.experience, i, i-1); update(); renderExperience(); });
      down.addEventListener("click", () => { move(state.experience, i, i+1); update(); renderExperience(); });
      del.addEventListener("click", () => { state.experience.splice(i,1); update(); renderExperience(); });
      node.appendChild(actions);

      host.appendChild(node);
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
      up.addEventListener("click", () => { move(state.education, i, i-1); update(); renderEducation(); });
      down.addEventListener("click", () => { move(state.education, i, i+1); update(); renderEducation(); });
      del.addEventListener("click", () => { state.education.splice(i,1); update(); renderEducation(); });
      node.appendChild(actions);

      host.appendChild(node);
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
      up.addEventListener("click", () => { move(state.projects, i, i-1); update(); renderProjects(); });
      down.addEventListener("click", () => { move(state.projects, i, i+1); update(); renderProjects(); });
      del.addEventListener("click", () => { state.projects.splice(i,1); update(); renderProjects(); });
      node.appendChild(actions);

      host.appendChild(node);
    });
  }

  // ------- Build resume HTML (single flow of sections) -------
  function buildResumeHtml(){
    const c = state.contact || {};
    const link = (c.links && c.links[0] && c.links[0].url)
      ? `<span> • <a href="${safeUrl(c.links[0].url)}">${escapeHtml(c.links[0].url)}</a></span>` : "";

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
              <div class="r-meta">${escapeHtml(e.location || "")}${(e.location && (e.start||e.end)) ? " • " : ""}${escapeHtml((e.start||"") + (e.end? " – " + e.end : ""))}</div>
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
  function makeEmptyPage(){
    const page = document.createElement("div");
    page.className = "page";
    const inner = document.createElement("div");
    inner.className = "page-inner";
    page.appendChild(inner);
    return page;
  }

  // ------- Preview pagination with header+first-item lock -------
  function paginateIntoPages(){
    const stack = $("#pageStack");
    stack.innerHTML = "";

    // counter UI inside the preview panel
    const panel = document.querySelector(".preview-panel");
    let counter = panel.querySelector(".preview-counter");
    if(!counter){
      counter = document.createElement("div");
      counter.className = "preview-counter";
      panel.prepend(counter);
    }

    let currentPage = makeEmptyPage();
    stack.appendChild(currentPage);
    let pageInner = currentPage.querySelector(".page-inner");

    const content = buildResumeHtml();
    const blocks = Array.from(content.children); // header + each .r-section

    // helper to test-fit a fragment; reverts if it doesn't fit
    function tryAppend(fragment){
      pageInner.appendChild(fragment);
      const fits = pageInner.scrollHeight <= pageInner.clientHeight;
      if(!fits){
        pageInner.removeChild(fragment);
      }
      return fits;
    }

    // place non-section (top header) normally
    if(blocks.length && !blocks[0].classList.contains("r-section")){
      const header = blocks[0].cloneNode(true);
      if(!tryAppend(header)){
        currentPage = makeEmptyPage();
        stack.appendChild(currentPage);
        pageInner = currentPage.querySelector(".page-inner");
        pageInner.appendChild(header);
      }
      blocks.shift();
    }

    // stream sections with keep-with-next (title + first child)
    blocks.forEach(sec => {
      if(!sec.classList.contains("r-section")){
        // just in case there are any stray blocks
        const node = sec.cloneNode(true);
        if(!tryAppend(node)){
          currentPage = makeEmptyPage();
          stack.appendChild(currentPage);
          pageInner = currentPage.querySelector(".page-inner");
          pageInner.appendChild(node);
        }
        return;
      }

      const title = sec.querySelector(":scope > h3");
      const bodyKids = Array.from(sec.children).filter(el => el !== title);

      // Build a fresh shell with title
      let shell = sec.cloneNode(false);
      if(title) shell.appendChild(title.cloneNode(true));

      // If there is a first child, build a fragment containing title + first child as a unit
      if(bodyKids.length){
        const first = bodyKids[0].cloneNode(true);
        const pair = sec.cloneNode(false);
        if(title) pair.appendChild(title.cloneNode(true));
        pair.appendChild(first);

        // Try to place header+first together; if it doesn't fit, start a new page then place them
        if(!tryAppend(pair)){
          currentPage = makeEmptyPage();
          stack.appendChild(currentPage);
          pageInner = currentPage.querySelector(".page-inner");
          pageInner.appendChild(pair);
        }

        // Now continue the section on the current page. The "pair" we added already includes a title,
        // so for subsequent pages we will repeat the title as needed.
        shell = pair; // continue appending into this shell
      } else {
        // Section with no children: place just the shell+title
        if(!tryAppend(shell)){
          currentPage = makeEmptyPage();
          stack.appendChild(currentPage);
          pageInner = currentPage.querySelector(".page-inner");
          pageInner.appendChild(shell);
        }
      }

      // Add remaining children, repeating the title when we spill
      for(let i=1; i<bodyKids.length; i++){
        const node = bodyKids[i].cloneNode(true);
        shell.appendChild(node);
        if(pageInner.scrollHeight > pageInner.clientHeight){
          // remove the node and start a new page with a fresh shell + repeated title
          shell.removeChild(node);

          currentPage = makeEmptyPage();
          stack.appendChild(currentPage);
          pageInner = currentPage.querySelector(".page-inner");

          shell = sec.cloneNode(false);
          if(title) shell.appendChild(title.cloneNode(true));
          pageInner.appendChild(shell);

          shell.appendChild(node);
        }
      }
    });

    // update page counter UI
    const pages = Array.from(stack.querySelectorAll(".page"));
    const total = pages.length;
    counter.textContent = total > 1 ? `${total} pages` : `1 page`;

    scalePagesToFit();
  }

  // ------- Scale page previews to panel width -------
  function scalePagesToFit(){
    const panel = $(".preview-panel");
    const pages = $$(".page");
    if(!pages.length) return;

    pages.forEach(p => p.style.transform = "none");

    const naturalWidth = pages[0].getBoundingClientRect().width;
    const panelWidth   = panel.clientWidth || panel.getBoundingClientRect().width;

    const target = Math.min(panelWidth - 8, naturalWidth);
    const scale  = Math.max(0.5, Math.min(1, target / naturalWidth));

    pages.forEach(p => { p.style.transform = `scale(${scale})`; });

    const stack = $("#pageStack");
    stack.style.gap = scale < 0.8 ? "12px" : "16px";
  }

// ------- Update & boot with scroll restore -------
(()=>{const menu=document.getElementById("menu"),shade=document.getElementById("shade"),trigger=document.getElementById("menuOpen");function toggle(open){menu.hidden=shade.hidden=!open;trigger.setAttribute("aria-expanded",String(open));}trigger.onclick=()=>toggle(menu.hidden);shade.onclick=()=>toggle(false);document.addEventListener("keydown",e=>{if(e.key==="Escape")toggle(false);});menu.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>{document.body.dataset.view=b.dataset.view;menu.querySelectorAll("[data-view]").forEach(x=>x.removeAttribute("aria-current"));b.setAttribute("aria-current","page");toggle(false);window.scrollTo(0,0);window.dispatchEvent(new Event("resize"));});let prompt;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;});document.getElementById("installApp").onclick=async()=>{if(prompt){await prompt.prompt();prompt=null;}else{const d=document.getElementById("appDialog");document.getElementById("dialogTitle").textContent="Install Vitae";document.getElementById("dialogText").textContent="On iPhone, open Safari, tap Share, then Add to Home Screen. On Android, use the browser menu to install.";document.getElementById("dialogCancel").onclick=document.getElementById("dialogOK").onclick=()=>d.close();d.showModal();}};if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});})();