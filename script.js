/* ========================================================
   HOME MADE POS - SISTEM KASIR 9 RAGAM DIALOG IMK
   JavaScript Murni (Ringkas & Mudah Dijelaskan Semester 1)
   ======================================================== */

// --- 1. DATA AWAL & PENYIMPANAN LOCALSTORAGE ---
const INITIAL_PRODUCTS = [
  { code: "K001", name: "Kopi Susu Aren", category: "Minuman", price: 18000, stock: 25, image: "images/kopi-susu.jpg" },
  { code: "K002", name: "Espresso Blend", category: "Minuman", price: 15000, stock: 20, image: "images/espresso.jpg" },
  { code: "T001", name: "Teh Lemon Segar", category: "Minuman", price: 12000, stock: 15, image: "images/teh-lemon.jpg" },
  { code: "M001", name: "Croissant Butter", category: "Makanan", price: 20000, stock: 12, image: "images/croissant.jpg" },
  { code: "M002", name: "Roti Cokelat Lumer", category: "Makanan", price: 10000, stock: 18, image: "images/roti-cokelat.jpg" },
  { code: "A001", name: "Air Mineral Dingin", category: "Minuman", price: 5000, stock: 30, image: "images/air-mineral.jpg" }
];

let products = JSON.parse(localStorage.getItem("simplepos_products")) || INITIAL_PRODUCTS;
let transactions = JSON.parse(localStorage.getItem("simplepos_transactions")) || [];
let cart = [];
let activeCategory = "Semua";
let editingProductCode = null;

if (!localStorage.getItem("simplepos_products")) {
  localStorage.setItem("simplepos_products", JSON.stringify(products));
}

// Isi contoh transaksi 7 hari terakhir jika masih kosong (untuk grafik laporan)
if (transactions.length === 0) {
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const totalSim = 120000 + (6 - i) * 35000;
    transactions.push({
      id: "TRX-INIT-0" + (7 - i), date: d.toISOString().split("T")[0] + " 14:00",
      items: [{ code: "K001", name: "Kopi Susu Aren", qty: 3, price: 18000, subtotal: 54000 }],
      subtotal: totalSim, discountPercent: 0, discountAmount: 0, total: totalSim, method: "Tunai", cashReceived: totalSim, change: 0
    });
  }
  localStorage.setItem("simplepos_transactions", JSON.stringify(transactions));
}

// --- 2. FUNGSI BANTU UMUM (HELPERS) ---
function formatRupiah(angka) { return "Rp " + Number(angka || 0).toLocaleString("id-ID"); }

function escapeHtml(teks) {
  return String(teks || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function showStatus(msg, isError = false) {
  const el = document.getElementById("statusAlert");
  el.textContent = msg;
  el.classList.toggle("is-error", isError);
}

function handleErrorFoto(imgEl) {
  if (imgEl.src.endsWith(".jpg") && !imgEl.dataset.retry) { imgEl.dataset.retry = "1"; imgEl.src += ".jpg"; return; }
  imgEl.style.display = "none";
  imgEl.nextElementSibling.style.display = "flex";
}

function sinkronkanKeranjang() {
  cart = cart.filter(item => {
    const prod = products.find(p => p.code === item.code);
    if (!prod || prod.stock <= 0) return false;
    item.name = prod.name;
    item.price = prod.price;
    if (item.qty > prod.stock) item.qty = prod.stock;
    return true;
  });
  renderCart();
}

function simpanDanRenderProduk() {
  localStorage.setItem("simplepos_products", JSON.stringify(products));
  sinkronkanKeranjang();
  renderProductGrid();
  renderProductTable();
}

function simpanDanRenderTransaksi() {
  localStorage.setItem("simplepos_transactions", JSON.stringify(transactions));
  renderTransactionHistory();
  renderDashboard();
}

function getBestSellers(category = null) {
  const salesMap = { K001: 28, M001: 24, K002: 19, M002: 15, T001: 12, A001: 10 };
  transactions.forEach(t => (t.items || []).forEach(it => { if (it.code) salesMap[it.code] = (salesMap[it.code] || 0) + (it.qty || 1); }));
  let list = products.map(p => ({ ...p, soldCount: salesMap[p.code] || 5 }));
  if (category && category !== "Semua") list = list.filter(p => p.category.toLowerCase() === category.toLowerCase());
  return list.sort((a, b) => b.soldCount - a.soldCount);
}

// ========================================================
// [RAGAM DIALOG D: SISTEM MENU (SIDEBAR & KATEGORI)]
// ========================================================
function switchPage(pageId) {
  document.querySelectorAll(".menu-btn, .page-section").forEach(el => el.classList.remove("active"));
  document.querySelector(`.menu-btn[data-page='${pageId}']`)?.classList.add("active");
  document.getElementById(pageId)?.classList.add("active");

  if (pageId === "page-laporan") renderDashboard();
  if (pageId === "page-produk") renderProductTable();
  if (pageId === "page-riwayat") renderTransactionHistory();
}

document.querySelectorAll(".menu-btn").forEach(btn => btn.addEventListener("click", () => switchPage(btn.dataset.page)));
document.querySelectorAll(".chip").forEach(chip => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    activeCategory = chip.dataset.category;
    renderProductGrid();
  });
});

// ========================================================
// [RAGAM DIALOG H: MANIPULASI LANGSUNG (DRAG & DROP PRODUK)]
// ========================================================
const productGrid = document.getElementById("productGrid");
const cartDropZone = document.getElementById("cartDropZone");

function renderProductGrid(customList = null) {
  productGrid.innerHTML = "";
  const list = customList || products.filter(p => activeCategory === "Semua" || p.category === activeCategory);
  if (list.length === 0) {
    productGrid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:35px; color:var(--text-muted);">Menu tidak ditemukan.</div>`;
    return;
  }

  list.forEach(p => {
    const card = document.createElement("div");
    card.className = "product-card";
    card.setAttribute("draggable", p.stock > 0 ? "true" : "false");
    const imgName = p.image ? p.image.split("/").pop() : "foto.jpg";

    card.innerHTML = `
      <div class="product-img-wrapper">
        <img src="${escapeHtml(p.image || "")}" alt="${escapeHtml(p.name)}" class="product-img" onerror="handleErrorFoto(this)">
        <div class="product-img-placeholder" style="${p.image ? "display:none;" : "display:flex;"}">
          <svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
          <span>${escapeHtml(imgName)}</span>
        </div>
      </div>
      <div class="product-code">${escapeHtml(p.code)}</div>
      <div class="product-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
      <div class="product-price">${formatRupiah(p.price)}</div>
      <div class="product-stock ${p.stock <= 0 ? "out" : ""}">${p.stock > 0 ? "Stok: " + p.stock : "Habis"}</div>`;

    card.addEventListener("click", () => p.stock > 0 ? addToCart(p.code) : showStatus("Stok produk ini sedang habis!", true));
    card.addEventListener("dragstart", (e) => { card.classList.add("dragging"); e.dataTransfer.setData("text/plain", p.code); });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    productGrid.appendChild(card);
  });
}

cartDropZone.addEventListener("dragover", (e) => { e.preventDefault(); cartDropZone.classList.add("drag-over"); });
cartDropZone.addEventListener("dragleave", () => cartDropZone.classList.remove("drag-over"));
cartDropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  cartDropZone.classList.remove("drag-over");
  const code = e.dataTransfer.getData("text/plain");
  if (code && addToCart(code)) showStatus(`Manipulasi Langsung: Produk [${code}] berhasil diseret ke keranjang.`);
});

// ========================================================
// KERANJANG BELANJA & STEPPER (+ / -)
// ========================================================
const cartItemsContainer = document.getElementById("cartItemsContainer");
const subtotalText = document.getElementById("subtotalText");
const totalText = document.getElementById("totalText");
const discountInput = document.getElementById("discountInput");
const btnOpenPayment = document.getElementById("btnOpenPayment");

function addToCart(code, qty = 1) {
  if (!qty || qty <= 0) { showStatus("Jumlah pesanan harus minimal 1!", true); return false; }
  const prod = products.find(p => p.code.toUpperCase() === code.toUpperCase());
  if (!prod) { showStatus(`Produk [${code}] tidak ditemukan!`, true); return false; }

  const item = cart.find(i => i.code === prod.code);
  if ((item ? item.qty : 0) + qty > prod.stock) { showStatus(`Stok "${prod.name}" tersisa ${prod.stock}`, true); return false; }

  if (item) item.qty += qty;
  else cart.push({ code: prod.code, name: prod.name, price: prod.price, qty, image: prod.image });
  renderCart();
  showStatus(`Ditambahkan: ${qty}x ${prod.name}`);
  return true;
}

function updateCartQty(code, delta) {
  const item = cart.find(i => i.code.toUpperCase() === code.toUpperCase());
  if (!item) { showStatus(`Item [${code}] tidak ada di keranjang!`, true); return false; }

  const newQty = item.qty + delta;
  if (newQty <= 0) return removeFromCart(item.code);

  const prod = products.find(p => p.code === item.code);
  if (prod && newQty > prod.stock) { showStatus(`Stok tidak cukup! Maksimal ${prod.stock}`, true); return false; }

  item.qty = newQty;
  renderCart();
  if (delta < 0) showStatus(`Mengurangi item [${item.code}]`);
  return true;
}

function removeFromCart(code) {
  const target = code.toUpperCase();
  if (!cart.some(i => i.code.toUpperCase() === target)) { showStatus(`Item [${code}] tidak ada di keranjang!`, true); return false; }
  cart = cart.filter(i => i.code.toUpperCase() !== target);
  renderCart();
  showStatus("Item dihapus dari keranjang.");
  return true;
}

function emptyCart() {
  cart = [];
  discountInput.value = 0;
  renderCart();
  showStatus("Keranjang belanja telah dikosongkan (/void).");
}

document.getElementById("btnEmptyCart").addEventListener("click", () => { if (cart.length > 0) emptyCart(); });
discountInput.addEventListener("input", renderCart);

function calculateTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const disc = Math.min(100, Math.max(0, parseFloat(discountInput.value) || 0));
  const discountAmount = Math.round(subtotal * (disc / 100));
  return { subtotal, discPercent: disc, discountAmount, total: Math.max(0, subtotal - discountAmount) };
}

function renderCart() {
  if (cart.length === 0) {
    cartItemsContainer.innerHTML = `
      <div class="cart-empty-state">
        <div class="empty-icon-box"><svg class="svg-icon svg-icon-lg" viewBox="0 0 24 24"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg></div>
        <p>Keranjang kosong</p><small>Klik atau seret menu ke sini</small>
      </div>`;
    subtotalText.innerText = "Rp 0";
    totalText.innerText = "Rp 0";
    btnOpenPayment.disabled = true;
    return;
  }

  cartItemsContainer.innerHTML = "";
  cart.forEach(item => {
    const el = document.createElement("div");
    el.className = "cart-item";
    el.innerHTML = `
      <div class="cart-item-info">
        <div class="cart-item-name">${escapeHtml(item.name)}</div>
        <div class="cart-item-price">${formatRupiah(item.price)} &times; ${item.qty} = <b>${formatRupiah(item.price * item.qty)}</b></div>
      </div>
      <div class="cart-item-stepper">
        <button class="stepper-btn btn-kurang">-</button>
        <span class="cart-item-qty">${item.qty}</span>
        <button class="stepper-btn btn-tambah">+</button>
      </div>
      <button class="btn-remove-item" title="Hapus">
        <svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>`;
    el.querySelector(".btn-kurang").addEventListener("click", () => updateCartQty(item.code, -1));
    el.querySelector(".btn-tambah").addEventListener("click", () => updateCartQty(item.code, 1));
    el.querySelector(".btn-remove-item").addEventListener("click", () => removeFromCart(item.code));
    cartItemsContainer.appendChild(el);
  });

  const { subtotal, total } = calculateTotals();
  subtotalText.innerText = formatRupiah(subtotal);
  totalText.innerText = formatRupiah(total);
  btnOpenPayment.disabled = false;
}

// ========================================================
// [RAGAM DIALOG A: PERINTAH TUNGGAL (OMNIBOX)]
// ========================================================
const omnibox = document.getElementById("omnibox");

function executeCommand(input) {
  const cmd = input.trim();
  if (!cmd) return;
  const parts = cmd.split(" ");
  const aksi = parts[0].toLowerCase().replace("/", "");

  if (aksi === "tambah") {
    const qty = parts[2] !== undefined ? parseInt(parts[2]) : 1;
    parts[1] ? addToCart(parts[1], qty) : showStatus("Format: /tambah [kode] [jumlah]", true);
  } else if (aksi === "kurang") {
    const qty = parts[2] !== undefined ? parseInt(parts[2]) : 1;
    if (!parts[1]) showStatus("Format: /kurang [kode] [jumlah]", true);
    else if (!qty || qty <= 0) showStatus("Jumlah kurang minimal 1!", true);
    else updateCartQty(parts[1], -qty);
  } else if (aksi === "hapus") {
    parts[1] ? removeFromCart(parts[1]) : showStatus("Format: /hapus [kode]", true);
  } else if (aksi === "diskon") {
    const val = parseFloat(parts[1]);
    if (isNaN(val) || val < 0 || val > 100) showStatus("Nilai diskon 0-100 persen!", true);
    else { discountInput.value = val; renderCart(); showStatus(`Diskon diatur ke ${val}%`); }
  } else if (aksi === "void") {
    cart.length > 0 ? emptyCart() : showStatus("Keranjang sudah kosong.");
  } else if (aksi === "bayar") {
    cart.length > 0 ? openPaymentModal() : showStatus("Keranjang masih kosong!", true);
  } else if (aksi === "cari") {
    const kw = parts.slice(1).join(" ").toLowerCase();
    const found = products.filter(p => p.name.toLowerCase().includes(kw) || p.code.toLowerCase().includes(kw));
    renderProductGrid(found);
    showStatus(`Ditemukan ${found.length} menu cocok.`);
  } else if (aksi === "menu") {
    const hal = (parts[1] || "").toLowerCase();
    const valid = ["kasir", "produk", "riwayat", "laporan", "terminal"].find(h => hal.includes(h));
    valid ? switchPage("page-" + valid) : showStatus("Halaman tidak dikenal: kasir, produk, riwayat, laporan, terminal", true);
  } else if (aksi === "total") {
    showStatus(`Total belanja saat ini: ${formatRupiah(calculateTotals().total)}`);
  } else if (aksi === "bantuan" || aksi === "help") {
    showStatus("Perintah: /tambah [kd], /kurang [kd], /hapus [kd], /diskon [%], /void, /cari [teks], /menu [hal], /bayar");
  } else {
    showStatus(`Perintah "/${aksi}" tidak dikenal. Ketik /bantuan`, true);
  }
  omnibox.value = "";
}

document.getElementById("btnRunOmni").addEventListener("click", () => executeCommand(omnibox.value));
omnibox.addEventListener("keydown", (e) => { if (e.key === "Enter") executeCommand(omnibox.value); });

// ========================================================
// [RAGAM DIALOG C: ANTARMUKA BAHASA ALAMI (NLP SEARCH)]
// ========================================================
const nlpInput = document.getElementById("nlpSearchInput");

function ambilJumlah(teks) {
  const angka = teks.replace(/[^0-9]/g, "");
  return angka ? parseInt(angka) : 0;
}

function ambilHarga(teks) {
  if (teks.includes("sepuluh")) return 10000;
  if (teks.includes("dua puluh")) return 20000;
  if (teks.includes("lima belas")) return 15000;
  const n = ambilJumlah(teks);
  return !n ? 0 : (n < 1000 ? n * 1000 : n);
}

function cocokKataKunci(produk, kalimat) {
  const abaikan = ["cari", "tampilkan", "lihat", "menu", "yang", "harga", "harganya", "di", "atas", "bawah", "lebih", "kurang", "dari", "ribu", "rb", "rp"];
  const kataCari = kalimat.split(" ").filter(k => k.length > 2 && isNaN(k) && !abaikan.includes(k));
  if (kataCari.length === 0) return true;
  return kataCari.some(k => produk.name.toLowerCase().includes(k) || produk.category.toLowerCase().includes(k));
}

function processNaturalLanguage(text) {
  const q = text.toLowerCase().trim();
  if (!q) return renderProductGrid();

  // 1. Best Seller
  if (q.includes("best seller") || q.includes("terlaris") || q.includes("paling laku") || q.includes("favorit")) {
    let cat = null;
    if (q.includes("minuman")) cat = "Minuman";
    if (q.includes("makanan") || q.includes("roti")) cat = "Makanan";
    showStatus(`Bahasa Alami: Menampilkan menu ${cat ? cat + " " : ""}Best Seller!`);
    return renderProductGrid(getBestSellers(cat));
  }

  // 2. Tambah Pesanan ("tambah 2 kopi susu")
  if (q.includes("tambah") || q.includes("pesan") || q.includes("beli")) {
    const jml = ambilJumlah(q);
    const qty = jml > 0 && jml < 50 ? jml : 1;
    const found = products.find(p => q.includes(p.name.toLowerCase()) || q.includes(p.code.toLowerCase()) || p.name.toLowerCase().split(" ").some(w => w.length > 2 && q.includes(w)));
    if (found) {
      addToCart(found.code, qty);
      nlpInput.value = "";
      return showStatus(`Bahasa Alami: Menambah ${qty}x ${found.name}`);
    }
  }

  // 3. Hapus / Kosongkan Keranjang
  if (q.includes("hapus") || q.includes("keluarkan")) {
    const item = cart.find(i => q.includes(i.name.toLowerCase()) || q.includes(i.code.toLowerCase()));
    if (item) return removeFromCart(item.code);
  }
  if (q.includes("kosongkan") || q.includes("batalkan")) return emptyCart();

  // 4. Total & Bayar
  if (q.includes("total") || q.includes("berapa")) return showStatus(`Bahasa Alami: Total belanja keranjang ${formatRupiah(calculateTotals().total)}`);
  if (q.includes("bayar") || q.includes("checkout")) return cart.length > 0 ? openPaymentModal() : showStatus("Keranjang belanja masih kosong!", true);

  // 5. Urutan Harga
  if (q.includes("termurah") || q.includes("paling murah")) {
    showStatus("Bahasa Alami: Menampilkan dari yang termurah.");
    return renderProductGrid([...products].sort((a, b) => a.price - b.price));
  }
  if (q.includes("termahal") || q.includes("paling mahal")) {
    showStatus("Bahasa Alami: Menampilkan dari yang termahal.");
    return renderProductGrid([...products].sort((a, b) => b.price - a.price));
  }

  // 6. Filter Rentang Harga + Kata Kunci Menu
  const isAtas = q.includes("di atas") || q.includes("lebih dari") || q.includes(">");
  const isBawah = q.includes("di bawah") || q.includes("kurang dari") || q.includes("<");
  if (isAtas || isBawah) {
    const batas = ambilHarga(q);
    if (batas > 0) {
      const hasil = products.filter(p => (activeCategory === "Semua" || p.category === activeCategory) && (isAtas ? p.price >= batas : p.price <= batas) && cocokKataKunci(p, q));
      showStatus(`Bahasa Alami: Ditemukan ${hasil.length} menu (${isAtas ? ">=" : "<="} ${formatRupiah(batas)})`);
      return renderProductGrid(hasil);
    }
  }

  // 7. Pencarian Teks Biasa
  const hasil = products.filter(p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q));
  renderProductGrid(hasil);
  showStatus(`Menampilkan ${hasil.length} hasil untuk "${text}"`);
}

document.getElementById("btnNlpSearch").addEventListener("click", () => processNaturalLanguage(nlpInput.value));
nlpInput.addEventListener("keydown", (e) => { if (e.key === "Enter") processNaturalLanguage(nlpInput.value); });

// ========================================================
// [RAGAM DIALOG E: PENGISIAN FORMULIR (TAMBAH & EDIT MENU)]
// ========================================================
const productForm = document.getElementById("productForm");
const productTableBody = document.getElementById("productTableBody");
const btnSubmitLabel = document.getElementById("btnSubmitLabel");
const btnCancelEdit = document.getElementById("btnCancelEdit");
const formTitle = document.getElementById("formHeaderTitle");

function startEditProduct(code) {
  const p = products.find(i => i.code === code);
  if (!p) return;
  editingProductCode = code;
  document.getElementById("prodCode").value = p.code;
  document.getElementById("prodCode").disabled = true;
  document.getElementById("prodName").value = p.name;
  document.getElementById("prodCategory").value = p.category;
  document.getElementById("prodPrice").value = p.price;
  document.getElementById("prodStock").value = p.stock;
  document.getElementById("prodImage").value = p.image ? p.image.replace("images/", "") : "";

  btnSubmitLabel.innerText = "Simpan Perubahan";
  formTitle.innerText = `Edit Menu [${p.code}]`;
  btnCancelEdit.style.display = "inline-flex";
  document.querySelector(".form-container").scrollIntoView({ behavior: "smooth", block: "center" });
  showStatus(`Mode Edit Aktif: Mengubah data [${code}]`);
}

function cancelEditProduct() {
  editingProductCode = null;
  productForm.reset();
  document.getElementById("prodCode").disabled = false;
  btnSubmitLabel.innerText = "Simpan Produk";
  formTitle.innerText = "Master Data Produk";
  btnCancelEdit.style.display = "none";
}

btnCancelEdit.addEventListener("click", cancelEditProduct);
document.getElementById("btnResetForm").addEventListener("click", cancelEditProduct);

productForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const code = document.getElementById("prodCode").value.trim().toUpperCase();
  const name = document.getElementById("prodName").value.trim();
  const category = document.getElementById("prodCategory").value;
  const price = parseInt(document.getElementById("prodPrice").value);
  const stock = parseInt(document.getElementById("prodStock").value);
  let image = document.getElementById("prodImage").value.trim();
  if (image && !image.startsWith("images/")) image = "images/" + image;

  if (editingProductCode) {
    const idx = products.findIndex(p => p.code === editingProductCode);
    if (idx >= 0) products[idx] = { code: editingProductCode, name, category, price, stock, image: image || products[idx].image };
    showStatus(`Perubahan data [${editingProductCode}] berhasil disimpan.`);
    cancelEditProduct();
  } else {
    if (products.some(p => p.code === code)) return alert(`Kode barang "${code}" sudah ada!`);
    products.push({ code, name, category, price, stock, image: image || "images/default.jpg" });
    showStatus(`Produk baru [${code}] berhasil ditambahkan.`);
    productForm.reset();
  }
  simpanDanRenderProduk();
});

function renderProductTable() {
  productTableBody.innerHTML = "";
  products.forEach(p => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><img src="${escapeHtml(p.image || "")}" alt="${escapeHtml(p.code)}" class="table-thumb" onerror="handleErrorFoto(this)"><div class="table-thumb-empty" style="${p.image ? "display:none;" : "display:flex;"}">Foto</div></td>
      <td><b>${escapeHtml(p.code)}</b></td><td>${escapeHtml(p.name)}</td><td><span class="chip">${escapeHtml(p.category)}</span></td><td>${formatRupiah(p.price)}</td><td>${p.stock}</td>
      <td>
        <div class="table-actions-cell">
          <button class="btn-sm btn-secondary btn-edit-prod" title="Edit"><svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg><span>Edit</span></button>
          <button class="btn-sm btn-danger btn-del-prod" title="Hapus"><svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg><span>Hapus</span></button>
        </div>
      </td>`;
    tr.querySelector(".btn-edit-prod").addEventListener("click", () => startEditProduct(p.code));
    tr.querySelector(".btn-del-prod").addEventListener("click", () => deleteProduct(p.code));
    productTableBody.appendChild(tr);
  });
}

function deleteProduct(code) {
  if (!confirm(`Hapus produk [${code}]?`)) return;
  if (editingProductCode === code) cancelEditProduct();
  products = products.filter(p => p.code !== code);
  simpanDanRenderProduk();
  showStatus(`Produk [${code}] berhasil dihapus.`);
}

// ========================================================
// [RAGAM DIALOG G: SISTEM PENJENDELAAN (MODAL PEMBAYARAN & STRUK)]
// ========================================================
const paymentModal = document.getElementById("paymentModal");
const receiptModal = document.getElementById("receiptModal");
const cashReceived = document.getElementById("cashReceived");
const changeAmountText = document.getElementById("changeAmountText");
const cashInputArea = document.getElementById("cashInputArea");

function updateMetodeBayarUI() {
  const terpilih = document.querySelector("input[name='payMethod']:checked").value;
  document.querySelectorAll(".radio-card").forEach(c => c.classList.toggle("active", c.querySelector("input").checked));
  cashInputArea.style.display = terpilih === "QRIS" ? "none" : "block";
}

document.querySelectorAll("input[name='payMethod']").forEach(r => r.addEventListener("change", updateMetodeBayarUI));

function openPaymentModal() {
  document.getElementById("modalTotalPay").innerText = formatRupiah(calculateTotals().total);
  document.querySelector("input[name='payMethod'][value='Tunai']").checked = true;
  updateMetodeBayarUI();
  cashReceived.value = "";
  changeAmountText.innerText = "Rp 0";
  changeAmountText.style.color = "var(--accent)";
  paymentModal.classList.add("active");
  cashReceived.focus();
}

function closePaymentModal() { paymentModal.classList.remove("active"); }

document.getElementById("btnClosePayment").addEventListener("click", closePaymentModal);
document.getElementById("btnCancelPayment").addEventListener("click", closePaymentModal);
btnOpenPayment.addEventListener("click", openPaymentModal);
window.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePaymentModal(); receiptModal.classList.remove("active"); } });

cashReceived.addEventListener("input", () => {
  const sisa = (parseFloat(cashReceived.value) || 0) - calculateTotals().total;
  changeAmountText.innerText = sisa >= 0 ? formatRupiah(sisa) : `Kurang ${formatRupiah(Math.abs(sisa))}`;
  changeAmountText.style.color = sisa >= 0 ? "var(--accent)" : "var(--danger)";
});

document.getElementById("btnExactCash").addEventListener("click", () => {
  cashReceived.value = calculateTotals().total;
  cashReceived.dispatchEvent(new Event("input"));
});

document.querySelectorAll(".quick-cash-row .btn-chip[data-val]").forEach(btn => {
  btn.addEventListener("click", () => { cashReceived.value = btn.dataset.val; cashReceived.dispatchEvent(new Event("input")); });
});

document.getElementById("btnConfirmPayment").addEventListener("click", () => {
  if (cart.length === 0) return;
  const { subtotal, discPercent, discountAmount, total } = calculateTotals();
  const method = document.querySelector("input[name='payMethod']:checked").value;
  const bayar = method === "Tunai" ? (parseFloat(cashReceived.value) || 0) : total;
  if (method === "Tunai" && bayar < total) return alert("Uang tunai masih kurang!");

  cart.forEach(item => { const p = products.find(pr => pr.code === item.code); if (p) p.stock = Math.max(0, p.stock - item.qty); });

  const now = new Date();
  const trxId = "TRX-" + now.getTime().toString().slice(-6);
  const newTrx = {
    id: trxId, date: now.toLocaleDateString("id-ID") + " " + now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    items: [...cart], subtotal, discountPercent: discPercent, discountAmount, total, method, cashReceived: bayar, change: Math.max(0, bayar - total)
  };

  transactions.unshift(newTrx);
  closePaymentModal();
  openReceiptModal(newTrx);
  emptyCart();
  simpanDanRenderProduk();
  simpanDanRenderTransaksi();
  showStatus(`Transaksi ${trxId} berhasil disimpan!`);
});

function openReceiptModal(trx) {
  const listHtml = trx.items.map(it => `<div class="receipt-row"><span>${escapeHtml(it.name)} (${it.qty}x)</span><span>${formatRupiah(it.price * it.qty)}</span></div>`).join("");
  document.getElementById("receiptPrintArea").innerHTML = `
    <div class="receipt-ticket">
      <div class="receipt-header"><h3>HOME MADE</h3><p>Artisanal Cafe & Bakery</p><p>No: ${escapeHtml(trx.id)} | ${escapeHtml(trx.date)}</p></div>
      <div class="receipt-divider"></div>${listHtml}<div class="receipt-divider"></div>
      <div class="receipt-row"><span>Subtotal:</span><span>${formatRupiah(trx.subtotal)}</span></div>
      ${trx.discountPercent > 0 ? `<div class="receipt-row"><span>Diskon (${trx.discountPercent}%):</span><span>-${formatRupiah(trx.discountAmount)}</span></div>` : ""}
      <div class="receipt-row"><b>Total:</b><b>${formatRupiah(trx.total)}</b></div>
      <div class="receipt-row"><span>Metode:</span><span>${escapeHtml(trx.method)}</span></div>
      <div class="receipt-row"><span>Bayar:</span><span>${formatRupiah(trx.cashReceived)}</span></div>
      <div class="receipt-row"><span>Kembalian:</span><span>${formatRupiah(trx.change)}</span></div>
      <div class="receipt-divider"></div><p style="text-align:center; font-size:0.75rem; margin-top:8px;">Terima kasih atas pesanan Anda!</p>
    </div>`;
  receiptModal.classList.add("active");
}

document.getElementById("btnCloseReceipt").addEventListener("click", () => receiptModal.classList.remove("active"));
document.getElementById("btnNewTransaction").addEventListener("click", () => receiptModal.classList.remove("active"));
document.getElementById("btnPrintReceipt").addEventListener("click", () => window.print());

// ========================================================
// RIWAYAT TRANSAKSI & RESET DATA
// ========================================================
function renderTransactionHistory() {
  const tbody = document.getElementById("historyTableBody");
  tbody.innerHTML = "";
  if (transactions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:25px;">Belum ada riwayat transaksi tersimpan.</td></tr>`;
    return;
  }
  transactions.forEach(t => {
    const totalQty = t.items.reduce((sum, i) => sum + i.qty, 0);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><b>${escapeHtml(t.id)}</b></td><td>${escapeHtml(t.date)}</td><td>${totalQty} item</td><td><b>${formatRupiah(t.total)}</b></td><td><span class="chip">${escapeHtml(t.method)}</span></td>
      <td><button class="btn-sm btn-secondary btn-detail-trx"><svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg><span>Detail</span></button></td>`;
    tr.querySelector(".btn-detail-trx").addEventListener("click", () => viewReceiptDetail(t.id));
    tbody.appendChild(tr);
  });
}

function viewReceiptDetail(id) {
  const t = transactions.find(trx => trx.id === id);
  if (t) openReceiptModal(t);
}

function resetDataTransaksi(konfirmasiMsg, statusMsg) {
  if (!confirm(konfirmasiMsg)) return;
  transactions = [];
  simpanDanRenderTransaksi();
  showStatus(statusMsg);
}

document.getElementById("btnResetHistory").addEventListener("click", () => resetDataTransaksi("Kosongkan seluruh riwayat transaksi? Laporan omset akan kembali ke 0.", "Riwayat transaksi telah direset ke 0."));
document.getElementById("btnResetReports").addEventListener("click", () => resetDataTransaksi("Reset seluruh data laporan omset dan riwayat?", "Laporan penjualan berhasil direset ke 0."));

// ========================================================
// [RAGAM DIALOG I: ANTARMUKA BERBASIS INTERAKSI GRAFIS]
// ========================================================
const salesBarChart = document.getElementById("salesBarChart");
const chartXLabels = document.getElementById("chartXLabels");
const chartTooltip = document.getElementById("chartTooltip");

function renderDashboard() {
  const totalOmset = transactions.reduce((sum, t) => sum + t.total, 0);
  const totalItem = transactions.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.qty, 0), 0);
  document.getElementById("statTotalSales").innerText = formatRupiah(totalOmset);
  document.getElementById("statTotalTrx").innerText = `${transactions.length} Transaksi`;
  document.getElementById("statTotalItems").innerText = `${totalItem} Pcs`;

  const dayBuckets = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    dayBuckets[key] = { date: key, total: 0, count: 0 };
  }

  transactions.forEach(t => {
    const dPart = t.date.split(" ")[0];
    const dObj = new Date(dPart.includes("/") ? dPart.split("/").reverse().join("-") : dPart);
    if (!isNaN(dObj.getTime())) {
      const key = dObj.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
      if (dayBuckets[key]) { dayBuckets[key].total += t.total; dayBuckets[key].count += 1; }
    }
  });

  const chartData = Object.values(dayBuckets);
  const maxVal = Math.max(...chartData.map(d => d.total), 50000);
  salesBarChart.innerHTML = "";
  chartXLabels.innerHTML = "";

  chartData.forEach(item => {
    const wrapper = document.createElement("div");
    wrapper.className = "chart-bar-wrapper";
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${item.total === 0 ? 4 : Math.max(8, Math.round((item.total / maxVal) * 100))}%`;

    bar.addEventListener("mouseenter", (e) => {
      chartTooltip.innerHTML = `<strong>${item.date}</strong><br>Pendapatan: <b>${formatRupiah(item.total)}</b><br>Transaksi: ${item.count} order`;
      chartTooltip.style.display = "block";
      chartTooltip.style.left = (e.clientX + 14) + "px";
      chartTooltip.style.top = (e.clientY - 40) + "px";
    });
    bar.addEventListener("mousemove", (e) => { chartTooltip.style.left = (e.clientX + 14) + "px"; chartTooltip.style.top = (e.clientY - 40) + "px"; });
    bar.addEventListener("mouseleave", () => { chartTooltip.style.display = "none"; });

    wrapper.appendChild(bar);
    salesBarChart.appendChild(wrapper);
    const label = document.createElement("div");
    label.innerText = item.date;
    chartXLabels.appendChild(label);
  });
}

// ========================================================
// [RAGAM DIALOG B: BAHASA PEMROGRAMAN / BATCH SCRIPT RUNNER]
// ========================================================
const scriptEditor = document.getElementById("scriptEditor");
const scriptConsole = document.getElementById("scriptConsole");

function ambilArgumen(baris) {
  const awal = baris.indexOf("("), akhir = baris.lastIndexOf(")");
  if (awal === -1 || akhir === -1) return [];
  return baris.substring(awal + 1, akhir).split(",").map(s => s.trim().replace(/^["']|["']$/g, ""));
}

document.getElementById("btnRunScript").addEventListener("click", () => {
  const code = scriptEditor.value.trim();
  if (!code) return scriptConsole.innerText = "Error: Editor script masih kosong.";
  const logs = [];
  let sukses = 0;

  code.split("\n").forEach((line, index) => {
    const raw = line.trim();
    if (!raw || raw.startsWith("//")) return;
    const lower = raw.toLowerCase(), upper = raw.toUpperCase(), args = ambilArgumen(raw);

    if (lower.startsWith("cari ") || lower.startsWith("tambah ") || lower.startsWith("pesan ") || lower.startsWith("harga ")) {
      if (lower.includes("best seller") || lower.includes("terlaris")) {
        let cat = null;
        if (lower.includes("minuman")) cat = "Minuman";
        if (lower.includes("makanan")) cat = "Makanan";
        const topText = getBestSellers(cat).slice(0, 3).map((p, i) => `   ${i + 1}. [${p.code}] ${p.name} - Terjual: ${p.soldCount} pcs (${formatRupiah(p.price)})`).join("\n");
        logs.push(`[Line ${index + 1}] HASIL PENCARIAN BEST SELLER:\n-> Format resmi query: GET_BEST_SELLER("${cat || "Semua"}");\n-> Menu Terlaris ${cat ? "(" + cat + ")" : ""}:\n${topText}`);
        sukses++;
        return;
      }
      logs.push(`[Line ${index + 1}] INFO PENTING (IMK):\n-> "${raw}" adalah Ragam Dialog (c) Bahasa Alami (silakan gunakan di halaman Kasir).\n-> Untuk Ragam Dialog (b) Bahasa Pemrograman, gunakan query formal:\n   • GET_BEST_SELLER("Minuman");\n   • SET_PRICE("K001", 20000);\n   • ADD_STOCK("K001", 10);\n   • SEARCH("kopi", ">", 10000);`);
      return;
    }

    if (upper.startsWith("SET_PRICE") || upper.startsWith("ADD_STOCK")) {
      const prod = products.find(p => p.code === (args[0] || "").toUpperCase());
      if (!prod || !args[1]) { logs.push(`[Line ${index + 1}] FAILED: Kode barang tidak ditemukan.`); return; }
      if (upper.startsWith("SET_PRICE")) { prod.price = parseInt(args[1]); logs.push(`[Line ${index + 1}] SUCCESS: Harga [${prod.code}] diubah -> ${formatRupiah(prod.price)}`); }
      else { prod.stock += parseInt(args[1]); logs.push(`[Line ${index + 1}] SUCCESS: Stok [${prod.code}] bertambah ${args[1]} (Total: ${prod.stock})`); }
      sukses++;
    } else if (upper.startsWith("ADD_PRODUCT")) {
      if (args.length < 5) { logs.push(`[Line ${index + 1}] FAILED: Parameter ADD_PRODUCT kurang lengkap.`); return; }
      const newP = { code: args[0].toUpperCase(), name: args[1], category: args[2], price: parseInt(args[3]), stock: parseInt(args[4]), image: args[5] ? "images/" + args[5] : "images/default.jpg" };
      const idx = products.findIndex(p => p.code === newP.code);
      if (idx >= 0) products[idx] = newP; else products.push(newP);
      logs.push(`[Line ${index + 1}] SUCCESS: Produk [${newP.code}] ${newP.name} berhasil disimpan.`);
      sukses++;
    } else if (upper.startsWith("DELETE_PRODUCT")) {
      const pCode = (args[0] || "").toUpperCase(), lenAwal = products.length;
      products = products.filter(p => p.code !== pCode);
      if (products.length < lenAwal) { logs.push(`[Line ${index + 1}] SUCCESS: Produk [${pCode}] dihapus.`); sukses++; }
      else logs.push(`[Line ${index + 1}] FAILED: Produk [${pCode}] tidak ada.`);
    } else if (upper.startsWith("SEARCH")) {
      const kw = (args[0] || "").toLowerCase(), op = args[1], limit = parseInt(args[2]) || 0;
      const found = products.filter(p => {
        const cocokNama = !kw || p.name.toLowerCase().includes(kw) || p.code.toLowerCase().includes(kw);
        if (!cocokNama) return false;
        if (op === ">") return p.price > limit;
        if (op === "<") return p.price < limit;
        if (op === "=") return p.price === limit;
        return true;
      });
      logs.push(`[Line ${index + 1}] HASIL SEARCH: Ditemukan ${found.length} menu cocok:\n${found.map(p => `• [${p.code}] ${p.name} - ${formatRupiah(p.price)}`).join("\n") || "(Tidak ada)"}`);
      sukses++;
    } else if (upper.startsWith("GET_BEST_SELLER")) {
      const cat = args[0] || null;
      const textTop = getBestSellers(cat).slice(0, 5).map((p, i) => `   ${i + 1}. [${p.code}] ${p.name} (${p.category}) - Terjual: ${p.soldCount} pcs (${formatRupiah(p.price)})`).join("\n");
      logs.push(`[Line ${index + 1}] HASIL QUERY GET_BEST_SELLER(${cat ? '"' + cat + '"' : ""}):\n${textTop}`);
      sukses++;
    } else {
      logs.push(`[Line ${index + 1}] SYNTAX ERROR: Format instruksi tidak dikenal -> "${raw}"`);
    }
  });

  if (sukses > 0) simpanDanRenderProduk();
  logs.push(`\n--- Selesai: ${sukses} instruksi berhasil diproses ---`);
  scriptConsole.innerText = logs.join("\n");
  showStatus(`Batch Script: ${sukses} instruksi diproses.`);
});

// Export & Import JSON
document.getElementById("btnExportData").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(products, null, 2));
  a.download = "homemade_products_backup.json";
  a.click();
  showStatus("Data berhasil diekspor ke file JSON!");
});

document.getElementById("importFileInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!Array.isArray(data)) return alert("Format JSON salah: Harus berupa Array data produk!");
      products = data.filter(p => p && p.code && p.name && !isNaN(Number(p.price))).map(p => ({
        code: String(p.code).toUpperCase(),
        name: String(p.name),
        category: String(p.category || "Minuman"),
        price: Math.max(0, parseInt(p.price) || 0),
        stock: Math.max(0, parseInt(p.stock) || 0),
        image: typeof p.image === "string" && p.image.startsWith("images/") ? p.image : "images/default.jpg"
      }));
      simpanDanRenderProduk();
      scriptConsole.innerText = `SUCCESS: Berhasil mengimpor ${products.length} data menu!`;
      showStatus(`Import Berhasil: ${products.length} menu dimuat.`);
    } catch (err) { alert("Gagal membaca file: " + err.message); }
  };
  reader.readAsText(file);
});

// Inisialisasi awal saat halaman dibuka
renderProductGrid();
renderCart();
