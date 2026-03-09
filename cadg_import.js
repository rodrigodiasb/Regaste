/* cadg_import.js
 * Importação de dados do CADG via imagem usando OCR (Optical Character Recognition — Reconhecimento Óptico de Caracteres)
 * Backend esperado: cadg_ocr.php (mesma origem / mesmo domínio)
 *
 * Integração mínima no HTML (HyperText Markup Language — Linguagem de Marcação de Hipertexto):
 *   <button type="button" id="cadgImportBtn">Importar CADG</button>
 *   <input type="file" id="cadgFile" accept="image/*" style="display:none" />
 *   <div id="cadgStatus"></div> (opcional)
 *
 * Ajuste os seletores abaixo conforme os IDs (identificadores) do seu formulário.
 */

const CADG = {
  endpoint: "./cadg_ocr.php",
  buttonId: "cadgImportBtn",
  fileInputId: "cadgFile",
  statusId: "cadgStatus", // opcional
  onlyFillEmpty: true,    // preencher apenas campos vazios por padrão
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
  if(!el) return;
  const current = String(el.value || "").trim();
  if(onlyEmpty && current) return;
  if(!value) return;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles:true }));
}

async function postImageForOCR(file){
  const fd = new FormData();
  fd.append("image", file);

  const res = await fetch(CADG.endpoint, {
    method: "POST",
    body: fd,
    // same-origin by default
  });

  const data = await res.json().catch(()=>null);
  if(!res.ok){
    const msg = data?.error || `Falha HTTP (HyperText Transfer Protocol — Protocolo de Transferência de Hipertexto) ${res.status}`;
    throw new Error(msg);
  }
  return data;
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
      setStatus("Enviando imagem para OCR...");
      const data = await postImageForOCR(file);

      // Preenche campos
      setStatus("Aplicando dados detectados...");
      const onlyEmpty = CADG.onlyFillEmpty;

      fillField(CADG.fields.protocolo, data.protocolo, onlyEmpty);
      fillField(CADG.fields.endereco, data.endereco, onlyEmpty);
      fillField(CADG.fields.natureza, data.natureza, onlyEmpty);
      fillField(CADG.fields.historicoInicial, data.historicoInicial, onlyEmpty);

      setStatus("Importação concluída.");
      // opcional: mostrar texto bruto para auditoria
      // console.log(data.raw_text);
    }catch(err){
      console.error(err);
      setStatus(`Erro: ${err.message || err}`);
      alert(`Falha ao importar do CADG: ${err.message || err}`);
    }
  });
}

document.addEventListener("DOMContentLoaded", wire);
