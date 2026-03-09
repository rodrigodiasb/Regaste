/* cadg_import.js (GitHub Pages - sem backend)
 * Importação de dados do CADG via imagem usando OCR (Optical Character Recognition — Reconhecimento Óptico de Caracteres)
 * Tudo roda no navegador com Tesseract.js (sem PHP, sem servidor).
 *
 * Requisitos no index.html:
 *   <script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"></script>
 *   <script defer src="./cadg_import.js?v=2"></script>
 *
 * Elementos mínimos:
 *   <button type="button" id="cadgImportBtn">Importar CADG</button>
 *   <input type="file" id="cadgFile" accept="image/*" style="display:none" />
 *   <div id="cadgStatus"></div> (opcional)
 *
 * Campos a preencher (IDs padrão):
 *   #protocolo, #endereco, #natureza, #historicoInicial
 */

const CADG = {
  buttonId: "cadgImportBtn",
  fileInputId: "cadgFile",
  statusId: "cadgStatus", // opcional
  onlyFillEmpty: true,    // preencher apenas campos vazios por padrão
  lang: "por",            // Português (requer internet na 1ª vez para baixar o modelo)
  // Caminhos CDN para o Tesseract (ajuda em ambientes PWA)
  tesseractPaths: {
    workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js",
    corePath:   "https://cdn.jsdelivr.net/npm/tesseract.js-core@5/tesseract-core.wasm.js",
    langPath:   "https://tessdata.projectnaptha.com/4.0.0",
  },
  fields: {
    protocolo: "#protocolo",
    endereco: "#endereco",
    natureza: "#natureza",
    historicoInicial: "#historicoInicial",
  }
};

function $(sel){ return document.querySelector(sel); }
function byId(id){ return document.getElementById(id); }

function setStatus(msg){
  const el = byId(CADG.statusId);
  if(el) el.textContent = msg || "";
}

function fillField(selector, value, onlyEmpty){
  const el = $(selector);
  if(!el) return false;
  const current = String(el.value || "").trim();
  if(onlyEmpty && current) return true; // não preenche, mas não é erro
  if(!value) return true;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles:true }));
  return true;
}

/* ---------- Pré-processamento simples (melhora OCR em prints) ---------- */
async function preprocessForOCR(file){
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(async ()=>{
    return await createImageBitmap(file);
  });

  const maxSide = 1600; // evita travar em imagens gigantes
  const scale = Math.min(2, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently:true });
  ctx.drawImage(bmp, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for(let i=0;i<d.length;i+=4){
    const r=d[i], g=d[i+1], b=d[i+2];
    let v = (0.299*r + 0.587*g + 0.114*b); // grayscale
    v = (v - 128) * 1.25 + 128;            // contraste
    v = Math.max(0, Math.min(255, v));
    d[i]=d[i+1]=d[i+2]=v;
  }
  ctx.putImageData(img, 0, 0);

  return canvas.toDataURL("image/png");
}

/* ---------- OCR ---------- */
async function runOCR(file, onProgress){
  if(!window.Tesseract) throw new Error("Tesseract.js não carregou. Verifique o <script> no index.html.");

  const dataUrl = await preprocessForOCR(file);

  // Tesseract.recognize é o modo mais simples (cria worker internamente)
  const res = await window.Tesseract.recognize(
    dataUrl,
    CADG.lang,
    {
      logger: (m)=>{ if(onProgress && m?.status) onProgress(m); },
      ...CADG.tesseractPaths,
    }
  );

  return (res?.data?.text || "").trim();
}

/* ---------- Parser (regrinhas) ---------- */
function cleanOCRText(txt){
  return String(txt||"")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractBlock(lines, startRegexes, stopRegexes, maxLines=6){
  for(let i=0;i<lines.length;i++){
    const line = lines[i];
    const startRx = startRegexes.find(rx=>rx.test(line));
    if(!startRx) continue;

    let first = line.replace(startRx, "").trim();
    first = first.replace(/^[:\-–—]\s*/,"").trim();

    const out = [];
    if(first) out.push(first);

    for(let j=i+1; j<Math.min(lines.length, i+1+maxLines); j++){
      const next = lines[j].trim();
      if(!next) continue;
      if(stopRegexes.some(rx=>rx.test(next))) break;
      out.push(next);
    }
    return out.join(" ").trim();
  }
  return "";
}

function parseCADG(ocrText){
  const raw = cleanOCRText(ocrText);
  const lines = raw.split("\n").map(s=>s.trim()).filter(Boolean);

  const stop = [
    /natureza/i, /hist[oó]rico/i, /descri[cç][aã]o/i, /endereço|endereco|local/i,
    /protocolo/i, /ocorr[eê]ncia|ocorrencia/i
  ];

  const protocolo = extractBlock(
    lines,
    [/protocolo\s*[:\-–—]?\s*/i, /ocorr[eê]ncia\s*[:\-–—]?\s*/i, /n[ºo]\s*[:\-–—]?\s*/i],
    stop,
    2
  );

  const endereco = extractBlock(
    lines,
    [/endereço\s*[:\-–—]?\s*/i, /endereco\s*[:\-–—]?\s*/i, /local\s*[:\-–—]?\s*/i],
    stop,
    6
  );

  const natureza = extractBlock(
    lines,
    [/natureza\s*[:\-–—]?\s*/i, /tipo\s+de\s+ocorr[eê]ncia\s*[:\-–—]?\s*/i],
    stop,
    3
  );

  const historicoInicial = extractBlock(
    lines,
    [/hist[oó]rico\s*[:\-–—]?\s*/i, /relato\s*[:\-–—]?\s*/i, /descri[cç][aã]o\s*[:\-–—]?\s*/i],
    stop,
    10
  );

  return { protocolo, endereco, natureza, historicoInicial, raw_text: raw };
}

function ensureUI(){
  const btn = byId(CADG.buttonId);
  const file = byId(CADG.fileInputId);
  if(!btn || !file){
    console.warn("[CADG OCR] Botão ou input file não encontrado. Verifique IDs:", CADG.buttonId, CADG.fileInputId);
    return null;
  }
  return { btn, file };
}

function wire(){
  const ui = ensureUI();
  if(!ui) return;

  ui.btn.addEventListener("click", ()=> ui.file.click());

  ui.file.addEventListener("change", async ()=>{
    const file = ui.file.files?.[0];
    ui.file.value = "";
    if(!file) return;

    try{
      setStatus("Processando imagem (OCR)...");
      const text = await runOCR(file, (m)=>{
        const pct = (m.progress!=null) ? ` ${(m.progress*100).toFixed(0)}%` : "";
        setStatus(`${m.status}${pct}`);
      });

      const parsed = parseCADG(text);

      setStatus("Aplicando dados detectados...");
      const onlyEmpty = CADG.onlyFillEmpty;

      const ok1 = fillField(CADG.fields.protocolo, parsed.protocolo, onlyEmpty);
      const ok2 = fillField(CADG.fields.endereco, parsed.endereco, onlyEmpty);
      const ok3 = fillField(CADG.fields.natureza, parsed.natureza, onlyEmpty);
      const ok4 = fillField(CADG.fields.historicoInicial, parsed.historicoInicial, onlyEmpty);

      // Se o formulário ainda não foi renderizado, avisa e guarda pra aplicar depois
      const allOk = ok1 && ok2 && ok3 && ok4;
      if(!allOk){
        localStorage.setItem("cadg_pending", JSON.stringify(parsed));
        setStatus("Dados lidos. Abra a ocorrência e clique em Importar novamente (formulário ainda não estava na tela).");
        return;
      }

      setStatus("Importação concluída.");
      // opcional: guardar texto bruto para auditoria
      // localStorage.setItem("cadg_last_raw", parsed.raw_text);
    }catch(err){
      console.error(err);
      setStatus(`Erro: ${err.message || err}`);
      alert(`Falha ao importar do CADG: ${err.message || err}\n\nDica: na 1ª vez é preciso internet para baixar o modelo de idioma do OCR (Português).`);
    }
  });

  // Se houver import pendente, tenta aplicar quando os campos aparecerem
  try{
    const pending = localStorage.getItem("cadg_pending");
    if(pending){
      const parsed = JSON.parse(pending);
      // tenta preencher (sem forçar)
      const ok =
        fillField(CADG.fields.protocolo, parsed.protocolo, true) &&
        fillField(CADG.fields.endereco, parsed.endereco, true) &&
        fillField(CADG.fields.natureza, parsed.natureza, true) &&
        fillField(CADG.fields.historicoInicial, parsed.historicoInicial, true);

      if(ok){
        localStorage.removeItem("cadg_pending");
        setStatus("Dados pendentes do CADG aplicados.");
      }
    }
  }catch(_){}
}

document.addEventListener("DOMContentLoaded", wire);
