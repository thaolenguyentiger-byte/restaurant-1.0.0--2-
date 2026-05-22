// =============================================
//  app.js  –  Main application logic
//  Handles: auth guard, profile CRUD
// =============================================
import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

import {
  doc, getDoc, setDoc, updateDoc, deleteDoc,
  collection, addDoc, getDocs, query, orderBy
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ── Auth state ──────────────────────────────
// We do NOT force a redirect to LogIn.html when the visitor is signed out —
// the site should be browseable anonymously. The shared auth-ui.js handles
// rendering the login button vs. the user dropdown in the navbar.
let currentUser = null;

onAuthStateChanged(auth, user => {
  if (!user) {
    currentUser = null;
    return;
  }
  currentUser = user;
  if (document.getElementById("heroView")) loadProfile();
  if (document.getElementById("projectGrid")) loadProjects();
});

// ── Sign out (legacy buttons; kept for pages that still use them) ──
async function handleSignOut(e) {
  if (e) e.preventDefault();
  try {
    await signOut(auth);
  } catch (err) {
    alert("Đăng xuất thất bại: " + err.message);
  }
}
const navSignOutBtn = document.getElementById("navSignOut");
if (navSignOutBtn) navSignOutBtn.addEventListener("click", handleSignOut);
const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) logoutBtn.addEventListener("click", handleSignOut);

// =============================================
//  PROFILE
// =============================================
const heroView   = document.getElementById("heroView");
const heroEdit   = document.getElementById("heroEdit");

async function loadProfile() {
  const profileRef = doc(db, "profiles", currentUser.uid);
  const snap = await getDoc(profileRef);
  const data = snap.exists() ? snap.data() : {};

  // First-time login: seed Firestore with Google profile photo so it persists
  if (!data.avatarUrl && currentUser.photoURL) {
    data.avatarUrl = currentUser.photoURL;
    await setDoc(profileRef, data, { merge: true });
  }

  // Populate view
  setText("viewName",     data.name     || currentUser.displayName || "Your Name");
  setText("viewTitle",    data.title    || "Your Title");
  setText("viewBio",      data.bio      || "Click Edit to add a short bio about yourself.");
  setContact("viewBirthday", formatBirthday(data.birthday));
  setContact("viewPhone",    data.phone);
  setContact("viewEmail",    data.email || currentUser.email);
  setContact("viewAddress",  data.address);

  // Avatar
  const DEFAULT_AVATAR = "avatar-default.svg";
  const avatarImg = document.getElementById("avatarImg");
  avatarImg.src = data.avatarUrl || DEFAULT_AVATAR;
  avatarImg.onerror = () => { avatarImg.src = DEFAULT_AVATAR; };

  // Pre-fill edit inputs
  setVal("inputName",     data.name     || currentUser.displayName || "");
  setVal("inputTitle",    data.title    || "");
  setVal("inputBio",      data.bio      || "");
  setVal("inputBirthday", data.birthday || "");
  setVal("inputPhone",    data.phone    || "");
  setVal("inputEmail",    data.email    || currentUser.email || "");
  setVal("inputAddress",  data.address  || "");
}

// Edit / Cancel / Save
document.getElementById("editProfileBtn").addEventListener("click", () => {
  heroView.classList.add("hidden");
  heroEdit.classList.remove("hidden");
});

document.getElementById("cancelProfileBtn").addEventListener("click", () => {
  heroEdit.classList.add("hidden");
  heroView.classList.remove("hidden");
  hideMsg("profileSaveMsg");
});

document.getElementById("saveProfileBtn").addEventListener("click", async () => {
  const btn = document.getElementById("saveProfileBtn");
  btn.disabled = true;
  btn.textContent = "Saving…";

  const data = {
    name:     getVal("inputName"),
    title:    getVal("inputTitle"),
    bio:      getVal("inputBio"),
    birthday: getVal("inputBirthday"),
    phone:    getVal("inputPhone"),
    email:    getVal("inputEmail"),
    address:  getVal("inputAddress"),
    updatedAt: new Date().toISOString()
  };

  try {
    // Preserve existing avatar
    const snap = await getDoc(doc(db, "profiles", currentUser.uid));
    if (snap.exists() && snap.data().avatarUrl) {
      data.avatarUrl = snap.data().avatarUrl;
    }
    await setDoc(doc(db, "profiles", currentUser.uid), data);
    showMsg("profileSaveMsg", "✓ Profile saved!", "ok");
    loadProfile();
    setTimeout(() => {
      heroEdit.classList.add("hidden");
      heroView.classList.remove("hidden");
      hideMsg("profileSaveMsg");
    }, 1200);
  } catch (err) {
    showMsg("profileSaveMsg", "Error: " + err.message, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Save";
  }
});

// ── Avatar upload (resize → base64 → Firestore, no Storage needed) ──
document.getElementById("avatarInput").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;

  const spinner = document.getElementById("avatarSpinner");
  spinner.classList.remove("hidden");

  try {
    const dataUrl = await resizeImageToDataUrl(file, 400, 0.85);

    // Save base64 string directly to Firestore
    const profileRef  = doc(db, "profiles", currentUser.uid);
    const existing    = await getDoc(profileRef);
    const profileData = existing.exists() ? existing.data() : {};
    await setDoc(profileRef, { ...profileData, avatarUrl: dataUrl });

    document.getElementById("avatarImg").src = dataUrl;
  } catch (err) {
    alert("Avatar upload failed: " + err.message);
  } finally {
    spinner.classList.add("hidden");
    e.target.value = "";
  }
});

// Resize image client-side using canvas, return JPEG data URL
function resizeImageToDataUrl(file, maxSize, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Cannot read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image"));
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round(height * maxSize / width);
          width  = maxSize;
        } else if (height > maxSize) {
          width  = Math.round(width * maxSize / height);
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// =============================================
//  PROJECTS
// =============================================
const projectsCol = () => collection(db, "users", currentUser.uid, "projects");

async function loadProjects() {
  const snap = await getDocs(query(projectsCol(), orderBy("createdAt", "desc")));
  const projects = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderProjects(projects);
}

function renderProjects(projects) {
  const grid = document.getElementById("projectGrid");
  grid.innerHTML = "";

  if (projects.length === 0) {
    grid.innerHTML = `<p class="no-projects">No projects yet. Add your first one!</p>`;
    return;
  }

  projects.forEach(proj => {
    const card = document.createElement("div");
    card.className = "project-card";
    card.innerHTML = `
      <img src="${proj.imageUrl || 'avatar-default.svg'}" alt="${escapeHtml(proj.name)}" loading="lazy" title="Click to change image" />
      <div class="project-card-body">
        <div class="project-card-name">${escapeHtml(proj.name)}</div>
        <button class="project-delete-btn" title="Delete project">✕</button>
      </div>
    `;

    // Change image directly by clicking it
    card.querySelector("img").addEventListener("click", () => changeProjectImage(proj.id, card));

    // Delete
    card.querySelector(".project-delete-btn").addEventListener("click", async e => {
      e.stopPropagation();
      if (!confirm(`Delete "${proj.name}"?`)) return;
      try {
        await deleteDoc(doc(db, "users", currentUser.uid, "projects", proj.id));
        loadProjects();
      } catch (err) {
        alert("Delete failed: " + err.message);
      }
    });

    grid.appendChild(card);
  });
}

async function changeProjectImage(projectId, card) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file, 800, 0.85);
      await updateDoc(doc(db, "users", currentUser.uid, "projects", projectId), { imageUrl: dataUrl });
      card.querySelector("img").src = dataUrl;
    } catch (err) {
      alert("Update image failed: " + err.message);
    }
  };
  input.click();
}

// ── Add project modal ────────────────────────
const projectModal = document.getElementById("projectModal");

document.getElementById("addProjectBtn").addEventListener("click", () => {
  projectModal.classList.remove("hidden");
});
document.getElementById("cancelProjectBtn").addEventListener("click", closeProjectModal);

function closeProjectModal() {
  projectModal.classList.add("hidden");
  document.getElementById("projName").value = "";
  document.getElementById("projImageInput").value = "";
  hideMsg("projSaveMsg");
}

document.getElementById("saveProjectBtn").addEventListener("click", async () => {
  const name = document.getElementById("projName").value.trim();
  const file = document.getElementById("projImageInput").files[0];

  if (!name) { showMsg("projSaveMsg", "Please enter a project name.", "err"); return; }

  const btn = document.getElementById("saveProjectBtn");
  btn.disabled = true;
  btn.textContent = "Saving…";

  try {
    let imageUrl = "";
    if (file) imageUrl = await resizeImageToDataUrl(file, 800, 0.85);

    await addDoc(projectsCol(), {
      name,
      imageUrl,
      createdAt: new Date().toISOString()
    });

    showMsg("projSaveMsg", "✓ Project added!", "ok");
    await loadProjects();
    setTimeout(closeProjectModal, 800);
  } catch (err) {
    showMsg("projSaveMsg", "Error: " + err.message, "err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Project";
  }
});

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// =============================================
//  HELPERS
// =============================================
function formatBirthday(value) {
  if (!value) return "";
  // Expect YYYY-MM-DD; render as "31 December, 1992"
  const d = new Date(value);
  if (isNaN(d.getTime())) return value; // legacy free-text values
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value || "–";
}

function setContact(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.querySelector(".c-text").textContent = value || "–";
}

function setVal(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = value || "";
}

function getVal(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : "";
}

function showMsg(id, text, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `save-msg ${type}`;
  el.classList.remove("hidden");
}

function hideMsg(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.add("hidden"); el.textContent = ""; }
}
