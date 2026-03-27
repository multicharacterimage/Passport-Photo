const PHOTO_SIZES = {
  "34x45": { wMm: 34, hMm: 45, ratio: 34 / 45 },
  "51x51": { wMm: 51, hMm: 51, ratio: 1 }
};

const state = {
  step: 0,
  image: null,
  sourceImageData: null,
  cutoutData: null,
  bgColor: "#ffffff",
  sizeKey: "34x45",
  text: { name: "", date: "", size: 8, placement: "overlay" },
  fx: {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    sharpness: 0,
    rotate: 0,
    flipX: 1,
    flipY: 1,
    zoom: 1
  },
  a4: {
    count: 8,
    topMargin: 24,
    align: "left",
    orientation: "portrait",
    cutMarks: true
  }
};

const $ = (id) => document.getElementById(id);
const photoCanvas = $("photoCanvas");
const pctx = photoCanvas.getContext("2d", { willReadFrequently: true });
const a4Canvas = $("a4Canvas");
const actx = a4Canvas.getContext("2d");

function init() {
  initStepper();
  bindUpload();
  bindInputs();
  switchStep(0);
  renderAll();
}

function initStepper() {
  const labels = ["Upload", "Size", "Remove BG", "BG Color", "Text", "Enhance", "A4", "Download"];
  $("stepper").innerHTML = labels
    .map((label, i) => `<div class="step-chip ${i === 0 ? "active" : ""}" data-chip="${i}">${i + 1}. ${label}</div>`)
    .join("");
}

function switchStep(next) {
  state.step = Math.max(0, Math.min(7, next));
  document.querySelectorAll(".control-step").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.step) === state.step);
  });
  document.querySelectorAll(".step-chip").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.chip) === state.step);
  });
}

function bindUpload() {
  const dropZone = $("dropZone");
  const fileInput = $("fileInput");
  $("pickFileBtn").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => handleFiles(fileInput.files));

  ["dragenter", "dragover"].forEach((evt) => {
    dropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach((evt) => {
    dropZone.addEventListener(evt, () => dropZone.classList.remove("dragover"));
  });
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  });
}

function handleFiles(files) {
  if (!files?.length) return;
  const file = files[0];
  const allowed = ["image/jpg", "image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type) || file.size > 10 * 1024 * 1024) {
    $("uploadStatus").textContent = "Invalid file. Use JPG/PNG/JPEG/WEBP <= 10MB.";
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      state.image = img;
      state.cutoutData = null;
      $("uploadStatus").textContent = `Loaded: ${file.name}`;
      renderAll();
      switchStep(1);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function bindInputs() {
  $("backBtn").addEventListener("click", () => switchStep(state.step - 1));
  $("nextBtn").addEventListener("click", () => switchStep(state.step + 1));
  $("resetBtn").addEventListener("click", resetAll);

  $("sizePreset").addEventListener("change", (e) => {
    state.sizeKey = e.target.value;
    renderAll();
  });

  $("removeBgBtn").addEventListener("click", () => {
    if (!state.image) return;
    removeBgOffline();
    renderAll();
  });

  $("bgColor").addEventListener("input", (e) => { state.bgColor = e.target.value; renderAll(); });
  document.querySelectorAll(".swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bgColor = btn.dataset.color;
      $("bgColor").value = state.bgColor;
      renderAll();
    });
  });

  $("nameText").addEventListener("input", (e) => { state.text.name = e.target.value; renderAll(); });
  $("dateText").addEventListener("input", (e) => { state.text.date = e.target.value; renderAll(); });
  $("fontSize").addEventListener("input", (e) => { state.text.size = Number(e.target.value); renderAll(); });
  $("textPlacement").addEventListener("change", (e) => { state.text.placement = e.target.value; renderAll(); });

  ["brightness", "contrast", "saturation", "sharpness"].forEach((id) => {
    $(id).addEventListener("input", (e) => { state.fx[id] = Number(e.target.value); renderAll(); });
  });
  $("autoEnhanceBtn").addEventListener("click", () => {
    state.fx.brightness = 108;
    state.fx.contrast = 112;
    state.fx.saturation = 110;
    state.fx.sharpness = 0.5;
    syncFX();
    renderAll();
  });
  $("resetEnhanceBtn").addEventListener("click", () => {
    Object.assign(state.fx, { brightness: 100, contrast: 100, saturation: 100, sharpness: 0, rotate: 0, flipX: 1, flipY: 1, zoom: 1 });
    syncFX();
    renderAll();
  });

  $("rotateLeft").addEventListener("click", () => { state.fx.rotate -= 90; renderAll(); });
  $("rotateRight").addEventListener("click", () => { state.fx.rotate += 90; renderAll(); });
  $("flipX").addEventListener("click", () => { state.fx.flipX *= -1; renderAll(); });
  $("flipY").addEventListener("click", () => { state.fx.flipY *= -1; renderAll(); });
  $("zoomIn").addEventListener("click", () => { state.fx.zoom = Math.min(3, state.fx.zoom + 0.1); renderAll(); });
  $("zoomOut").addEventListener("click", () => { state.fx.zoom = Math.max(0.5, state.fx.zoom - 0.1); renderAll(); });

  $("photoCount").addEventListener("input", (e) => { state.a4.count = Math.min(36, Math.max(1, Number(e.target.value))); renderAll(); });
  $("topMargin").addEventListener("input", (e) => { state.a4.topMargin = Number(e.target.value); renderAll(); });
  $("alignMode").addEventListener("change", (e) => { state.a4.align = e.target.value; renderAll(); });
  $("orientation").addEventListener("change", (e) => { state.a4.orientation = e.target.value; renderAll(); });
  $("cutMarks").addEventListener("change", (e) => { state.a4.cutMarks = e.target.checked; renderAll(); });

  $("downloadSingle").addEventListener("click", () => downloadCanvas(photoCanvas, "passport-photo.png", "image/png"));
  $("downloadA4Png").addEventListener("click", () => downloadCanvas(a4Canvas, "a4-sheet.png", "image/png"));
  $("downloadA4Jpeg").addEventListener("click", () => downloadCanvas(a4Canvas, "a4-sheet.jpeg", "image/jpeg", 0.92));
  $("downloadA4Pdf").addEventListener("click", downloadA4Pdf);
}

function syncFX() {
  ["brightness", "contrast", "saturation", "sharpness"].forEach((k) => { $(k).value = state.fx[k]; });
}

function resetAll() {
  Object.assign(state, {
    step: 0,
    image: null,
    sourceImageData: null,
    cutoutData: null,
    bgColor: "#ffffff",
    sizeKey: "34x45",
    text: { name: "", date: "", size: 8, placement: "overlay" },
    fx: { brightness: 100, contrast: 100, saturation: 100, sharpness: 0, rotate: 0, flipX: 1, flipY: 1, zoom: 1 },
    a4: { count: 8, topMargin: 24, align: "left", orientation: "portrait", cutMarks: true }
  });
  document.querySelector("form")?.reset?.();
  syncFX();
  switchStep(0);
  renderAll();
}

function renderAll() {
  renderPhotoCanvas();
  renderA4Canvas();
}

function renderPhotoCanvas() {
  const size = PHOTO_SIZES[state.sizeKey];
  const w = 600;
  const h = Math.round(w / size.ratio);
  photoCanvas.width = w;
  photoCanvas.height = h + (state.text.placement === "whitespace" ? 45 : 0);

  pctx.fillStyle = state.bgColor;
  pctx.fillRect(0, 0, photoCanvas.width, photoCanvas.height);

  if (state.image) {
    const sourceCanvas = drawTransformedSource();
    applyFiltersToCanvas(sourceCanvas);
    const drawH = h;
    pctx.drawImage(sourceCanvas, 0, 0, sourceCanvas.width, sourceCanvas.height, 0, 0, w, drawH);
    pctx.strokeStyle = "#000";
    pctx.lineWidth = 1;
    pctx.strokeRect(0.5, 0.5, w - 1, drawH - 1);
  }

  drawText(pctx, w, h);
}

function drawText(ctx, w, h) {
  const label = [state.text.name, state.text.date].filter(Boolean).join("  •  ");
  if (!label) return;
  ctx.fillStyle = "#111";
  ctx.font = `${state.text.size * 2}px Arial`;
  ctx.textAlign = "center";

  if (state.text.placement === "overlay") {
    ctx.fillText(label, w / 2, h - 10);
  } else {
    ctx.fillRect(0, h, w, 45);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, h, w, 45);
    ctx.fillStyle = "#111";
    ctx.fillText(label, w / 2, h + 28);
  }
}

function drawTransformedSource() {
  const img = state.image;
  const temp = document.createElement("canvas");
  temp.width = img.width;
  temp.height = img.height;
  const t = temp.getContext("2d", { willReadFrequently: true });

  t.save();
  t.translate(temp.width / 2, temp.height / 2);
  t.rotate((state.fx.rotate * Math.PI) / 180);
  t.scale(state.fx.flipX * state.fx.zoom, state.fx.flipY * state.fx.zoom);
  t.drawImage(img, -img.width / 2, -img.height / 2);
  t.restore();

  if (state.cutoutData) {
    const px = t.getImageData(0, 0, temp.width, temp.height);
    for (let i = 0; i < px.data.length; i += 4) {
      px.data[i + 3] = Math.min(px.data[i + 3], state.cutoutData[i + 3]);
    }
    t.putImageData(px, 0, 0);
  }

  return temp;
}

function applyFiltersToCanvas(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = data.data;
  const b = state.fx.brightness / 100;
  const c = state.fx.contrast / 100;
  const s = state.fx.saturation / 100;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * b;
    let g = d[i + 1] * b;
    let bl = d[i + 2] * b;

    r = (r - 128) * c + 128;
    g = (g - 128) * c + 128;
    bl = (bl - 128) * c + 128;

    const gray = 0.299 * r + 0.587 * g + 0.114 * bl;
    d[i] = clamp(gray + (r - gray) * s);
    d[i + 1] = clamp(gray + (g - gray) * s);
    d[i + 2] = clamp(gray + (bl - gray) * s);
  }

  ctx.putImageData(data, 0, 0);
  if (state.fx.sharpness > 0) {
    simpleSharpen(ctx, canvas.width, canvas.height, state.fx.sharpness);
  }
}

function simpleSharpen(ctx, w, h, intensity) {
  const src = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const s = src.data;
  const d = out.data;
  const k = [0, -1, 0, -1, 5 + intensity * 2, -1, 0, -1, 0];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        let ki = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const idx = ((y + dy) * w + (x + dx)) * 4 + c;
            sum += s[idx] * k[ki++];
          }
        }
        d[(y * w + x) * 4 + c] = clamp(sum);
      }
      d[(y * w + x) * 4 + 3] = s[(y * w + x) * 4 + 3];
    }
  }
  ctx.putImageData(out, 0, 0);
}

function removeBgOffline() {
  const temp = document.createElement("canvas");
  temp.width = state.image.width;
  temp.height = state.image.height;
  const t = temp.getContext("2d", { willReadFrequently: true });
  t.drawImage(state.image, 0, 0);

  const data = t.getImageData(0, 0, temp.width, temp.height);
  const d = data.data;
  const corners = [
    sampleColor(d, temp.width, 5, 5),
    sampleColor(d, temp.width, temp.width - 6, 5),
    sampleColor(d, temp.width, 5, temp.height - 6),
    sampleColor(d, temp.width, temp.width - 6, temp.height - 6)
  ];
  const bg = corners.reduce((a, b) => ({ r: (a.r + b.r) / 2, g: (a.g + b.g) / 2, b: (a.b + b.b) / 2 }));

  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - bg.r, d[i + 1] - bg.g, d[i + 2] - bg.b);
    d[i + 3] = dist < 50 ? Math.max(0, Math.floor(dist * 5)) : 255;
  }
  t.putImageData(data, 0, 0);
  state.cutoutData = t.getImageData(0, 0, temp.width, temp.height).data;
}

function sampleColor(data, width, x, y) {
  const i = (y * width + x) * 4;
  return { r: data[i], g: data[i + 1], b: data[i + 2] };
}

function renderA4Canvas() {
  if (state.a4.orientation === "portrait") {
    a4Canvas.width = 794;
    a4Canvas.height = 1123;
  } else {
    a4Canvas.width = 1123;
    a4Canvas.height = 794;
  }

  actx.fillStyle = "#fff";
  actx.fillRect(0, 0, a4Canvas.width, a4Canvas.height);

  const cols = 6;
  const rows = 6;
  const gap = 10;
  const tileW = Math.floor((a4Canvas.width - gap * (cols + 1)) / cols);
  const tileH = Math.floor((a4Canvas.height - state.a4.topMargin - gap * (rows + 1)) / rows);
  let leftOffset = gap;
  if (state.a4.align === "right") {
    leftOffset = a4Canvas.width - (tileW * cols + gap * (cols - 1)) - gap;
  }

  for (let i = 0; i < Math.min(state.a4.count, 36); i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = leftOffset + col * (tileW + gap);
    const y = state.a4.topMargin + gap + row * (tileH + gap);

    actx.drawImage(photoCanvas, x, y, tileW, tileH);

    if (state.a4.cutMarks) {
      actx.strokeStyle = "#111";
      actx.lineWidth = 1;
      actx.strokeRect(x, y, tileW, tileH);
      drawCutMarks(x, y, tileW, tileH);
    }
  }
}

function drawCutMarks(x, y, w, h) {
  const m = 6;
  actx.beginPath();
  actx.moveTo(x - m, y); actx.lineTo(x + m, y);
  actx.moveTo(x, y - m); actx.lineTo(x, y + m);
  actx.moveTo(x + w - m, y); actx.lineTo(x + w + m, y);
  actx.moveTo(x + w, y - m); actx.lineTo(x + w, y + m);
  actx.moveTo(x - m, y + h); actx.lineTo(x + m, y + h);
  actx.moveTo(x, y + h - m); actx.lineTo(x, y + h + m);
  actx.moveTo(x + w - m, y + h); actx.lineTo(x + w + m, y + h);
  actx.moveTo(x + w, y + h - m); actx.lineTo(x + w, y + h + m);
  actx.stroke();
}

function downloadCanvas(canvas, filename, mime, quality = 1) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL(mime, quality);
  link.click();
}

function downloadA4Pdf() {
  const data = a4Canvas.toDataURL("image/png");
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<html><body style="margin:0"><img src="${data}" style="width:100%" /></body></html>`);
  win.document.close();
  win.focus();
  win.print();
}

function clamp(v) {
  return Math.max(0, Math.min(255, v));
}

init();
