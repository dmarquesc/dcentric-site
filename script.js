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

// 03 / Live ribbon sculpture. Each strand follows a closed polar curve.
// Presets control the folds, twist and color of the light.
const scenes = [
  {name:"Flux", folds:3, twist:2, hue:48},
  {name:"Orbit", folds:2, twist:3, hue:30},
  {name:"Pulse", folds:5, twist:1, hue:18}
];
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
let paused = motionPreference.matches;
let visible = false;
let scene = 0;
let phase = 0;
let frame = 0;
let last = 0;

function draw() {
  const {folds, twist, hue} = scenes[scene];
  const {sin, cos, PI} = Math;
  const size = canvas.width;
  // Use normalized coordinates so the shape scales with the viewport.
  ctx.setTransform(size, 0, 0, size, size/2, size/2);
  ctx.clearRect(-.5,-.5,1,1);
  ctx.globalCompositeOperation = "lighter";
  const light = ctx.createLinearGradient(-.33,-.25,.32,.3);
  ["#002396","#F8F8F3","hsl("+hue+" 95% 52%)","#1C1C1C","#FFD700"].forEach(
    (color,i) => light.addColorStop(i/4,color)
  );
  ctx.strokeStyle = light;
  for (let j=0; j<126; j++) {
    const v = j/125;
    ctx.beginPath();
    for (let k=0; k<=300; k++) {
      const t = k*2*PI/300;
      const wave = folds*t + phase;
      const angle = t + .48 + .14*sin(phase);
      const r = .263 + .066*sin(wave + v*2.9) + .085*(v-.5);
      const x = r*cos(angle) + .063*cos(twist*t + v*3.6 - phase);
      const y = r*sin(angle) + .067*sin(twist*t + v*3.6 - phase);
      ctx.lineTo(x,y);
    }
    ctx.closePath();
    ctx.globalAlpha = .24 + .5*Math.pow(cos(v*8),6);
    ctx.lineWidth = j%9 === 0 ? .0016 : .00082;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
// Limit drawing to 24 fps and stop scheduling frames off screen.
function animate(now) {
  if (now-last >= 1000/24) {
    phase += Math.min(80, now-last)*.00026;
    last = now;
    draw();
  }
  frame = requestAnimationFrame(animate);
}
function syncMotion() {
  cancelAnimationFrame(frame);
  $("#motion").textContent = paused ? "▶" : "Ⅱ";
  $("#motion").setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
  if (visible && !paused && !$("#film").open) frame = requestAnimationFrame(animate);
}
new ResizeObserver(() => {
  canvas.width = canvas.height = Math.min(1500, canvas.clientWidth*devicePixelRatio);
  draw();
}).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  syncMotion();
}).observe(canvas);
motionPreference.onchange = () => {
  paused = motionPreference.matches;
  syncMotion();
};
$("#motion").onclick = () => {
  paused = !paused;
  syncMotion();
};
function changeScene(direction) {
  scene = (scene + direction + scenes.length) % scenes.length;
  $("#scene").textContent = "0" + (scene+1) + " / " + scenes[scene].name;
  draw();
}
$("#prev").onclick = () => changeScene(-1);
$("#next").onclick = () => changeScene(1);

// 04 / Preselect the package visitors clicked. Option zero is the prompt.
const inquiry = $("#contact-form");
document.querySelectorAll(".card-link").forEach((link,index) => {
  link.onclick = () => inquiry.elements.service.selectedIndex = index+1;
});

// 05 / Use native POST after configuring Formspree. Until then, save a local brief.
const offline = inquiry.action.includes("YOUR_FORM_ID");
const submit = inquiry.querySelector("button");
submit.disabled = false;
submit.textContent = offline ? "Download brief ↓" : "Send inquiry ↗";
$(".consent").hidden = offline;
$(".consent").style.display = offline ? "none" : "flex";
inquiry.elements.consent.disabled = offline;
$("#form-message").textContent = offline
  ? "Online inquiries are offline. Download a text copy for your records. Nothing will be sent."
  : "We’ll use your details only to respond to your inquiry.";
inquiry.onsubmit = event => {
  if (!offline) return;
  event.preventDefault();
  const lines = Array.from(new FormData(inquiry), ([key,value]) => key + ": " + value);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([lines.join("\n")], {type:"text/plain"}));
  link.download = "DCENTRIC-brief.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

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
      syncStudio();
      cancelAnimationFrame(frame);
      // Native controls remain available if automatic playback is blocked.
      player.play().catch(() => player.focus());
    });
  });
  $("#film button").onclick = () => film.close();
  film.addEventListener("close", () => {
    player.pause();
    player.currentTime = 0;
    syncMotion();
  });
}

// 10 / Studio parallax. Share the MP4 URL with the full player and start
// downloading only when the section reaches the viewport.
const backgroundFilm = $("#studio-video");
const backdrop = $(".backdrop");
const studioToggle = $("#studio-motion");
let inView = false;
let still = motionPreference.matches;
let scrollFrame = 0;
backgroundFilm.muted = true;
studioToggle.hidden = false;

// Limit travel to 5% of the visible window. CSS supplies at least 6% overscan.
function positionFilm() {
  scrollFrame = 0;
  if (!inView || still || film.open || motionPreference.matches) return;
  const rect = backdrop.getBoundingClientRect();
  const progress = 1 - 2 * (rect.top + rect.height / 2) / (innerHeight + rect.height);
  const offset = Math.max(-1, Math.min(1, progress)) * rect.height * 0.05;
  backgroundFilm.style.setProperty("--drift", offset + "px");
}
function queuePosition() {
  if (inView && !still && !scrollFrame) scrollFrame = requestAnimationFrame(positionFilm);
}
function syncStudio() {
  studioToggle.textContent = still ? "Play background" : "Pause background";
  if (!inView || still || film.open || document.hidden) {
    backgroundFilm.pause();
    return;
  }
  if (!backgroundFilm.hasAttribute("src")) backgroundFilm.src = player.src;
  queuePosition();
  backgroundFilm.play().catch(error => {
    // Pausing a pending play request while scrolling away is normal.
    if (error.name === "AbortError") return;
    still = true;
    studioToggle.textContent = "Play background";
  });
}
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  syncStudio();
}).observe(backdrop);
studioToggle.onclick = () => {
  still = !still;
  syncStudio();
};
motionPreference.addEventListener("change", () => {
  still = motionPreference.matches;
  syncStudio();
});
film.addEventListener("close", syncStudio);
document.addEventListener("visibilitychange", syncStudio);
window.addEventListener("scroll", queuePosition, {passive:true});
window.addEventListener("resize", queuePosition);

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
