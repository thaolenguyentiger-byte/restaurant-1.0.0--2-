/* ════════════════════════════════════════════════
   admin.js — DrinkDeliver
   Upload ảnh thẳng lên Cloudinary (unsigned),
   CRUD sản phẩm với Firestore.
   ════════════════════════════════════════════════ */

// ⚠️ THAY HAI DÒNG NÀY
const CLOUD_NAME    = "dfwmjkzka";      // VD: "dxyz123abc"
const UPLOAD_PRESET = "dfwmjkzka";   // unsigned preset trong Cloudinary

// ─── State ───────────────────────────────────────
let products   = [];   // cache local
let editingId  = null; // id đang sửa
let imageUrl   = "";   // url ảnh đã upload/nhập

// ─── Toast ───────────────────────────────────────
function showToast(msg, type = "success") {
  const box   = document.getElementById("toast");
  const inner = document.getElementById("toast-inner");
  const text  = document.getElementById("toast-msg");

  const icons = { success: "✅", error: "❌", warn: "⚠️", info: "ℹ️" };
  const cls   = { success: "alert-success", error: "alert-error", warn: "alert-warning", info: "alert-info" };

  inner.className = `alert shadow-lg text-sm font-medium alert-soft ${cls[type] || ""}`;
  text.textContent = (icons[type] || "") + "  " + msg;
  box.style.display = "block";
  clearTimeout(box._t);
  box._t = setTimeout(() => (box.style.display = "none"), 3500);
}

// ─── Confirm modal ───────────────────────────────
function openConfirm(title, body, onOk) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").textContent  = body;
  const btn = document.getElementById("modal-confirm-btn");
  btn.onclick = () => { document.getElementById("confirm-modal").close(); onOk(); };
  document.getElementById("confirm-modal").showModal();
}

// ─── Cloudinary upload ───────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  const fileInput = document.getElementById("product_image");
  if (!fileInput) return;

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file) uploadToCloudinary(file);
  });

  // Drag & drop on drop zone
  const zone = document.getElementById("drop-zone");
  if (zone) {
    zone.addEventListener("dragover",  e => { e.preventDefault(); zone.classList.add("border-primary"); });
    zone.addEventListener("dragleave", ()=> zone.classList.remove("border-primary"));
    zone.addEventListener("drop", e => {
      e.preventDefault();
      zone.classList.remove("border-primary");
      const f = e.dataTransfer.files[0];
      if (f) uploadToCloudinary(f);
    });
  }

  loadProducts();
});

async function uploadToCloudinary(file) {
  if (file.size > 5 * 1024 * 1024) { showToast("Ảnh quá 5MB!", "error"); return; }

  const progWrap = document.getElementById("upload-progress");
  const progBar  = document.getElementById("progress-bar");
  const progPct  = document.getElementById("progress-pct");
  const saveBtn  = document.getElementById("save-btn");

  progWrap.style.display = "block";
  progBar.value  = 0;
  progPct.textContent = "0%";
  saveBtn.disabled = true;

  const formData = new FormData();
  formData.append("file",           file);
  formData.append("upload_preset",  UPLOAD_PRESET);

  try {
    // Fake progress ticker
    let pct = 0;
    const ticker = setInterval(() => {
      pct = Math.min(pct + 5, 85);
      progBar.value = pct;
      progPct.textContent = pct + "%";
    }, 100);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData }
    );
    clearInterval(ticker);

    if (!res.ok) throw new Error("Upload thất bại — kiểm tra Cloud Name & Preset");
    const data = await res.json();

    progBar.value = 100;
    progPct.textContent = "100%";

    imageUrl = data.secure_url;
    document.getElementById("product_image_url").value = imageUrl;
    setPreview(imageUrl);
    showToast("Upload ảnh thành công!");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    setTimeout(() => { progWrap.style.display = "none"; progBar.value = 0; }, 700);
    saveBtn.disabled = false;
  }
}

// ─── Preview ─────────────────────────────────────
function setPreview(url) {
  const el = document.getElementById("img-preview");
  if (url) { el.src = url; el.classList.add("show"); }
  else      { el.src = ""; el.classList.remove("show"); }
}

function onUrlChange() {
  imageUrl = document.getElementById("product_image_url").value.trim();
  setPreview(imageUrl);
}

// ─── Load products from Firestore ────────────────
function loadProducts() {
  db.collection("products")
    .orderBy("createdAt", "desc")
    .onSnapshot(
      snap => {
        products = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderTable();
        updateStats();
      },
      err => {
        console.error(err);
        showToast("Lỗi tải sản phẩm: " + err.message, "error");
      }
    );
}

// ─── Stats ───────────────────────────────────────
function updateStats() {
  const active = products.filter(p => p.status !== "hidden").length;
  const el_a   = document.getElementById("stat-active");
  const el_h   = document.getElementById("stat-hidden");
  if (el_a) el_a.textContent = active;
  if (el_h) el_h.textContent = products.length - active;
}

// ─── Render table ────────────────────────────────
function renderTable() {
  const search  = (document.getElementById("search-input")?.value  || "").toLowerCase();
  const cat     = document.getElementById("filter-cat")?.value    || "";
  const status  = document.getElementById("filter-status")?.value || "";

  const filtered = products.filter(p => {
    const matchSearch = !search || (p.name || "").toLowerCase().includes(search);
    const matchCat    = !cat    || p.category === cat;
    const matchStatus = !status || (status === "hidden" ? p.status === "hidden" : p.status !== "hidden");
    return matchSearch && matchCat && matchStatus;
  });

  const countEl = document.getElementById("list-count");
  if (countEl) countEl.textContent = `${filtered.length} món`;

  const tbody = document.getElementById("product-list");
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center py-12 text-base-content/40">
          <div class="flex flex-col items-center gap-2">
            <span class="text-3xl">📭</span>
            <span class="text-sm">Không tìm thấy sản phẩm nào</span>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((p, i) => {
    const isActive  = p.status !== "hidden";
    const price     = Number(p.price || 0).toLocaleString("vi-VN");
    const isEditing = editingId === p.id;

    return `
      <tr class="${isEditing ? "bg-warning/10" : ""} hover">
        <td class="text-base-content/40 text-xs font-mono">${i + 1}</td>
        <td>
          ${p.imageUrl
            ? `<img src="${p.imageUrl}" alt="${p.name}" class="prod-thumb">`
            : `<div class="prod-thumb flex items-center justify-center text-xl bg-base-200">🥤</div>`}
        </td>
        <td>
          <div class="font-semibold text-sm">${p.name || "—"}</div>
          ${p.description ? `<div class="text-xs text-base-content/40 line-clamp-1 max-w-[180px]">${p.description}</div>` : ""}
        </td>
        <td>
          <span class="badge badge-soft badge-primary badge-xs">${p.category || "—"}</span>
        </td>
        <td class="font-semibold text-sm text-success">${price}đ</td>
        <td>
          <span class="badge badge-xs badge-soft ${isActive ? "badge-success" : "badge-error"}">
            ${isActive ? "Đang bán" : "Tạm ẩn"}
          </span>
        </td>
        <td>
          <div class="flex items-center justify-end gap-1 pr-2">
            <button class="btn btn-ghost btn-xs tooltip" data-tip="${isActive ? "Ẩn" : "Hiện"}"
              onclick="toggleStatus('${p.id}','${p.status}')">
              <span class="icon-[tabler--${isActive ? "eye-off" : "eye"}] size-3.5"></span>
            </button>
            <button class="btn btn-ghost btn-xs tooltip" data-tip="Chỉnh sửa"
              onclick="startEdit('${p.id}')">
              <span class="icon-[tabler--pencil] size-3.5 text-warning"></span>
            </button>
            <button class="btn btn-ghost btn-xs tooltip" data-tip="Xóa"
              onclick="confirmDelete('${p.id}', '${(p.name||"").replace(/'/g,"\\'")}')">
              <span class="icon-[tabler--trash] size-3.5 text-error"></span>
            </button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

// ─── Save (add or update) ────────────────────────
function saveProduct() {
  const name  = document.getElementById("product_name").value.trim();
  const price = parseInt(document.getElementById("product_price").value) || 0;

  if (!name)  { showToast("Nhập tên sản phẩm!", "warn");  return; }
  if (!price) { showToast("Nhập giá sản phẩm!", "warn"); return; }

  const data = {
    name,
    price,
    category:    document.getElementById("product_category").value,
    description: document.getElementById("product_desc").value.trim(),
    status:      document.getElementById("product_status").checked ? "active" : "hidden",
    imageUrl:    imageUrl || document.getElementById("product_image_url").value.trim()
  };

  const btn  = document.getElementById("save-btn");
  const text = document.getElementById("save-btn-text");
  btn.disabled  = true;
  text.textContent = "Đang lưu...";

  const done = () => { btn.disabled = false; text.textContent = editingId ? "Cập nhật" : "Lưu sản phẩm"; };

  if (editingId) {
    // Update
    db.collection("products").doc(editingId).update(data)
      .then(() => { showToast("Đã cập nhật sản phẩm!"); resetForm(); })
      .catch(err => { showToast(err.message, "error"); done(); });
  } else {
    // Add
    db.collection("products").add({
      ...data,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    })
      .then(() => { showToast("Đã thêm sản phẩm mới!"); resetForm(); })
      .catch(err => { showToast(err.message, "error"); done(); });
  }
}

// ─── Start edit ──────────────────────────────────
function startEdit(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;

  editingId = id;
  document.getElementById("editing-id").value            = id;
  document.getElementById("product_name").value          = p.name || "";
  document.getElementById("product_price").value         = p.price || "";
  document.getElementById("product_category").value      = p.category || "Trà";
  document.getElementById("product_desc").value          = p.description || "";
  document.getElementById("product_status").checked      = p.status !== "hidden";
  document.getElementById("status-label").textContent    = p.status !== "hidden" ? "Đang bán" : "Tạm ẩn";
  document.getElementById("product_image_url").value     = p.imageUrl || "";
  imageUrl = p.imageUrl || "";
  setPreview(imageUrl);

  // Update form UI
  document.getElementById("form-title").textContent        = "Chỉnh sửa sản phẩm";
  document.getElementById("form-mode-badge").textContent   = "Đang sửa";
  document.getElementById("form-mode-badge").className     = "badge badge-warning badge-soft text-xs font-semibold";
  document.getElementById("save-btn-text").textContent     = "Cập nhật";

  // Scroll to form on mobile
  document.querySelector(".lg\\:col-span-1")?.scrollIntoView({ behavior: "smooth", block: "start" });
  renderTable(); // highlight row
}

// ─── Reset form ──────────────────────────────────
function resetForm() {
  editingId = null;
  ["product_name", "product_desc", "product_image_url"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  const priceEl = document.getElementById("product_price");
  if (priceEl) priceEl.value = "";
  const catEl = document.getElementById("product_category");
  if (catEl) catEl.value = "Trà";
  const statusEl = document.getElementById("product_status");
  if (statusEl) statusEl.checked = true;
  document.getElementById("status-label").textContent = "Đang bán";

  imageUrl = "";
  setPreview("");

  const fi = document.getElementById("product_image");
  if (fi) fi.value = "";

  document.getElementById("form-title").textContent        = "Thêm sản phẩm mới";
  document.getElementById("form-mode-badge").textContent   = "Mới";
  document.getElementById("form-mode-badge").className     = "badge badge-success badge-soft text-xs font-semibold";
  document.getElementById("save-btn-text").textContent     = "Lưu sản phẩm";
  document.getElementById("save-btn").disabled             = false;

  renderTable();
}

// ─── Toggle status ───────────────────────────────
function toggleStatus(id, currentStatus) {
  const next = currentStatus === "hidden" ? "active" : "hidden";
  db.collection("products").doc(id).update({ status: next })
    .then(() => showToast(next === "active" ? "👁 Đã hiện sản phẩm" : "🙈 Đã ẩn sản phẩm"))
    .catch(err => showToast(err.message, "error"));
}

// ─── Delete ──────────────────────────────────────
function confirmDelete(id, name) {
  openConfirm(
    "Xóa sản phẩm",
    `Xóa "${name}"? Hành động không thể hoàn tác.`,
    () => deleteProduct(id)
  );
}

function deleteProduct(id) {
  db.collection("products").doc(id).delete()
    .then(() => {
      if (editingId === id) resetForm();
      showToast("Đã xóa sản phẩm!");
    })
    .catch(err => showToast(err.message, "error"));
}