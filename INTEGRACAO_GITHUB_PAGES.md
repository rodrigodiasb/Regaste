# GitHub Pages: Importar CADG por imagem (OCR)

Como o GitHub Pages **não executa PHP (Hypertext Preprocessor — Pré-processador de Hipertexto)**, a importação é feita 100% no navegador com **Tesseract.js**.

## Arquivos para upar/substituir
- `index.html` (atualizado com os imports)
- `cadg_import.js` (novo/atualizado)

## Passo a passo
1) Suba `cadg_import.js` na mesma pasta do `index.html` (no seu caso: `/Regaste/`).
2) Substitua o `index.html` pelo que está neste pacote.
3) Faça commit/push no GitHub.
4) Acesse a página e teste.

## Importante (cache)
Se você usa PWA (Progressive Web App — Aplicativo Web Progressivo) com `sw.js`:
- aumente o `?v=` dos arquivos (index/app/styles) quando fizer mudança, ou
- limpe o cache do navegador, ou
- em último caso: Application → Service Workers → “Unregister”.

## Observação
Na **primeira importação**, o Tesseract.js precisa baixar o modelo do idioma (Português). Depois tende a ficar mais rápido.

## Ajustar para o layout do CADG
Se o CADG usar rótulos diferentes (“Endereço”, “Natureza”, “Histórico”), ajuste as regex dentro de `parseCADG()` em `cadg_import.js`.
