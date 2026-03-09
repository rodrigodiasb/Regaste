<?php
// cadg_ocr.php
// Endpoint em PHP (Hypertext Preprocessor — Pré-processador de Hipertexto) para OCR do CADG
// Requisitos no servidor: tesseract-ocr + idioma português (por) instalado.
// Ex.: Linux (Gnu/Linux — Sistema Operacional): sudo apt-get install tesseract-ocr tesseract-ocr-por

header("Content-Type: application/json; charset=utf-8");

require_once __DIR__ . "/cadg_parser.php";

function respond(int $code, array $payload){
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

if($_SERVER["REQUEST_METHOD"] !== "POST"){
  respond(405, ["error" => "Use POST."]);
}

if(!isset($_FILES["image"]) || $_FILES["image"]["error"] !== UPLOAD_ERR_OK){
  respond(400, ["error" => "Arquivo de imagem ausente ou inválido."]);
}

$tmp = $_FILES["image"]["tmp_name"];
$name = $_FILES["image"]["name"] ?? "upload";
$type = $_FILES["image"]["type"] ?? "";

$allowed = ["image/png","image/jpeg","image/webp","image/jpg"];
if($type && !in_array($type, $allowed, true)){
  // alguns ambientes não preenchem MIME (Multipurpose Internet Mail Extensions — Extensões Multipropósito para Internet Mail), então não bloqueia se vier vazio
  respond(415, ["error" => "Tipo de arquivo não suportado. Envie PNG/JPEG/WEBP."]);
}

// move para arquivo temporário com extensão para facilitar
$ext = "png";
if(preg_match("/jpe?g/i", $type) || preg_match("/\.jpe?g$/i", $name)) $ext = "jpg";
if(preg_match("/webp/i", $type) || preg_match("/\.webp$/i", $name)) $ext = "webp";

$dst = sys_get_temp_dir() . DIRECTORY_SEPARATOR . "cadg_" . bin2hex(random_bytes(8)) . "." . $ext;
if(!move_uploaded_file($tmp, $dst)){
  respond(500, ["error" => "Falha ao salvar upload temporário."]);
}

// roda tesseract
// stdout (saída padrão), -l por (português), --psm 6 (Page Segmentation Mode — Modo de Segmentação de Página) geralmente funciona bem para prints
$cmd = "tesseract " . escapeshellarg($dst) . " stdout -l por --psm 6 2>/dev/null";
$out = shell_exec($cmd);

@unlink($dst);

if($out === null || trim($out) === ""){
  // pode ser tesseract ausente
  respond(500, ["error" => "OCR falhou. Verifique se 'tesseract' está instalado no servidor e se o idioma 'por' está disponível."]);
}

$parsed = cadg_parse($out);
respond(200, $parsed);
