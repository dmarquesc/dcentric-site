"use strict";

// 01 / The deferred script runs after HTML parsing. Keep selectors in sync with IDs.
const $ = selector => document.querySelector(selector);
$("#year").textContent = new Date().getFullYear();
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", timeZoneName: "short"
});
function setClock() {
  $("time").textContent = clock.format(new Date());
}
setClock();
setInterval(setClock, 15000);

// 02 / Keep the visible menu and its screen reader state together.
function toggleMenu(open) {
  $("#nav").classList.toggle("open", open);
  $("#menu").setAttribute("aria-expanded", String(open));
  $("#menu").textContent = open ? "Close" : "Menu";
}
$("#menu").onclick = () => toggleMenu(!$("#nav").classList.contains("open"));
$("header").addEventListener("click", event => {
  if (event.target.closest("a")) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && $("#nav").classList.contains("open")) {
    toggleMenu(false);
    $("#menu").focus();
  }
});

const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
// 04 / Preselect the package visitors clicked. Option zero is the prompt.
const inquiry = $("#contact-form");
document.querySelectorAll(".card-link").forEach((link,index) => {
  link.onclick = () => inquiry.elements.service.selectedIndex = index+1;
});

// 06 / Keep the original storage key and field names to reuse existing records.
// A different origin, browser or profile has a separate board.
const key = "dcentric-local-projects-v1";
const dialog = $("#project-dialog");
const form = $("#project-form");
const fields = form.elements;
let editing = null;
function readBoard() {
  const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows) || rows.some(row => !row?.id || typeof row.name !== "string")) {
    throw Error("Invalid board");
  }
  return rows;
}
// Read again before writing. A storage failure must leave the draft available.
function updateBoard(change) {
  const notice = dialog.open ? $("dialog [role=alert]") : $("#warning");
  notice.textContent = "";
  try {
    const rows = readBoard();
    if (change) {
      change(rows);
      localStorage.setItem(key,JSON.stringify(rows));
    }
    render(rows);
    return true;
  } catch {
    notice.textContent = "Board unavailable or changed. Check browser storage and reload before retrying.";
    return false;
  }
}

// 07 / Build rows with textContent so pasted markup stays plain text.
function render(rows) {
  $("#project-count").textContent = rows.length;
  $("#active-count").textContent = rows.filter(row => row.status === "In progress").length;
  $("#complete-count").textContent = rows.filter(row => row.status === "Complete").length;
  const list = $("#project-list");
  list.textContent = rows.length ? "" : "No projects yet. Add one to start your board.";
  for (const row of rows) {
    const item = document.createElement("article");
    item.className = "project-item";
    const info = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = row.name;
    const note = document.createElement("p");
    note.textContent = (row.client || "No client") + " · Next: " + (row.nextStep || "Set next step");
    info.append(title,note);
    const controls = document.createElement("div");
    controls.className = "project-controls";
    // Clone options from the editor so there is only one source for statuses.
    const status = fields.projectStatus.cloneNode(true);
    status.value = row.status;
    status.setAttribute("aria-label","Status for " + row.name);
    status.onchange = () => {
      if (!updateBoard(data => {
        data.find(p => p.id === row.id).status = status.value;
      })) status.value = row.status;
    };
    controls.append(status);
    for (const label of ["Edit","Delete"]) {
      const button = document.createElement("button");
      button.textContent = label;
      button.setAttribute("aria-label",label + " " + row.name);
      button.onclick = () => {
        if (label === "Edit") return openEditor(row);
        if (confirm("Delete " + row.name + "?")) updateBoard(data => {
          const index = data.findIndex(p => p.id === row.id);
          if (index >= 0) data.splice(index,1);
        });
      };
      controls.append(button);
    }
    item.append(info,controls);
    list.append(item);
  }
}

// 08 / One native dialog handles both new projects and edits.
function openEditor(row) {
  editing = row?.id ?? null;
  form.reset();
  $("dialog [role=alert]").textContent = "";
  $("dialog h2").textContent = row ? "Edit project" : "Add a project";
  if (row) {
    fields.projectName.value = row.name;
    fields.clientName.value = row.client || "";
    fields.projectStatus.value = row.status;
    fields.nextStep.value = row.nextStep || "";
  }
  dialog.showModal();
  fields.projectName.focus();
}
$("#add-project-button").onclick = () => openEditor();
$(".dialog-close").onclick = $(".dialog-cancel").onclick = () => dialog.close();
form.onsubmit = event => {
  event.preventDefault();
  const project = {
    id: editing ?? crypto.randomUUID?.() ?? String(Date.now()),
    name: fields.projectName.value.trim(),
    client: fields.clientName.value.trim(),
    status: fields.projectStatus.value,
    nextStep: fields.nextStep.value.trim()
  };
  if (!project.name) {
    $("dialog [role=alert]").textContent = "Enter a project name.";
    return;
  }
  if (updateBoard(rows => {
    if (!editing) return rows.unshift(project);
    const index = rows.findIndex(row => row.id === editing);
    if (index < 0) throw Error("Deleted in another tab");
    rows[index] = project;
  })) dialog.close();
};
window.addEventListener("storage", () => updateBoard());
updateBoard();

// 09 / Launch the silent film from either link. Native controls allow replay.
// Closing the player resets playback and restores the prior motion preference.
const film = $("#film");
const player = $("#film video");
if (typeof film.showModal === "function") {
  document.querySelectorAll("[data-film]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      film.showModal();
      resumeStudio = !backgroundFilm.paused;
      backgroundFilm.pause();

      // Native controls remain available if automatic playback is blocked.
      player.play().catch(() => player.focus());
    });
  });
  $("#film button").onclick = () => film.close();
  film.addEventListener("close", () => {
    player.pause();
    player.currentTime = 0;
    if(resumeStudio) backgroundFilm.play().catch(()=>{});

  });
}

const backgroundFilm = $("#studio-video");
let resumeStudio = false;

// 11 / Page-wide depth parallax. Move decorative section art by a few pixels
// relative to each section's position; keep the effect off touch and reduced
// motion devices, and only measure sections near the viewport.
const finePointer = matchMedia("(pointer:fine)");
const depthSections = [...document.querySelectorAll(".hero,#services,#work,#approach,#process,#contact")];
const visibleDepthSections = new Set();
let depthFrame = 0;
function updateDepth() {
  depthFrame = 0;
  if (motionPreference.matches || !finePointer.matches) return;
  const viewportMidpoint = innerHeight / 2;
  for (const section of visibleDepthSections) {
    const rect = section.getBoundingClientRect();
    const distance = (rect.top + rect.height / 2 - viewportMidpoint) / innerHeight;
    const offset = Math.max(-34, Math.min(34, distance * 26));
    section.style.setProperty(section.classList.contains("hero") ? "--hero-parallax" : "--page-parallax", offset.toFixed(1) + "px");
  }
}
function queueDepthUpdate() {
  if (!depthFrame) depthFrame = requestAnimationFrame(updateDepth);
}
const depthObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) visibleDepthSections.add(entry.target);
    else visibleDepthSections.delete(entry.target);
  }
  queueDepthUpdate();
}, {rootMargin:"120px 0px"});
depthSections.forEach(section => depthObserver.observe(section));
window.addEventListener("scroll", queueDepthUpdate, {passive:true});
window.addEventListener("resize", queueDepthUpdate, {passive:true});
motionPreference.addEventListener("change", () => {
  if (motionPreference.matches) {
    depthSections.forEach(section => {
      section.style.removeProperty("--page-parallax");
      section.style.removeProperty("--hero-parallax");
    });
    cancelAnimationFrame(depthFrame);
    depthFrame = 0;
  } else queueDepthUpdate();
});
finePointer.addEventListener("change", queueDepthUpdate);

// Studio planner. Use the same service and timeline choices as the inquiry.
const service = inquiry.elements.service;
const kind = $("#kind"), when = $("#when");
kind.innerHTML = service.innerHTML;
kind.options[0].remove();
when.innerHTML = inquiry.elements.timing.innerHTML;
const prices = ["", ...[...kind.options].map(option=>{const item=studio.scope(option.value);return item.base?studio.usd(item.base)+(item.monthly?" / month":""):"";})];
const extras = ["Online booking","Payments","Customer login","Original photography","Custom animation","AI assistant"];
for (const item of extras) {
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  box.value = item;
  label.append(box,item);
  $("#extras").append(label);
}
function plan(){
  const price = prices[kind.selectedIndex+1];
  const additions = [...document.querySelectorAll("#extras input:checked")].map(x=>x.value);
  $("#total").textContent = price ? "From "+price : "Custom quote";
  $("#scope").textContent = [kind.value,...additions,when.value || "Timing open"].join(" · ");
}
function pick(n){
  kind.selectedIndex = n-1;
  plan();
}
const requested = Number(new URLSearchParams(location.search).get("service"));
pick(Number.isInteger(requested)&&requested>0&&requested<=kind.length?requested:1);
$("#estimate").onchange=plan;
$("#guideBtn").onclick=()=>$("#guide").showModal();
$("#choose").onclick=()=>$("#guide").close();
for(const [label,n,answer] of [
  ["Get more inquiries",1,"Start with a website. Bring an example of your best customer and the action they should take."],
  ["Simplify a workflow",2,"Choose a web app. Tell us which step takes your team the most time."],
  ["Launch a brand",3,"Start with identity design. Share what you want customers to remember."],
  ["Improve my site",4,"Choose website care. Include your current URL and the first issue to fix."],
  ["Plan a shoot",6,"Choose photography. Tell us where the images will appear."],
  ["Tell a story",7,"Choose video production. Bring a target length and a first idea for the opening shot."],
  ["Explore AI",8,"Start with a prototype. Pick one repeatable question to answer."],
  ["Create a soundtrack",9,"Choose music production. Share the mood and the length of the cut."]
]){
  const b=document.createElement("button");
  b.textContent=label;
  b.onclick=()=>{
    for(const option of $("#goals").children) option.setAttribute("aria-pressed",String(option===b));
    pick(n);
    $("#advice").textContent=answer+" "+$("#total").textContent+".";
  };
  $("#goals").append(b);
}

studio.planner();

// 2.1 / Sticky navigation and reading progress
(() => {
  const header = $("header");
  const nav = $("#nav");
  const destinations = [...nav.querySelectorAll("a")].map(link => [link,$(link.hash)]);
  let queued = false;
  function updatePosition(){
    queued = false;
    const range = document.documentElement.scrollHeight - innerHeight;
    header.style.setProperty("--read",range>0 ? Math.max(0,Math.min(1,scrollY/range)) : 0);
    header.classList.toggle("scrolled",scrollY>12);
    let active;
    for (const [link,target] of destinations) {
      if (target.getBoundingClientRect().top <= header.offsetHeight+65) active=link;
    }
    if ($("#contact").getBoundingClientRect().top <= header.offsetHeight+65) active=null;
    for (const [link] of destinations){
      if(link===active) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    }
  }
  function queue(){
    if(!queued){ queued=true; requestAnimationFrame(updatePosition); }
  }
  window.addEventListener("scroll",queue,{passive:true});
  window.addEventListener("resize",queue);
  new ResizeObserver(queue).observe(document.body);
  updatePosition();
  document.addEventListener("click",e=>{
    if(nav.classList.contains("open") && !header.contains(e.target)) toggleMenu(false);
  });
  header.addEventListener("focusout",e=>{
    if(e.relatedTarget && !header.contains(e.relatedTarget)) toggleMenu(false);
  });
  matchMedia("(max-width:1050px)").addEventListener("change",()=>toggleMenu(false));

  // Animate once on arrival. Content remains visible if scripts are unavailable.
  const observer = new IntersectionObserver(entries=>{
    for (const item of entries) if(item.isIntersecting){
      if(!motionPreference.matches) item.target.classList.add("arrive");
      observer.unobserve(item.target);
    }
  },{rootMargin:"0px 0px -4% 0px"});
  document.querySelectorAll(".service-card,.project,.process-row,.portrait-link,.founder-quote,.directory,#estimate .ticket,section:not(.hero) > h2").forEach(el=>observer.observe(el));

  const projects=[...document.querySelectorAll(".project")];
  const filters=[...document.querySelectorAll("[data-filter]")];
  const preview=$("#preview");
  const visible=()=>projects.filter(item=>!item.hidden);
  let current;
  $("#filters").hidden=false;
  for (const button of filters) button.onclick=()=>{
    for(const option of filters) option.setAttribute("aria-pressed",String(option===button));
    const category=button.dataset.filter;
    for(const item of projects) item.hidden=category!=="all" && item.dataset.kind!==category;
    const count=visible().length;
    $("#resultCount").textContent=String(count).padStart(2,"0")+" project"+(count===1?"":"s");
  };
  function show(item){
    current=item;
    $("#previewArt").replaceChildren(item.querySelector(".visual").cloneNode(true));
    $("#previewTitle").textContent=item.querySelector("h3").firstChild.textContent.trim();
    $("#previewTag").textContent=item.querySelector(".project-meta").textContent;
    $("#previewCopy").replaceChildren(item.querySelector("template").content.cloneNode(true));
    preview.querySelector(".browse").hidden=visible().length<2;
    if(!preview.open) preview.showModal();
    preview.scrollTop=0;
    const clip=preview.querySelector("video");
    if(clip){clip.controls=true;clip.muted=true;clip.play().catch(()=>{});}
  }
  preview.addEventListener("close",()=>$("#previewArt").replaceChildren());
  function step(direction){
    const items=visible();
    show(items[(items.indexOf(current)+direction+items.length)%items.length]);
  }
  $("#backProject").onclick=()=>step(-1);
  $("#nextProject").onclick=()=>step(1);
  preview.addEventListener("keydown",e=>{
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
      e.preventDefault();
      step(e.key==="ArrowRight"?1:-1);
    }
  });
  if(typeof preview.showModal==="function"){
    for(const item of projects){
      const button=item.querySelector(".peek");
      button.hidden=false;
      button.onclick=()=>show(item);
    }
    $(".portrait-link").onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      $("#portraitView").showModal();
    };
  }
})();




