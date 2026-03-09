<?php
// cadg_parser.php
// Parser simples para texto de OCR (Optical Character Recognition — Reconhecimento Óptico de Caracteres) do CADG.
// Ajuste os rótulos (labels) conforme o layout real do CADG.

function cadg_clean_text(string $txt): string {
  $txt = str_replace("\r", "\n", $txt);
  $txt = preg_replace("/[ \t]+/u", " ", $txt);
  $txt = preg_replace("/\n{3,}/u", "\n\n", $txt);
  return trim($txt);
}

function cadg_lines(string $txt): array {
  $lines = preg_split("/\n/u", $txt);
  $out = [];
  foreach($lines as $l){
    $l = trim($l);
    if($l !== "") $out[] = $l;
  }
  return $out;
}

function cadg_extract_block(array $lines, array $startRegexes, array $stopRegexes, int $maxLines = 6): string {
  $n = count($lines);

  for($i=0; $i<$n; $i++){
    $line = $lines[$i];
    $matchedStart = null;
    foreach($startRegexes as $rx){
      if(preg_match($rx, $line)){
        $matchedStart = $rx;
        break;
      }
    }
    if(!$matchedStart) continue;

    // remove rótulo
    $first = preg_replace($matchedStart, "", $line);
    $first = trim(preg_replace("/^[:\-–—]\s*/u", "", $first));

    $out = [];
    if($first !== "") $out[] = $first;

    for($j=$i+1; $j<min($n, $i+1+$maxLines); $j++){
      $next = trim($lines[$j]);
      if($next === "") continue;

      $stop = false;
      foreach($stopRegexes as $srx){
        if(preg_match($srx, $next)){
          $stop = true;
          break;
        }
      }
      if($stop) break;

      $out[] = $next;
    }

    return trim(implode(" ", $out));
  }

  return "";
}

function cadg_parse(string $ocrText): array {
  $raw = cadg_clean_text($ocrText);
  $lines = cadg_lines($raw);

  $stop = [
    "/natureza/iu",
    "/hist[oó]rico/iu",
    "/descri[cç][aã]o/iu",
    "/endereço|endereco|local/iu",
    "/protocolo/iu",
    "/ocorr[eê]ncia|ocorrencia/iu",
  ];

  $protocolo = cadg_extract_block(
    $lines,
    [
      "/protocolo\s*[:\-–—]?\s*/iu",
      "/ocorr[eê]ncia\s*[:\-–—]?\s*/iu",
      "/n[ºo]\s*[:\-–—]?\s*/iu",
    ],
    $stop,
    2
  );

  $endereco = cadg_extract_block(
    $lines,
    [
      "/endereço\s*[:\-–—]?\s*/iu",
      "/endereco\s*[:\-–—]?\s*/iu",
      "/local\s*[:\-–—]?\s*/iu",
    ],
    $stop,
    6
  );

  $natureza = cadg_extract_block(
    $lines,
    [
      "/natureza\s*[:\-–—]?\s*/iu",
      "/tipo\s+de\s+ocorr[eê]ncia\s*[:\-–—]?\s*/iu",
    ],
    $stop,
    3
  );

  $historicoInicial = cadg_extract_block(
    $lines,
    [
      "/hist[oó]rico\s*[:\-–—]?\s*/iu",
      "/relato\s*[:\-–—]?\s*/iu",
      "/descri[cç][aã]o\s*[:\-–—]?\s*/iu",
    ],
    $stop,
    10
  );

  return [
    "protocolo" => $protocolo,
    "endereco" => $endereco,
    "natureza" => $natureza,
    "historicoInicial" => $historicoInicial,
    "raw_text" => $raw
  ];
}
