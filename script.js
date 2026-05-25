const COLORS = [
  { id: "optic", name: "Optic Yellow", hex: "#c9ff35", ink: "#1e2614" },
  { id: "rally", name: "Rally Red", hex: "#ff4d55", ink: "#171717" },
  { id: "court", name: "Court Blue", hex: "#4b8ff0", ink: "#111827" },
  { id: "sunset", name: "Sunset Orange", hex: "#ff9d42", ink: "#161616" },
  { id: "violet", name: "Violet Punch", hex: "#8f48f6", ink: "#ffffff" },
  { id: "graphite", name: "Graphite", hex: "#23272a", ink: "#f6f6f6" }
];

const PERFORMANCE = {
  club: { label: "Club", price: 18 },
  pro: { label: "Pro", price: 24 },
  tournament: { label: "Tournament", price: 35 }
};

const FELTS = {
  optic: { label: "Optic glow", price: 0 },
  premium: { label: "Premium felt", price: 5 },
  hybrid: { label: "Hybrid felt", price: 8 }
};

const PACKAGES = {
  tube: { label: "3-palli tuub", units: 1, discount: 1, add: 0 },
  case: { label: "12 tuubi kast", units: 12, discount: 0.9, add: 0 },
  event: { label: "Turniiri komplekt", units: 24, discount: 0.85, add: 48 }
};

const STORAGE_KEY = "ppadel-cart";
const DEFAULT_STATE = {
  color: "optic",
  text: "PPadel",
  performance: "pro",
  felt: "optic",
  packageType: "tube",
  quantity: 4
};

let design = { ...DEFAULT_STATE };
let uploadedImage = null;
let cart = readCart();
let toastTimer = null;
let previewPulseTimer = null;

const money = new Intl.NumberFormat("et-EE", {
  style: "currency",
  currency: "EUR"
});

document.addEventListener("DOMContentLoaded", () => {
  buildSwatches();
  bindControls();
  updateFromInputs();
  renderCartCount();
  redraw();
});

window.addEventListener("resize", debounce(redraw, 120));

function bindControls() {
  const textInput = document.getElementById("ballText");
  const performanceSelect = document.getElementById("performance");
  const feltSelect = document.getElementById("felt");
  const packageSelect = document.getElementById("package");
  const quantityInput = document.getElementById("quantity");
  const uploadInput = document.getElementById("logoUpload");
  const designForm = document.getElementById("designForm");
  const contactForm = document.getElementById("contactForm");

  [textInput, performanceSelect, feltSelect, packageSelect, quantityInput].forEach((control) => {
    control?.addEventListener("input", () => {
      updateFromInputs();
      redraw();
      pulseCustomizerPreview();
    });
  });

  uploadInput?.addEventListener("change", handleUpload);

  document.getElementById("resetDesign")?.addEventListener("click", resetDesign);
  document.getElementById("downloadPreview")?.addEventListener("click", downloadPreview);
  designForm?.addEventListener("submit", addCurrentDesign);
  contactForm?.addEventListener("submit", submitContact);

  document.querySelectorAll("[data-open-cart]").forEach((button) => {
    button.addEventListener("click", openCart);
  });

  document.querySelectorAll("[data-close-cart]").forEach((button) => {
    button.addEventListener("click", closeCart);
  });

  document.getElementById("cartModal")?.addEventListener("click", (event) => {
    if (event.target.id === "cartModal") {
      closeCart();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeCart();
    }
  });
}

function buildSwatches() {
  const swatches = document.getElementById("colorSwatches");
  if (!swatches) return;

  swatches.innerHTML = "";
  COLORS.forEach((color) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.style.background = color.hex;
    button.style.color = color.ink;
    button.setAttribute("aria-label", color.name);
    button.setAttribute("aria-pressed", String(color.id === design.color));
    button.dataset.color = color.id;
    button.addEventListener("click", () => {
      design.color = color.id;
      syncSwatches();
      redraw();
      pulseCustomizerPreview();
    });
    swatches.appendChild(button);
  });
}

function syncSwatches() {
  document.querySelectorAll(".swatch").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.color === design.color));
  });
}

function updateFromInputs() {
  const textInput = document.getElementById("ballText");
  const quantityInput = document.getElementById("quantity");

  design.text = (textInput?.value || "PPadel").trim().slice(0, 16);
  design.performance = document.getElementById("performance")?.value || DEFAULT_STATE.performance;
  design.felt = document.getElementById("felt")?.value || DEFAULT_STATE.felt;
  design.packageType = document.getElementById("package")?.value || DEFAULT_STATE.packageType;
  design.quantity = clamp(Number(quantityInput?.value || DEFAULT_STATE.quantity), 1, 200);

  if (quantityInput && Number(quantityInput.value) !== design.quantity) {
    quantityInput.value = String(design.quantity);
  }

  renderPrice();
}

function renderPrice() {
  const price = getPrice(design);
  setText("unitPrice", money.format(price.unit));
  setText("quantityLabel", String(design.quantity));
  setText("totalPrice", money.format(price.total));
}

function getPrice(item) {
  const performance = PERFORMANCE[item.performance] || PERFORMANCE.pro;
  const felt = FELTS[item.felt] || FELTS.optic;
  const packageInfo = PACKAGES[item.packageType] || PACKAGES.tube;
  const base = performance.price + felt.price;
  const unit = Math.round(((base * packageInfo.units * packageInfo.discount) + packageInfo.add) * 100) / 100;
  return {
    unit,
    total: unit * item.quantity
  };
}

function redraw() {
  const color = getColor(design.color);
  syncCustomizerAccent(color);

  drawPadelBall(document.getElementById("heroCanvas"), {
    color: COLORS[0],
    text: "PPadel",
    logo: null,
    seed: 11,
    tilt: -0.12
  });

  drawPadelBall(document.getElementById("ballCanvas"), {
    color,
    text: design.text,
    logo: uploadedImage,
    seed: color.id.length * 17,
    tilt: -0.1
  });
}

function syncCustomizerAccent(color) {
  document.querySelectorAll(".preview-area, .design-panel").forEach((element) => {
    element.style.setProperty("--ball-accent", color.hex);
  });
}

function pulseCustomizerPreview() {
  const preview = document.querySelector(".preview-area");
  if (!preview) return;

  preview.classList.remove("is-live");
  void preview.offsetWidth;
  preview.classList.add("is-live");

  window.clearTimeout(previewPulseTimer);
  previewPulseTimer = window.setTimeout(() => {
    preview.classList.remove("is-live");
  }, 760);
}

function drawPadelBall(canvas, options) {
  if (!canvas) return;

  const rect = canvas.getBoundingClientRect();
  const cssSize = Math.max(280, Math.round(Math.min(rect.width || canvas.width, rect.height || rect.width || canvas.height)));
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssSize, cssSize);

  const cx = cssSize / 2;
  const cy = cssSize / 2;
  const radius = cssSize * 0.36;
  const color = options.color || COLORS[0];
  const rand = seededRandom(options.seed || 1);

  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#111";
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 1.04, radius * 0.9, radius * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const gradient = ctx.createRadialGradient(cx - radius * 0.34, cy - radius * 0.44, radius * 0.08, cx, cy, radius * 1.1);
  gradient.addColorStop(0, lighten(color.hex, 0.34));
  gradient.addColorStop(0.56, color.hex);
  gradient.addColorStop(1, darken(color.hex, 0.38));

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = gradient;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  drawFeltTexture(ctx, cx, cy, radius, rand, color.id === "graphite");
  drawSeams(ctx, cx, cy, radius);
  drawMark(ctx, cx, cy, radius, options);

  ctx.restore();

  ctx.lineWidth = Math.max(1, cssSize * 0.006);
  ctx.strokeStyle = "rgba(17, 24, 39, 0.1)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFeltTexture(ctx, cx, cy, radius, rand, darkBall) {
  for (let i = 0; i < 850; i += 1) {
    const angle = rand() * Math.PI * 2;
    const distance = Math.sqrt(rand()) * radius * 0.96;
    const x = cx + Math.cos(angle) * distance;
    const y = cy + Math.sin(angle) * distance;
    const alpha = darkBall ? 0.13 + rand() * 0.1 : 0.1 + rand() * 0.13;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = darkBall ? "#d7d7d7" : "#ffffff";
    ctx.lineWidth = 0.7 + rand() * 1.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 10, y + (rand() - 0.5) * 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSeams(ctx, cx, cy, radius) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255, 248, 235, 0.95)";
  ctx.lineWidth = radius * 0.08;

  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.68, cy - radius * 0.9);
  ctx.bezierCurveTo(cx - radius * 0.9, cy - radius * 0.34, cx - radius * 0.78, cy + radius * 0.48, cx - radius * 0.12, cy + radius * 0.9);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.67, cy - radius * 0.9);
  ctx.bezierCurveTo(cx + radius * 0.12, cy - radius * 0.62, cx + radius * 0.42, cy + radius * 0.68, cx + radius * 0.84, cy + radius * 0.42);
  ctx.stroke();

  ctx.strokeStyle = "rgba(28, 32, 36, 0.12)";
  ctx.lineWidth = radius * 0.02;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.62, cy - radius * 0.88);
  ctx.bezierCurveTo(cx - radius * 0.84, cy - radius * 0.3, cx - radius * 0.7, cy + radius * 0.43, cx - radius * 0.1, cy + radius * 0.86);
  ctx.stroke();

  ctx.restore();
}

function drawMark(ctx, cx, cy, radius, options) {
  ctx.save();
  ctx.translate(cx, cy + radius * 0.06);
  ctx.rotate(options.tilt || 0);

  if (options.logo?.complete) {
    const size = radius * 0.82;
    ctx.globalAlpha = 0.78;
    ctx.drawImage(options.logo, -size / 2, -size / 2, size, size);
  } else {
    const text = options.text || "PPadel";
    const fontSize = fitFont(ctx, text, radius * 1.25, radius * 0.28, radius * 0.12);
    ctx.font = `900 ${fontSize}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = getReadableInk(options.color.hex);
    ctx.globalAlpha = 0.62;
    ctx.fillText(text, 0, 0);
  }

  ctx.restore();
}

function handleUpload(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Vali pildifail.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast("Pilt peab olema alla 5 MB.");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      uploadedImage = image;
      setText("uploadLabel", file.name);
      redraw();
      pulseCustomizerPreview();
      showToast("Logo lisatud eelvaatele.");
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function resetDesign() {
  design = { ...DEFAULT_STATE };
  uploadedImage = null;
  const textInput = document.getElementById("ballText");
  const performanceSelect = document.getElementById("performance");
  const feltSelect = document.getElementById("felt");
  const packageSelect = document.getElementById("package");
  const quantityInput = document.getElementById("quantity");
  const uploadInput = document.getElementById("logoUpload");

  if (textInput) textInput.value = DEFAULT_STATE.text;
  if (performanceSelect) performanceSelect.value = DEFAULT_STATE.performance;
  if (feltSelect) feltSelect.value = DEFAULT_STATE.felt;
  if (packageSelect) packageSelect.value = DEFAULT_STATE.packageType;
  if (quantityInput) quantityInput.value = DEFAULT_STATE.quantity;
  if (uploadInput) uploadInput.value = "";
  setText("uploadLabel", "Vali pildifail");

  syncSwatches();
  renderPrice();
  redraw();
  pulseCustomizerPreview();
  showToast("Disain taastatud.");
}

function downloadPreview() {
  const canvas = document.getElementById("ballCanvas");
  if (!canvas) return;

  const link = document.createElement("a");
  link.download = "ppadel-custom-preview.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
  showToast("Eelvaade valmis.");
}

function addCurrentDesign(event) {
  event.preventDefault();
  updateFromInputs();

  const price = getPrice(design);
  const color = getColor(design.color);
  const item = {
    id: Date.now(),
    text: design.text || "PPadel",
    color: color.id,
    colorName: color.name,
    colorHex: color.hex,
    performance: design.performance,
    felt: design.felt,
    packageType: design.packageType,
    quantity: design.quantity,
    unitPrice: price.unit,
    total: price.total,
    hasLogo: Boolean(uploadedImage)
  };

  cart.push(item);
  saveCart();
  renderCartCount();
  showToast("Disain lisatud ostukorvi.");
}

function openCart() {
  renderCart();
  const modal = document.getElementById("cartModal");
  modal?.classList.add("is-open");
  modal?.setAttribute("aria-hidden", "false");
}

function closeCart() {
  const modal = document.getElementById("cartModal");
  modal?.classList.remove("is-open");
  modal?.setAttribute("aria-hidden", "true");
}

function renderCart() {
  const itemsEl = document.getElementById("cartItems");
  const summaryEl = document.getElementById("cartSummary");
  if (!itemsEl || !summaryEl) return;

  if (cart.length === 0) {
    itemsEl.innerHTML = '<div class="empty-cart">Ostukorv on tühi.</div>';
    summaryEl.innerHTML = "";
    return;
  }

  itemsEl.innerHTML = cart.map((item) => `
    <article class="cart-item">
      <div class="cart-ball" style="background:${escapeAttribute(item.colorHex)}"></div>
      <div>
        <h3>${escapeHtml(item.text)}</h3>
        <p>${escapeHtml(item.colorName)} / ${escapeHtml(PERFORMANCE[item.performance]?.label || item.performance)} / ${escapeHtml(FELTS[item.felt]?.label || item.felt)}</p>
        <p>${escapeHtml(PACKAGES[item.packageType]?.label || item.packageType)} x ${item.quantity}${item.hasLogo ? " / logo" : ""}</p>
      </div>
      <div class="cart-actions">
        <span class="cart-price">${money.format(item.total)}</span>
        <button class="text-button" type="button" data-remove="${item.id}">Eemalda</button>
      </div>
    </article>
  `).join("");

  itemsEl.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => removeCartItem(Number(button.dataset.remove)));
  });

  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const shipping = subtotal > 250 ? 0 : 8.5;
  const vat = subtotal * 0.22;
  const total = subtotal + shipping + vat;

  summaryEl.innerHTML = `
    <div class="summary-row">
      <span>Vahesumma</span>
      <strong>${money.format(subtotal)}</strong>
    </div>
    <div class="summary-row">
      <span>Käibemaks 22%</span>
      <strong>${money.format(vat)}</strong>
    </div>
    <div class="summary-row">
      <span>Tarne</span>
      <strong>${shipping === 0 ? "Tasuta" : money.format(shipping)}</strong>
    </div>
    <div class="summary-row total">
      <span>Kokku</span>
      <strong>${money.format(total)}</strong>
    </div>
    <button class="button primary checkout-button" type="button" id="checkoutButton">Vormista tellimus</button>
  `;

  document.getElementById("checkoutButton")?.addEventListener("click", checkout);
}

function removeCartItem(id) {
  cart = cart.filter((item) => item.id !== id);
  saveCart();
  renderCartCount();
  renderCart();
  showToast("Toode eemaldatud.");
}

function checkout() {
  if (cart.length === 0) return;
  cart = [];
  saveCart();
  renderCartCount();
  renderCart();
  closeCart();
  showToast("Tellimus salvestatud demo kujul.");
}

function submitContact(event) {
  event.preventDefault();
  const email = document.getElementById("email")?.value;
  const club = document.getElementById("club")?.value || "PPadel klient";
  if (!email) return;

  event.currentTarget.reset();
  showToast(`${club}: päring on valmis saatmiseks.`);
}

function readCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
}

function renderCartCount() {
  setText("cartCount", String(cart.reduce((sum, item) => sum + item.quantity, 0)));
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2600);
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function getColor(id) {
  return COLORS.find((color) => color.id === id) || COLORS[0];
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(Math.round(value), min), max);
}

function debounce(callback, wait) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(...args), wait);
  };
}

function seededRandom(seed) {
  let value = seed + 0x6D2B79F5;
  return () => {
    value |= 0;
    value = value + 0x6D2B79F5 | 0;
    let t = Math.imul(value ^ value >>> 15, 1 | value);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function fitFont(ctx, text, maxWidth, startSize, minSize) {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `900 ${size}px Arial, Helvetica, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
}

function getReadableInk(hex) {
  const rgb = hexToRgb(hex);
  const brightness = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  return brightness < 110 ? "rgba(255,255,255,0.82)" : "rgba(24,27,30,0.72)";
}

function lighten(hex, amount) {
  const rgb = hexToRgb(hex);
  return rgbToHex({
    r: rgb.r + (255 - rgb.r) * amount,
    g: rgb.g + (255 - rgb.g) * amount,
    b: rgb.b + (255 - rgb.b) * amount
  });
}

function darken(hex, amount) {
  const rgb = hexToRgb(hex);
  return rgbToHex({
    r: rgb.r * (1 - amount),
    g: rgb.g * (1 - amount),
    b: rgb.b * (1 - amount)
  });
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16)
  };
}

function rgbToHex(rgb) {
  const toHex = (value) => Math.round(value).toString(16).padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return String(value).replace(/[^#a-fA-F0-9]/g, "");
}
