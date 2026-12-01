/* ========================================================
   HOME MADE POS - SISTEM KASIR 9 RAGAM DIALOG IMK
   JavaScript Sederhana & Ringkas (Mudah Dipahami Semester 1)
   ======================================================== */

// --- 1. DATA AWAL & PENYIMPANAN LOCALSTORAGE ---
const KEY_PRODUCTS = "simplepos_products";
const KEY_TRANSACTIONS = "simplepos_transactions";

const INITIAL_PRODUCTS = [
  { code: "K001", name: "Kopi Susu Aren", category: "Minuman", price: 18000, stock: 25, image: "images/kopi-susu.jpg" },
  { code: "K002", name: "Espresso Blend", category: "Minuman", price: 15000, stock: 20, image: "images/espresso.jpg" },
  { code: "T001", name: "Teh Lemon Segar", category: "Minuman", price: 12000, stock: 15, image: "images/teh-lemon.jpg" },
  { code: "M001", name: "Croissant Butter", category: "Makanan", price: 20000, stock: 12, image: "images/croissant.jpg" },
  { code: "M002", name: "Roti Cokelat Lumer", category: "Makanan", price: 10000, stock: 18, image: "images/roti-cokelat.jpg" },
  { code: "A001", name: "Air Mineral Dingin", category: "Minuman", price: 5000, stock: 30, image: "images/air-mineral.jpg" }
];

function simpanKeBrowser(kunci, data) { localStorage.setItem(kunci, JSON.stringify(data)); }

const dataTersimpan = localStorage.getItem(KEY_PRODUCTS);
const dataTransaksi = localStorage.getItem(KEY_TRANSACTIONS);
let products = dataTersimpan ? JSON.parse(dataTersimpan) : INITIAL_PRODUCTS;
let transactions = (dataTransaksi && JSON.parse(dataTransaksi)) || [];
let cart = [];
let activeCategory = "Semua";
let editingProductCode = null;

if (!dataTersimpan) simpanKeBrowser(KEY_PRODUCTS, products);

// Isi contoh transaksi 7 hari terakhir hanya saat pertama kali dibuka
if (!dataTransaksi) {
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const totalSim = 120000 + (6 - i) * 35000;
    transactions.push({
      id: "TRX-INIT-0" + (7 - i),
      date: d.toISOString().split("T")[0] + " 14:00",
      items: [{ code: "K001", name: "Kopi Susu Aren", qty: 3, price: 18000, subtotal: 54000 }],
      subtotal: totalSim, discountPercent: 0, discountAmount: 0,
      total: totalSim, method: "Tunai", cashReceived: totalSim, change: 0
    });
  }
  simpanKeBrowser(KEY_TRANSACTIONS, transactions);
}

// --- 2. FUNGSI BANTU UMUM ---
const rupiahFormatter = new Intl.NumberFormat("id-ID");
const shortDateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });

function ambilId(id) { return document.getElementById(id); }
function formatRupiah(angka) { return "Rp " + rupiahFormatter.format(Number(angka || 0)); }

function escapeHtml(teks) {
  return String(teks || "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function svgIcon(id, sizeClass) {
  const kelas = sizeClass ? "svg-icon " + sizeClass : "svg-icon";
  return `<svg class="${kelas}" viewBox="0 0 24 24"><use href="#${id}"></use></svg>`;
}

function findByCode(daftar, kode) {
  const target = String(kode || "").toUpperCase();
  return daftar.find(item => item.code.toUpperCase() === target);
}

function matchesProductQuery(produk, kataKunci) {
  const q = (kataKunci || "").toLowerCase();
  return !q || produk.name.toLowerCase().includes(q) || produk.code.toLowerCase().includes(q);
}

function showStatus(pesan, isError) {
  const kotakStatus = ambilId("statusAlert");
  kotakStatus.textContent = pesan;
  kotakStatus.classList.toggle("is-error", Boolean(isError));
}

function handleErrorFoto(imgEl) {
  if (imgEl.src.endsWith(".jpg") && !imgEl.dataset.retry) {
    imgEl.dataset.retry = "1";
    imgEl.src += ".jpg";
    return;
  }
  imgEl.style.display = "none";
  imgEl.nextElementSibling.style.display = "flex";
}

function renderProductMedia(produk, imgClass, emptyClass, emptyHtml, altText) {
  if (!produk.image) return `<div class="${emptyClass}" style="display:flex;">${emptyHtml}</div>`;
  const alt = escapeHtml(altText || produk.name);
  return `<img src="${escapeHtml(produk.image)}" alt="${alt}" class="${imgClass}" onerror="handleErrorFoto(this)"><div class="${emptyClass}" style="display:none;">${emptyHtml}</div>`;
}

function sinkronkanKeranjang() {
  cart = cart.filter(item => {
    const prod = findByCode(products, item.code);
    if (!prod || prod.stock <= 0) return false;
    item.name = prod.name;
    item.price = prod.price;
    item.qty = Math.min(item.qty, prod.stock);
    return true;
  });
  renderCart();
}

function simpanDanRenderProduk() {
  simpanKeBrowser(KEY_PRODUCTS, products);
  sinkronkanKeranjang();
  renderProductGrid();
  if (ambilId("page-produk").classList.contains("active")) renderProductTable();
}

function simpanDanRenderTransaksi() {
  simpanKeBrowser(KEY_TRANSACTIONS, transactions);
  if (ambilId("page-riwayat").classList.contains("active")) renderTransactionHistory();
  if (ambilId("page-laporan").classList.contains("active")) renderDashboard();
}

function getBestSellers(category) {
  const salesMap = { K001: 28, M001: 24, K002: 19, M002: 15, T001: 12, A001: 10 };
  transactions.forEach(trx => {
    (trx.items || []).forEach(it => {
      if (it.code) salesMap[it.code] = (salesMap[it.code] || 0) + (it.qty || 1);
    });
  });
  const catLower = category && category !== "Semua" ? category.toLowerCase() : null;
  const list = catLower ? products.filter(p => p.category.toLowerCase() === catLower) : products;
  return list.map(p => ({ ...p, soldCount: salesMap[p.code] || 5 })).sort((a, b) => b.soldCount - a.soldCount);
}

// --- 3. RAGAM DIALOG D: SISTEM MENU (SIDEBAR & KATEGORI) ---
function switchPage(pageId) {
  document.querySelectorAll(".menu-btn").forEach(btn => btn.classList.toggle("active", btn.dataset.page === pageId));
  document.querySelectorAll(".page-section").forEach(sec => sec.classList.toggle("active", sec.id === pageId));
  if (pageId === "page-laporan") renderDashboard();
  else if (pageId === "page-produk") renderProductTable();
  else if (pageId === "page-riwayat") renderTransactionHistory();
}

document.querySelector(".menu-list").addEventListener("click", e => {
  const btn = e.target.closest(".menu-btn");
  if (btn) switchPage(btn.dataset.page);
});

ambilId("categoryChips").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll("#categoryChips .chip").forEach(c => c.classList.toggle("active", c === chip));
  activeCategory = chip.dataset.category;
  renderProductGrid();
});

// --- 4. RAGAM DIALOG H: KATALOG & SERET-LEPAS (DRAG & DROP) ---
function renderProductGrid(customList) {
  const grid = ambilId("productGrid");
  const list = customList || products.filter(p => activeCategory === "Semua" || p.category === activeCategory);
  if (list.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:35px; color:var(--text-muted);">Menu tidak ditemukan.</div>';
    return;
  }

  grid.innerHTML = list.map(p => {
    const imgName = p.image ? p.image.split("/").pop() : "foto.jpg";
    const emptyHtml = `<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg><span>${escapeHtml(imgName)}</span>`;
    return `<div class="product-card" draggable="${p.stock > 0 ? "true" : "false"}" data-code="${escapeHtml(p.code)}">
      <div class="product-img-wrapper">${renderProductMedia(p, "product-img", "product-img-placeholder", emptyHtml)}</div>
      <div class="product-code">${escapeHtml(p.code)}</div>
      <div class="product-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
      <div class="product-price">${formatRupiah(p.price)}</div>
      <div class="product-stock ${p.stock <= 0 ? "out" : ""}">${p.stock > 0 ? "Stok: " + p.stock : "Habis"}</div>
    </div>`;
  }).join("");
}

const gridEl = ambilId("productGrid");
const dropZone = ambilId("cartDropZone");

gridEl.addEventListener("click", e => {
  const card = e.target.closest(".product-card");
  if (!card) return;
  const prod = findByCode(products, card.dataset.code);
  if (prod) prod.stock > 0 ? addToCart(prod.code, 1) : showStatus("Stok produk ini sedang habis!", true);
});
gridEl.addEventListener("dragstart", e => {
  const card = e.target.closest(".product-card");
  if (!card) return;
  card.classList.add("dragging");
  e.dataTransfer.setData("text/plain", card.dataset.code);
});
gridEl.addEventListener("dragend", e => {
  const card = e.target.closest(".product-card");
  if (card) card.classList.remove("dragging");
});
dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("drag-over"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
dropZone.addEventListener("drop", e => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const code = e.dataTransfer.getData("text/plain");
  if (code && addToCart(code, 1)) showStatus(`Manipulasi Langsung: Produk [${code}] berhasil diseret ke keranjang.`);
});

// --- 5. KERANJANG BELANJA & STEPPER (+ / -) ---
function addToCart(code, qty) {
  const jumlah = qty === undefined ? 1 : qty;
  if (!jumlah || jumlah <= 0) { showStatus("Jumlah pesanan harus minimal 1!", true); return false; }
  const prod = findByCode(products, code);
  if (!prod) { showStatus(`Produk [${code}] tidak ditemukan!`, true); return false; }
  const item = findByCode(cart, prod.code);
  if ((item ? item.qty : 0) + jumlah > prod.stock) { showStatus(`Stok "${prod.name}" tersisa ${prod.stock}`, true); return false; }
  if (item) item.qty += jumlah;
  else cart.push({ code: prod.code, name: prod.name, price: prod.price, qty: jumlah, image: prod.image });
  renderCart();
  showStatus(`Ditambahkan: ${jumlah}x ${prod.name}`);
  return true;
}

function updateCartQty(code, delta) {
  const item = findByCode(cart, code);
  if (!item) { showStatus(`Item [${code}] tidak ada di keranjang!`, true); return false; }
  const newQty = item.qty + delta;
  if (newQty <= 0) return removeFromCart(item.code);
  const prod = findByCode(products, item.code);
  if (prod && newQty > prod.stock) { showStatus(`Stok tidak cukup! Maksimal ${prod.stock}`, true); return false; }
  item.qty = newQty;
  renderCart();
  if (delta < 0) showStatus(`Mengurangi item [${item.code}]`);
  return true;
}

function removeFromCart(code) {
  const target = code.toUpperCase();
  const prevLen = cart.length;
  cart = cart.filter(i => i.code.toUpperCase() !== target);
  if (cart.length === prevLen) { showStatus(`Item [${code}] tidak ada di keranjang!`, true); return false; }
  renderCart();
  showStatus("Item dihapus dari keranjang.");
  return true;
}

function emptyCart() {
  cart = [];
  ambilId("discountInput").value = 0;
  renderCart();
  showStatus("Keranjang belanja telah dikosongkan (/void).");
}

ambilId("btnEmptyCart").addEventListener("click", () => { if (cart.length > 0) emptyCart(); });
ambilId("discountInput").addEventListener("input", () => updateCartSummary());

function calculateTotals(subtotalOverride) {
  let subtotal = 0;
  if (subtotalOverride !== undefined && subtotalOverride !== null) subtotal = subtotalOverride;
  else cart.forEach(item => { subtotal += item.price * item.qty; });
  const discPercent = Math.min(100, Math.max(0, parseFloat(ambilId("discountInput").value) || 0));
  const discountAmount = Math.round(subtotal * (discPercent / 100));
  return { subtotal, discPercent, discountAmount, total: Math.max(0, subtotal - discountAmount) };
}

function updateCartSummary(subtotalOverride) {
  const btnPay = ambilId("btnOpenPayment");
  if (cart.length === 0) {
    ambilId("subtotalText").innerText = "Rp 0";
    ambilId("totalText").innerText = "Rp 0";
    btnPay.disabled = true;
    return;
  }
  const hasil = calculateTotals(subtotalOverride);
  ambilId("subtotalText").innerText = formatRupiah(hasil.subtotal);
  ambilId("totalText").innerText = formatRupiah(hasil.total);
  btnPay.disabled = false;
}

function renderCart() {
  const container = ambilId("cartItemsContainer");
  if (cart.length === 0) {
    container.innerHTML = `<div class="cart-empty-state"><div class="empty-icon-box">${svgIcon("icon-cart", "svg-icon-lg")}</div><p>Keranjang kosong</p><small>Klik atau seret menu ke sini</small></div>`;
    updateCartSummary(0);
    return;
  }
  let subtotal = 0;
  container.innerHTML = cart.map(item => {
    const lineTotal = item.price * item.qty;
    subtotal += lineTotal;
    return `<div class="cart-item" data-code="${escapeHtml(item.code)}">
      <div class="cart-item-info"><div class="cart-item-name">${escapeHtml(item.name)}</div><div class="cart-item-price">${formatRupiah(item.price)} &times; ${item.qty} = <b>${formatRupiah(lineTotal)}</b></div></div>
      <div class="cart-item-stepper"><button class="stepper-btn btn-kurang">-</button><span class="cart-item-qty">${item.qty}</span><button class="stepper-btn btn-tambah">+</button></div>
      <button class="btn-remove-item" title="Hapus"><svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
    </div>`;
  }).join("");
  updateCartSummary(subtotal);
}

ambilId("cartItemsContainer").addEventListener("click", e => {
  const btn = e.target.closest(".btn-kurang, .btn-tambah, .btn-remove-item");
  const row = btn ? btn.closest(".cart-item") : null;
  if (!row) return;
  const code = row.dataset.code;
  if (btn.classList.contains("btn-kurang")) updateCartQty(code, -1);
  else if (btn.classList.contains("btn-tambah")) updateCartQty(code, 1);
  else removeFromCart(code);
});

// --- 6. RAGAM DIALOG A: PERINTAH TUNGGAL (OMNIBOX CLI) ---
function executeCommand(input) {
  const cmd = input.trim();
  if (!cmd) return;
  const parts = cmd.split(" ").filter(p => p !== "");
  const aksi = parts[0].toLowerCase().replace("/", "");
  const kode = parts[1];
  const jumlah = parts[2] !== undefined ? parseInt(parts[2]) : 1;

  if (aksi === "tambah") {
    kode ? addToCart(kode, jumlah) : showStatus("Format: /tambah [kode] [jumlah]", true);
  } else if (aksi === "kurang") {
    if (!kode) showStatus("Format: /kurang [kode] [jumlah]", true);
    else if (!jumlah || jumlah <= 0) showStatus("Jumlah kurang minimal 1!", true);
    else updateCartQty(kode, -jumlah);
  } else if (aksi === "hapus") {
    kode ? removeFromCart(kode) : showStatus("Format: /hapus [kode]", true);
  } else if (aksi === "diskon") {
    const nilai = parseFloat(kode);
    if (isNaN(nilai) || nilai < 0 || nilai > 100) showStatus("Nilai diskon 0-100 persen!", true);
    else { ambilId("discountInput").value = nilai; updateCartSummary(); showStatus(`Diskon diatur ke ${nilai}%`); }
  } else if (aksi === "void") {
    cart.length > 0 ? emptyCart() : showStatus("Keranjang sudah kosong.");
  } else if (aksi === "bayar") {
    cart.length > 0 ? openPaymentModal() : showStatus("Keranjang masih kosong!", true);
  } else if (aksi === "cari") {
    const cocok = products.filter(p => matchesProductQuery(p, parts.slice(1).join(" ")));
    renderProductGrid(cocok);
    showStatus(`Ditemukan ${cocok.length} menu cocok.`);
  } else if (aksi === "menu") {
    const tujuan = (kode || "").toLowerCase();
    const hal = ["kasir", "produk", "riwayat", "laporan", "terminal"].find(h => tujuan.includes(h));
    hal ? switchPage("page-" + hal) : showStatus("Halaman tidak dikenal: kasir, produk, riwayat, laporan, terminal", true);
  } else if (aksi === "total") {
    showStatus(`Total belanja saat ini: ${formatRupiah(calculateTotals().total)}`);
  } else if (aksi === "bantuan" || aksi === "help") {
    showStatus("Perintah: /tambah [kd], /kurang [kd], /hapus [kd], /diskon [%], /void, /cari [teks], /menu [hal], /bayar");
  } else {
    showStatus(`Perintah "/${aksi}" tidak dikenal. Ketik /bantuan`, true);
  }
  ambilId("omnibox").value = "";
}

ambilId("btnRunOmni").addEventListener("click", () => executeCommand(ambilId("omnibox").value));
ambilId("omnibox").addEventListener("keydown", e => { if (e.key === "Enter") executeCommand(ambilId("omnibox").value); });

// --- 7. RAGAM DIALOG C: BAHASA ALAMI (NLP SEARCH) ---
const NLP_STOP_WORDS = new Set(["cari", "tampilkan", "lihat", "menu", "yang", "harga", "harganya", "di", "atas", "bawah", "lebih", "kurang", "dari", "ribu", "rb", "rp"]);

function ambilAngkaDariTeks(teks) {
  let angka = "";
  for (let i = 0; i < teks.length; i++) {
    if (teks[i] >= "0" && teks[i] <= "9") angka += teks[i];
  }
  return angka ? parseInt(angka) : 0;
}

function ambilHarga(teks) {
  if (teks.includes("sepuluh")) return 10000;
  if (teks.includes("dua puluh")) return 20000;
  if (teks.includes("lima belas")) return 15000;
  const n = ambilAngkaDariTeks(teks);
  return !n ? 0 : (n < 1000 ? n * 1000 : n);
}

function processNaturalLanguage(text) {
  const q = text.toLowerCase().trim();
  if (!q) return renderProductGrid();

  if (q.includes("best seller") || q.includes("terlaris") || q.includes("paling laku") || q.includes("favorit")) {
    const cat = (q.includes("makanan") || q.includes("roti")) ? "Makanan" : (q.includes("minuman") ? "Minuman" : null);
    showStatus(`Bahasa Alami: Menampilkan menu ${cat ? cat + " " : ""}Best Seller!`);
    return renderProductGrid(getBestSellers(cat));
  }
  if (q.includes("tambah") || q.includes("pesan") || q.includes("beli")) {
    const jml = ambilAngkaDariTeks(q);
    const qty = jml > 0 && jml < 50 ? jml : 1;
    const found = products.find(p => q.includes(p.name.toLowerCase()) || q.includes(p.code.toLowerCase()) || p.name.toLowerCase().split(" ").some(w => w.length > 2 && q.includes(w)));
    if (found) {
      addToCart(found.code, qty);
      ambilId("nlpSearchInput").value = "";
      return showStatus(`Bahasa Alami: Menambah ${qty}x ${found.name}`);
    }
  }
  if (q.includes("hapus") || q.includes("keluarkan")) {
    const item = cart.find(i => q.includes(i.name.toLowerCase()) || q.includes(i.code.toLowerCase()));
    if (item) return removeFromCart(item.code);
  }
  if (q.includes("kosongkan") || q.includes("batalkan")) return emptyCart();
  if (q.includes("total") || q.includes("berapa")) return showStatus(`Bahasa Alami: Total belanja keranjang ${formatRupiah(calculateTotals().total)}`);
  if (q.includes("bayar") || q.includes("checkout")) return cart.length > 0 ? openPaymentModal() : showStatus("Keranjang belanja masih kosong!", true);
  if (q.includes("termurah") || q.includes("paling murah")) {
    showStatus("Bahasa Alami: Menampilkan dari yang termurah.");
    return renderProductGrid([...products].sort((a, b) => a.price - b.price));
  }
  if (q.includes("termahal") || q.includes("paling mahal")) {
    showStatus("Bahasa Alami: Menampilkan dari yang termahal.");
    return renderProductGrid([...products].sort((a, b) => b.price - a.price));
  }

  const isAtas = q.includes("di atas") || q.includes("lebih dari") || q.includes(">");
  const isBawah = q.includes("di bawah") || q.includes("kurang dari") || q.includes("<");
  if (isAtas || isBawah) {
    const batas = ambilHarga(q);
    if (batas > 0) {
      const kataCari = q.split(" ").filter(k => k.length > 2 && isNaN(k) && !NLP_STOP_WORDS.has(k));
      const hasil = products.filter(p =>
        (activeCategory === "Semua" || p.category === activeCategory) &&
        (isAtas ? p.price >= batas : p.price <= batas) &&
        (kataCari.length === 0 || kataCari.some(k => p.name.toLowerCase().includes(k) || p.category.toLowerCase().includes(k)))
      );
      showStatus(`Bahasa Alami: Ditemukan ${hasil.length} menu (${isAtas ? ">=" : "<="} ${formatRupiah(batas)})`);
      return renderProductGrid(hasil);
    }
  }

  const hasil = products.filter(p => matchesProductQuery(p, q));
  renderProductGrid(hasil);
  showStatus(`Menampilkan ${hasil.length} hasil untuk "${text}"`);
}

ambilId("btnNlpSearch").addEventListener("click", () => processNaturalLanguage(ambilId("nlpSearchInput").value));
ambilId("nlpSearchInput").addEventListener("keydown", e => { if (e.key === "Enter") processNaturalLanguage(ambilId("nlpSearchInput").value); });

// --- 8. RAGAM DIALOG E: PENGISIAN FORMULIR (DATA PRODUK) ---
function setProductFormMode(product) {
  const isEdit = Boolean(product);
  editingProductCode = isEdit ? product.code : null;
  if (isEdit) {
    ambilId("prodCode").value = product.code;
    ambilId("prodName").value = product.name;
    ambilId("prodCategory").value = product.category;
    ambilId("prodPrice").value = product.price;
    ambilId("prodStock").value = product.stock;
    ambilId("prodImage").value = product.image ? product.image.replace("images/", "") : "";
  } else {
    ambilId("productForm").reset();
  }
  ambilId("prodCode").disabled = isEdit;
  ambilId("btnSubmitLabel").innerText = isEdit ? "Simpan Perubahan" : "Simpan Produk";
  ambilId("formHeaderTitle").innerText = isEdit ? `Edit Menu [${product.code}]` : "Master Data Produk";
  ambilId("btnCancelEdit").style.display = isEdit ? "inline-flex" : "none";
}

function startEditProduct(code) {
  const p = findByCode(products, code);
  if (!p) return;
  setProductFormMode(p);
  document.querySelector(".form-container").scrollIntoView({ behavior: "smooth", block: "center" });
  showStatus(`Mode Edit Aktif: Mengubah data [${p.code}]`);
}

function cancelEditProduct() { setProductFormMode(null); }

ambilId("btnCancelEdit").addEventListener("click", cancelEditProduct);
ambilId("btnResetForm").addEventListener("click", cancelEditProduct);

ambilId("productForm").addEventListener("submit", e => {
  e.preventDefault();
  const code = ambilId("prodCode").value.trim().toUpperCase();
  const name = ambilId("prodName").value.trim();
  const category = ambilId("prodCategory").value;
  const price = parseInt(ambilId("prodPrice").value);
  const stock = parseInt(ambilId("prodStock").value);
  let image = ambilId("prodImage").value.trim();
  if (image && !image.startsWith("images/")) image = "images/" + image;

  if (editingProductCode) {
    const idx = products.findIndex(p => p.code === editingProductCode);
    if (idx >= 0) products[idx] = { code: editingProductCode, name, category, price, stock, image: image || products[idx].image };
    showStatus(`Perubahan data [${editingProductCode}] berhasil disimpan.`);
    cancelEditProduct();
  } else {
    if (products.some(p => p.code === code)) return alert(`Kode barang "${code}" sudah ada!`);
    products.push({ code, name, category, price, stock, image: image || "" });
    showStatus(`Produk baru [${code}] berhasil ditambahkan.`);
    ambilId("productForm").reset();
  }
  simpanDanRenderProduk();
});

function renderProductTable() {
  const editSvg = '<svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';
  ambilId("productTableBody").innerHTML = products.map(p => `<tr>
    <td>${renderProductMedia(p, "table-thumb", "table-thumb-empty", "Foto", p.code)}</td>
    <td><b>${escapeHtml(p.code)}</b></td>
    <td>${escapeHtml(p.name)}</td>
    <td><span class="chip">${escapeHtml(p.category)}</span></td>
    <td>${formatRupiah(p.price)}</td>
    <td>${p.stock}</td>
    <td><div class="table-actions-cell">
      <button class="btn-sm btn-secondary btn-edit-prod" data-code="${escapeHtml(p.code)}" title="Edit">${editSvg}<span>Edit</span></button>
      <button class="btn-sm btn-danger btn-del-prod" data-code="${escapeHtml(p.code)}" title="Hapus">${svgIcon("icon-trash", "svg-icon-sm")}<span>Hapus</span></button>
    </div></td>
  </tr>`).join("");
}

ambilId("productTableBody").addEventListener("click", e => {
  const btn = e.target.closest(".btn-edit-prod, .btn-del-prod");
  if (!btn) return;
  btn.classList.contains("btn-edit-prod") ? startEditProduct(btn.dataset.code) : deleteProduct(btn.dataset.code);
});

function deleteProduct(code) {
  if (!confirm(`Hapus produk [${code}]?`)) return;
  if (editingProductCode === code) cancelEditProduct();
  products = products.filter(p => p.code !== code);
  simpanDanRenderProduk();
  showStatus(`Produk [${code}] berhasil dihapus.`);
}

// --- 9. RAGAM DIALOG G: SISTEM PENJENDELAAN (PEMBAYARAN & STRUK) ---
function getSelectedPayMethod() {
  const terpilih = document.querySelector("input[name='payMethod']:checked");
  return terpilih ? terpilih.value : "Tunai";
}

function updateMetodeBayarUI() {
  document.querySelectorAll(".radio-card").forEach(card => card.classList.toggle("active", card.querySelector("input").checked));
  ambilId("cashInputArea").style.display = getSelectedPayMethod() === "QRIS" ? "none" : "block";
}

document.querySelector(".payment-method-selector").addEventListener("change", updateMetodeBayarUI);

function openPaymentModal() {
  ambilId("modalTotalPay").innerText = formatRupiah(calculateTotals().total);
  document.querySelectorAll("input[name='payMethod']").forEach(r => { r.checked = r.value === "Tunai"; });
  updateMetodeBayarUI();
  ambilId("cashReceived").value = "";
  ambilId("changeAmountText").innerText = "Rp 0";
  ambilId("changeAmountText").style.color = "var(--accent)";
  ambilId("paymentModal").classList.add("active");
  ambilId("cashReceived").focus();
}

function closePaymentModal() { ambilId("paymentModal").classList.remove("active"); }

document.addEventListener("click", e => {
  const closeBtn = e.target.closest("[data-modal-close]");
  const overlay = closeBtn ? closeBtn.closest(".modal-overlay") : null;
  if (overlay) overlay.classList.remove("active");
});

window.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelectorAll(".modal-overlay.active").forEach(m => m.classList.remove("active"));
});

ambilId("btnOpenPayment").addEventListener("click", openPaymentModal);

function updateChangeDisplay() {
  const sisa = (parseFloat(ambilId("cashReceived").value) || 0) - calculateTotals().total;
  const teks = ambilId("changeAmountText");
  teks.innerText = sisa >= 0 ? formatRupiah(sisa) : `Kurang ${formatRupiah(Math.abs(sisa))}`;
  teks.style.color = sisa >= 0 ? "var(--accent)" : "var(--danger)";
}

ambilId("cashReceived").addEventListener("input", updateChangeDisplay);
document.querySelectorAll(".quick-cash-row .btn-chip[data-val]").forEach(btn => {
  btn.addEventListener("click", () => {
    ambilId("cashReceived").value = btn.dataset.val === "exact" ? calculateTotals().total : btn.dataset.val;
    updateChangeDisplay();
  });
});

ambilId("btnConfirmPayment").addEventListener("click", () => {
  if (cart.length === 0) return;
  const hasil = calculateTotals();
  const method = getSelectedPayMethod();
  const bayar = method === "Tunai" ? (parseFloat(ambilId("cashReceived").value) || 0) : hasil.total;
  if (method === "Tunai" && bayar < hasil.total) return alert("Uang tunai masih kurang!");

  cart.forEach(item => {
    const prod = findByCode(products, item.code);
    if (prod) prod.stock = Math.max(0, prod.stock - item.qty);
  });

  const now = new Date();
  const trxId = "TRX-" + now.getTime().toString().slice(-6);
  const newTrx = {
    id: trxId,
    date: now.toLocaleDateString("id-ID") + " " + now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    items: [...cart], subtotal: hasil.subtotal, discountPercent: hasil.discPercent, discountAmount: hasil.discountAmount,
    total: hasil.total, method, cashReceived: bayar, change: Math.max(0, bayar - hasil.total)
  };

  transactions.unshift(newTrx);
  closePaymentModal();
  openReceiptModal(newTrx);
  cart = [];
  ambilId("discountInput").value = 0;
  simpanDanRenderProduk();
  simpanDanRenderTransaksi();
  showStatus(`Transaksi ${trxId} berhasil disimpan!`);
});

function openReceiptModal(trx) {
  const listHtml = trx.items.map(it => `<div class="receipt-row"><span>${escapeHtml(it.name)} (${it.qty}x)</span><span>${formatRupiah(it.price * it.qty)}</span></div>`).join("");
  const diskonHtml = trx.discountPercent > 0 ? `<div class="receipt-row"><span>Diskon (${trx.discountPercent}%):</span><span>-${formatRupiah(trx.discountAmount)}</span></div>` : "";
  ambilId("receiptPrintArea").innerHTML = `<div class="receipt-ticket">
    <div class="receipt-header"><h3>HOME MADE</h3><p>Artisanal Cafe & Bakery</p><p>No: ${escapeHtml(trx.id)} | ${escapeHtml(trx.date)}</p></div>
    <div class="receipt-divider"></div>${listHtml}<div class="receipt-divider"></div>
    <div class="receipt-row"><span>Subtotal:</span><span>${formatRupiah(trx.subtotal)}</span></div>${diskonHtml}
    <div class="receipt-row"><b>Total:</b><b>${formatRupiah(trx.total)}</b></div>
    <div class="receipt-row"><span>Metode:</span><span>${escapeHtml(trx.method)}</span></div>
    <div class="receipt-row"><span>Bayar:</span><span>${formatRupiah(trx.cashReceived)}</span></div>
    <div class="receipt-row"><span>Kembalian:</span><span>${formatRupiah(trx.change)}</span></div>
    <div class="receipt-divider"></div><p style="text-align:center; font-size:0.75rem; margin-top:8px;">Terima kasih atas pesanan Anda!</p>
  </div>`;
  ambilId("receiptModal").classList.add("active");
}

ambilId("btnPrintReceipt").addEventListener("click", () => window.print());

// --- 10. RIWAYAT TRANSAKSI & RAGAM DIALOG I (GRAFIK LAPORAN) ---
function renderTransactionHistory() {
  const tbody = ambilId("historyTableBody");
  if (transactions.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:25px;">Belum ada riwayat transaksi tersimpan.</td></tr>';
    return;
  }
  tbody.innerHTML = transactions.map(t => {
    const jumlahItem = (t.items || []).reduce((sum, it) => sum + it.qty, 0);
    return `<tr>
      <td><b>${escapeHtml(t.id)}</b></td><td>${escapeHtml(t.date)}</td><td>${jumlahItem} item</td>
      <td><b>${formatRupiah(t.total)}</b></td><td><span class="chip">${escapeHtml(t.method)}</span></td>
      <td><button class="btn-sm btn-secondary btn-detail-trx" data-id="${escapeHtml(t.id)}">${svgIcon("icon-doc", "svg-icon-sm")}<span>Detail</span></button></td>
    </tr>`;
  }).join("");
}

ambilId("historyTableBody").addEventListener("click", e => {
  const btn = e.target.closest(".btn-detail-trx");
  const trx = btn ? transactions.find(item => item.id === btn.dataset.id) : null;
  if (trx) openReceiptModal(trx);
});

function resetDataTransaksi(pesanKonfirmasi, pesanStatus) {
  if (!confirm(pesanKonfirmasi)) return;
  transactions = [];
  simpanDanRenderTransaksi();
  showStatus(pesanStatus);
}

ambilId("btnResetHistory").addEventListener("click", () => resetDataTransaksi("Kosongkan seluruh riwayat transaksi? Laporan omset akan kembali ke 0.", "Riwayat transaksi telah direset ke 0."));
ambilId("btnResetReports").addEventListener("click", () => resetDataTransaksi("Reset seluruh data laporan omset dan riwayat?", "Laporan penjualan berhasil direset ke 0."));

function positionChartTooltip(e) {
  const tip = ambilId("chartTooltip");
  tip.style.left = (e.clientX + 14) + "px";
  tip.style.top = (e.clientY - 40) + "px";
}

function renderDashboard() {
  const dayBuckets = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = shortDateFormatter.format(d);
    dayBuckets[key] = { date: key, total: 0, count: 0 };
  }

  let totalOmset = 0;
  let totalItem = 0;
  transactions.forEach(t => {
    totalOmset += t.total;
    totalItem += (t.items || []).reduce((sum, it) => sum + it.qty, 0);
    const tglTeks = t.date.split(" ")[0];
    const dObj = new Date(tglTeks.includes("/") ? tglTeks.split("/").reverse().join("-") : tglTeks);
    if (!isNaN(dObj.getTime()) && dayBuckets[shortDateFormatter.format(dObj)]) {
      dayBuckets[shortDateFormatter.format(dObj)].total += t.total;
      dayBuckets[shortDateFormatter.format(dObj)].count += 1;
    }
  });

  ambilId("statTotalSales").innerText = formatRupiah(totalOmset);
  ambilId("statTotalTrx").innerText = `${transactions.length} Transaksi`;
  ambilId("statTotalItems").innerText = `${totalItem} Pcs`;

  const chartData = Object.values(dayBuckets);
  const maxVal = Math.max(...chartData.map(d => d.total), 50000);
  const chartBox = ambilId("salesBarChart");
  const labelBox = ambilId("chartXLabels");
  const tip = ambilId("chartTooltip");
  chartBox.innerHTML = "";
  labelBox.innerHTML = "";

  chartData.forEach(item => {
    const wrapper = document.createElement("div");
    wrapper.className = "chart-bar-wrapper";
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${item.total === 0 ? 4 : Math.max(8, Math.round((item.total / maxVal) * 100))}%`;
    bar.addEventListener("mouseenter", e => {
      tip.innerHTML = `<strong>${item.date}</strong><br>Pendapatan: <b>${formatRupiah(item.total)}</b><br>Transaksi: ${item.count} order`;
      tip.style.display = "block";
      positionChartTooltip(e);
    });
    bar.addEventListener("mousemove", positionChartTooltip);
    bar.addEventListener("mouseleave", () => { tip.style.display = "none"; });
    wrapper.appendChild(bar);
    chartBox.appendChild(wrapper);
    const label = document.createElement("div");
    label.innerText = item.date;
    labelBox.appendChild(label);
  });
}

// --- 11. RAGAM DIALOG B: TERMINAL DIALOG & BACKUP JSON ---
function ambilArgumen(baris) {
  const awal = baris.indexOf("(");
  const akhir = baris.lastIndexOf(")");
  if (awal === -1 || akhir === -1) return [];
  return baris.substring(awal + 1, akhir).split(",").map(s => s.trim().replaceAll('"', "").replaceAll("'", ""));
}

function formatDaftarTerlaris(category, limit, tampilKategori) {
  return getBestSellers(category).slice(0, limit).map((p, i) =>
    `   ${i + 1}. [${p.code}] ${p.name}${tampilKategori ? ` (${p.category})` : ""} - Terjual: ${p.soldCount} pcs (${formatRupiah(p.price)})`
  ).join("\n");
}

function executeBatchLine(raw) {
  const lower = raw.toLowerCase();
  const upper = raw.toUpperCase();
  const args = ambilArgumen(raw);

  if (lower.startsWith("cari ") || lower.startsWith("tambah ") || lower.startsWith("pesan ") || lower.startsWith("harga ")) {
    if (lower.includes("best seller") || lower.includes("terlaris")) {
      const cat = lower.includes("makanan") ? "Makanan" : (lower.includes("minuman") ? "Minuman" : null);
      return { ok: true, msg: `HASIL PENCARIAN BEST SELLER:\n-> Format resmi query: GET_BEST_SELLER("${cat || "Semua"}");\n-> Menu Terlaris ${cat ? "(" + cat + ")" : ""}:\n${formatDaftarTerlaris(cat, 3, false)}` };
    }
    return { ok: false, msg: `INFO PENTING (IMK):\n-> "${raw}" adalah Ragam Dialog (c) Bahasa Alami (silakan gunakan di halaman Kasir).\n-> Untuk Ragam Dialog (b) Bahasa Pemrograman, gunakan query formal:\n   • GET_BEST_SELLER("Minuman");\n   • SET_PRICE("K001", 20000);\n   • ADD_STOCK("K001", 10);\n   • SEARCH("kopi", ">", 10000);` };
  }

  if (upper.startsWith("SET_PRICE")) {
    const prod = findByCode(products, args[0]);
    const harga = parseInt(args[1]);
    if (!prod || isNaN(harga) || harga < 0) return { ok: false, msg: "FAILED: Kode tidak ada atau harga tidak valid." };
    prod.price = harga;
    return { ok: true, msg: `SUCCESS: Harga [${prod.code}] diubah -> ${formatRupiah(prod.price)}` };
  }
  if (upper.startsWith("ADD_STOCK")) {
    const prod = findByCode(products, args[0]);
    const tambah = parseInt(args[1]);
    if (!prod || isNaN(tambah)) return { ok: false, msg: "FAILED: Kode tidak ada atau jumlah stok bukan angka." };
    prod.stock = Math.max(0, prod.stock + tambah);
    return { ok: true, msg: `SUCCESS: Stok [${prod.code}] berubah ${tambah} (Total: ${prod.stock})` };
  }
  if (upper.startsWith("ADD_PRODUCT")) {
    const harga = parseInt(args[3]);
    const stok = parseInt(args[4]);
    if (args.length < 5 || isNaN(harga) || harga < 0 || isNaN(stok) || stok < 0) {
      return { ok: false, msg: "FAILED: Parameter ADD_PRODUCT tidak lengkap atau harga/stok tidak valid." };
    }
    const newP = { code: args[0].toUpperCase(), name: args[1], category: args[2], price: harga, stock: stok, image: args[5] ? "images/" + args[5] : "" };
    const idx = products.findIndex(p => p.code === newP.code);
    if (idx >= 0) products[idx] = newP; else products.push(newP);
    return { ok: true, msg: `SUCCESS: Produk [${newP.code}] ${newP.name} berhasil disimpan.` };
  }
  if (upper.startsWith("DELETE_PRODUCT")) {
    const pCode = (args[0] || "").toUpperCase();
    const lenAwal = products.length;
    products = products.filter(p => p.code !== pCode);
    return products.length < lenAwal ? { ok: true, msg: `SUCCESS: Produk [${pCode}] dihapus.` } : { ok: false, msg: `FAILED: Produk [${pCode}] tidak ada.` };
  }
  if (upper.startsWith("SEARCH")) {
    const kw = (args[0] || "").toLowerCase();
    const op = args[1];
    const limit = parseInt(args[2]) || 0;
    const found = products.filter(p => {
      if (!matchesProductQuery(p, kw)) return false;
      if (op === ">") return p.price > limit;
      if (op === "<") return p.price < limit;
      if (op === "=") return p.price === limit;
      return true;
    });
    const listTeks = found.map(p => `• [${p.code}] ${p.name} - ${formatRupiah(p.price)}`).join("\n") || "(Tidak ada)";
    return { ok: true, msg: `HASIL SEARCH: Ditemukan ${found.length} menu cocok:\n${listTeks}` };
  }
  if (upper.startsWith("GET_BEST_SELLER")) {
    const cat = args[0] || null;
    return { ok: true, msg: `HASIL QUERY GET_BEST_SELLER(${cat ? '"' + cat + '"' : ""}):\n${formatDaftarTerlaris(cat, 5, true)}` };
  }
  return { ok: false, msg: `SYNTAX ERROR: Format instruksi tidak dikenal -> "${raw}"` };
}

ambilId("btnRunScript").addEventListener("click", () => {
  const code = ambilId("scriptEditor").value.trim();
  const konsol = ambilId("scriptConsole");
  if (!code) { konsol.innerText = "Error: Editor script masih kosong."; return; }
  const logs = [];
  let sukses = 0;
  code.split("\n").forEach((line, index) => {
    const raw = line.trim();
    if (!raw || raw.startsWith("//")) return;
    const res = executeBatchLine(raw);
    logs.push(`[Line ${index + 1}] ${res.msg}`);
    if (res.ok) sukses++;
  });
  if (sukses > 0) simpanDanRenderProduk();
  logs.push(`\n--- Selesai: ${sukses} instruksi berhasil diproses ---`);
  konsol.innerText = logs.join("\n");
  showStatus(`Batch Script: ${sukses} instruksi diproses.`);
});

ambilId("btnExportData").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(products, null, 2));
  a.download = "homemade_products_backup.json";
  a.click();
  showStatus("Data berhasil diekspor ke file JSON!");
});

ambilId("importFileInput").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (!Array.isArray(data)) return alert("Format JSON salah: Harus berupa Array data produk!");
      products = data.filter(p => p && p.code && p.name && !isNaN(Number(p.price))).map(p => ({
        code: String(p.code).toUpperCase(), name: String(p.name), category: String(p.category || "Minuman"),
        price: Math.max(0, parseInt(p.price) || 0), stock: Math.max(0, parseInt(p.stock) || 0),
        image: typeof p.image === "string" && p.image.startsWith("images/") ? p.image : ""
      }));
      simpanDanRenderProduk();
      ambilId("scriptConsole").innerText = `SUCCESS: Berhasil mengimpor ${products.length} data menu!`;
      showStatus(`Import Berhasil: ${products.length} menu dimuat.`);
    } catch (err) { alert("Gagal membaca file: " + err.message); }
  };
  reader.readAsText(file);
});

// Tampilkan halaman awal saat aplikasi dibuka
renderProductGrid();
renderCart();
