export type ProdutoIndice = { id: number; nome: string; marca: string; categoria: string };
export type ProdutoComparacao = ProdutoIndice & {
  preco: number | null; imagem: string | null; fichaTecnica: string | null;
  pontosPositivos: string | null; pontosAtencao: string | null;
};
export function normalizarBusca(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
export const camposComparacao = {
  id: true, nome: true, marca: true, categoria: true, preco: true, imagem: true,
  fichaTecnica: true, pontosPositivos: true, pontosAtencao: true,
} as const;

type Campo = { titulo: string; valor: string };

// Sinônimos estritos: não confundir RAM física com RAM virtual, capacidade
// de bateria com autonomia, ou taxa nativa com frequência em modo de jogo.
const grupos: [string, string[]][] = [
  ["Resolução", ["resolucoes", "resolucao de saida"]],
  ["Memória RAM", ["ram", "ram fisica", "memoria ram instalada"]],
  ["Armazenamento", ["armazenamento interno", "armazenamento ssd"]],
  ["Sistema operacional", ["os"]],
  ["Processador", ["cpu", "chip"]],
  ["Wi-Fi", ["wifi", "wi fi"]],
  ["Tela", ["display", "tela anunciada"]],
  ["Câmeras traseiras", ["camera traseira"]],
  ["Câmera frontal", ["selfie"]],
  ["Taxa de atualização", ["frequencia de atualizacao"]],
  ["Áudio", ["audio"]],
  ["Controle remoto", ["controle remoto"]],
  ["ASIN", ["asin amazon"]],
  ["Dimensões", ["dimensoes do produto"]],
  ["Conexões", ["conexoes", "conexoes fisicas"]],
  ["Tensão da oferta", ["tensao da oferta"]],
  ["Degelo", ["tipo de degelo"]],
  ["Autonomia", ["autonomia anunciada", "autonomia informada"]],
];
const aliases = new Map<string, string>();
for (const [titulo, variantes] of grupos) {
  for (const variante of [normalizarBusca(titulo), ...variantes]) aliases.set(variante, titulo);
}
const prefixos = [
  "memoria ram", "armazenamento", "processador", "resolucao", "taxa de atualizacao",
  "campo de visao", "lentes", "bateria", "autonomia", "tela", "modelo", "capacidade",
  "potencia de saida", "potencia anunciada", "saida maxima", 
  "conexao", "conector", "comprimento", "peso", "espessura", "dimensoes",
  "alimentacao", "rotacao maxima", "torque", "compatibilidade", "sistema",
  "carregamento", "frequencia ir", "frequencia rf", "corrente maxima", "wi fi", "bluetooth",
];

function semRotulo(linha: string): [string, string] | null {
  // Reconhece apenas um prefixo explícito seguido de informação. O texto
  // original é preservado quando a associação não for inequívoca.
  const normal = normalizarBusca(linha);
  for (const prefixo of prefixos) {
    if (!normal.startsWith(prefixo + " ")) continue;
    // Contagem por palavras mantém acentos e pontuação no valor original.
    const partes = linha.split(/\s+/);
    const n = prefixo.split(" ").length;
    const valor = partes.slice(n).join(" ").replace(/^de\s+/i, "").trim();
    if (prefixo === "wi fi") return ["Wi-Fi", linha.replace(/^wi[- ]?fi\s*/i, "")];
    if (!valor || /^(?:a|o|e|ou|para)$/i.test(valor)) continue;
    return [partes.slice(0, n).join(" "), valor];
  }
  return null;
}

export function especificacoesComparacao(produto: Pick<ProdutoComparacao, "nome" | "categoria" | "fichaTecnica">) {
  const resultado = new Map<string, Campo>();
  const fire = produto.categoria === "TV e Streaming" && /\bfire tv stick\b/i.test(produto.nome);
  function inserir(titulo: string, valor: string) {
    const valorLimpo = valor.trim();
    if (!valorLimpo || /^(?:não informado|nao informado|não disponível|n\/a|[-–—])$/i.test(valorLimpo)) return;
    const normal = normalizarBusca(titulo);
    const canonico = fire && ["controle", "controle remoto"].includes(normal) ? "Controle remoto"
      : normal === "sistema" && ["Smartphone", "Notebook", "Smart TV", "TV e Streaming", "Wearables"].includes(produto.categoria) && /\b(?:OS|Android|Windows|Linux|Tizen|Roku|VIDAA|Titan|Fire|Vega|watchOS)\b/i.test(valorLimpo) ? "Sistema operacional"
      : produto.categoria === "Eletrodomésticos" && normal === "voltagem" ? "Tensão da oferta"
      : aliases.get(normal) ?? titulo;
    const chave = normalizarBusca(canonico);
    const anterior = resultado.get(chave);
    if (!anterior) resultado.set(chave, { titulo: canonico, valor: valorLimpo });
    else if (anterior.valor.toLocaleLowerCase("pt-BR") !== valorLimpo.toLocaleLowerCase("pt-BR") && !anterior.valor.split("; ").includes(valorLimpo))
      resultado.set(chave, { titulo: canonico, valor: anterior.valor + "; " + valorLimpo });
  }
  for (const original of (produto.fichaTecnica ?? "").split(/\r?\n/)) {
    const linha = original.trim().replace(/^[-•*]\s+/, "");
    if (!linha || /^\x60{3}/.test(linha)) continue;
    const sep = linha.indexOf(":");
    // Só considerar ':' um separador quando precedido por um rótulo,
    // não por uma frase longa/URL, como acontece em fichas antigas.
    if (sep > 0 && sep < 70 && !/[.;!?]/.test(linha.slice(0, sep))) {
      inserir(linha.slice(0, sep).trim(), linha.slice(sep + 1));
      continue;
    }
    for (const trecho of linha.split(/;\s*/).filter(Boolean)) {
      const par = semRotulo(trecho);
      if (par) inserir(...par);
      else inserir("Outras informações", trecho);
    }
  }
  if (fire) {
    // As fichas antigas agrupavam HDR e codecs no mesmo campo "Vídeo".
    // Extrair apenas os formatos efetivamente escritos, sem presumir suporte.
    const video = resultado.get("video")?.valor;
    if (video) {
      const hdr = video.match(/Dolby Vision|HDR10\+?|HLG/gi);
      const codecs = video.match(/H\.26[345]|\bHEVC\b|\bAVC\b|\bVP[89]\b|\bAV1\b|MPEG[- ]?[24]/gi);
      if (hdr && !resultado.has("hdr")) inserir("HDR", [...new Set(hdr)].join(", "));
      if (codecs && !resultado.has("codecs de video")) inserir("Codecs de vídeo", [...new Set(codecs)].join(", "));
      // Todos os tokens foram representados? Se não, manter o campo original.
      const restante = video.replace(/Dolby Vision|HDR10\+?|HLG|H\.26[345]|\bHEVC\b|\bAVC\b|\bVP[89]\b|\bAV1\b|MPEG[- ]?[24]/gi, "").replace(/[,; /+\s]/g, "");
      if (!restante && (hdr || codecs) && (!hdr || hdr.every(x => resultado.get("hdr")?.valor.includes(x))) && (!codecs || codecs.every(x => resultado.get("codecs de video")?.valor.includes(x)))) resultado.delete("video");
    }
    for (const chave of ["conexao", "conexao a tv", "portas", "conexoes"]) {
      const valor = resultado.get(chave)?.valor;
      if (valor && /\bHDMI\b/i.test(valor) && !resultado.has("conexao a tv")) inserir("Conexão à TV", "HDMI");
      if (valor && /^HDMI$/i.test(valor.trim()) && chave !== "conexao a tv") resultado.delete(chave);
    }
  }
  return resultado;
}
