// =============================================
//  auth-ui.js
//  Shared script: render a "Đăng nhập" button when the
//  visitor is signed out, or a Google-style avatar
//  dropdown with "Đăng xuất" when signed in.
//
//  Markup contract: any page that wants the auth UI
//  must contain an element with id="authSlot".
// =============================================
import { auth } from "./firebase-config.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>
       <circle cx='20' cy='20' r='20' fill='#e5e7eb'/>
       <circle cx='20' cy='16' r='7' fill='#9ca3af'/>
       <path d='M6 34c2.5-6.5 8-10 14-10s11.5 3.5 14 10' fill='#9ca3af'/>
     </svg>`
  );

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function renderLoggedOut(slot) {
  // Match the size of the sibling cart button: small on mobile, regular on desktop
  const sizeClass = slot.dataset.authSize === "sm" ? "btn-sm" : "";
  slot.innerHTML = `
    <a href="LogIn.html"
       class="btn btn-primary ${sizeClass} justify-center text-center"
       aria-label="Đăng nhập">Đăng nhập</a>
  `;
}

function renderLoggedIn(slot, user) {
  const photo = user.photoURL || DEFAULT_AVATAR;
  const name = escapeHtml(user.displayName || user.email || "Tài khoản");
  const email = escapeHtml(user.email || "");
  const sizeClass = slot.dataset.authSize === "sm" ? "auth-avatar-btn--sm" : "";

  // Use a native <details> element so we don't depend on FlyonUI's JS being
  // initialised before this script runs.
  slot.innerHTML = `
    <details class="auth-menu">
      <summary class="auth-avatar-btn ${sizeClass}" aria-label="Tài khoản người dùng">
        <img class="auth-avatar" src="${escapeHtml(photo)}" alt="${name}"
             referrerpolicy="no-referrer"
             onerror="this.onerror=null;this.src='${DEFAULT_AVATAR}';" />
      </summary>
        <div class="auth-dropdown" role="menu">
          <div class="auth-dropdown-header">
            <img class="auth-avatar auth-avatar-sm" src="${escapeHtml(photo)}" alt=""
                referrerpolicy="no-referrer"
                onerror="this.onerror=null;this.src='${DEFAULT_AVATAR}';" />
            <div class="auth-dropdown-info">
              <div class="auth-dropdown-name">${name}</div>
              ${email ? `<div class="auth-dropdown-email">${email}</div>` : ""}
            </div>
          </div>
          <button type="button" class="auth-dropdown-item" id="authLogoutBtn" role="menuitem">
            <span class="icon-[tabler--logout] size-4"></span>
            <span>Đăng xuất</span>
          </button>
          <a href="admin.html" class="auth-dropdown-item" style="text-decoration:none;color:inherit;">
  <span></span>
  <span>        Trang Admin</span>
</a>
<hr style="border:none;border-top:1px solid rgba(0,0,0,0.06);margin:4px 0">
<button class="auth-dropdown-item" onclick="signOut()">

        </div>
      </details>
  `;

  const details = slot.querySelector("details.auth-menu");
  const logoutBtn = slot.querySelector("#authLogoutBtn");

  // Close the dropdown when clicking outside
  const onDocClick = (ev) => {
    if (!details.contains(ev.target)) details.removeAttribute("open");
  };
  document.addEventListener("click", onDocClick);

  logoutBtn.addEventListener("click", async () => {
    logoutBtn.disabled = true;
    try {
      await signOut(auth);
      // Stay on the same page after logout — the listener below will swap
      // the UI back to "Đăng nhập".
    } catch (err) {
      alert("Đăng xuất thất bại: " + err.message);
      logoutBtn.disabled = false;
    }
  });
}

function paint(user) {
  const slots = document.querySelectorAll("#authSlot, [data-auth-slot]");
  slots.forEach(slot => {
    if (user) {
      renderLoggedIn(slot, user);
    } else {
      renderLoggedOut(slot);
    }
  });

  // Show/hide elements that require authentication (e.g. cart buttons).
  // Use the `hidden` attribute so it cooperates with the markup default.
  document.querySelectorAll("[data-auth-only]").forEach(el => {
    if (user) el.removeAttribute("hidden");
    else el.setAttribute("hidden", "");
  });
}

// Render an immediate "logged out" placeholder so the navbar isn't empty
// while Firebase resolves the auth state.
document.addEventListener("DOMContentLoaded", () => paint(null));

onAuthStateChanged(auth, user => paint(user));
