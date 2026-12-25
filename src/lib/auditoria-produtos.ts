export type AuditProduto = {
  id: number; nome: string; categoria: string; fichaTecnica: string | null;
  destaques: string | null; descricao: string | null; pontosPositivos: string | null;
};
export type CampoRecuperado = { campo: string; valor: string; origem: "Destaques" | "Título" | "Descrição" };
export const chave = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const grupos: Record<string, string[]> = {
  "Memória RAM": ["ram","ram fisica","memoria ram instalada","memoria unificada"],
  "Armazenamento": ["armazenamento interno","armazenamento ssd","ssd","capacidade do ssd"],
  "Resolução": ["resolucoes","resolucao de saida","resolucao maxima","resolucao da tela"],
  "Tela": ["display","tela anunciada","tamanho da tela"],
  "Taxa de atualização": ["frequencia de atualizacao","taxa de atualizacao da tela"],
  "Processador": ["cpu","chip","processador soc"],
  "Sistema operacional": ["os","sistema"],
  "Wi-Fi": ["wifi","wi fi"],
  "Bluetooth": ["bluetooth"],
  "Bateria": ["capacidade da bateria","bateria tipica"],
  "Autonomia": ["autonomia anunciada","autonomia informada","duracao da bateria"],
  "HDR": ["hdr"],
  "Capacidade": ["capacidade total","capacidade nominal"],
  "Tensão da oferta": ["voltagem","tensao","tensao da oferta"],
  "Potência": ["potencia anunciada","potencia maxima","potencia nominal"],
  "Conexão": ["conectividade","conexao a tv","conexao com tv","conexoes"],
  "Áudio": ["audio"],
  "Peso": ["peso liquido","peso do produto"],
  "Dimensões": ["dimensoes do produto"],
  "Modelo": ["modelo"],
};
const canonico = new Map<string,string>();
for (const [campo, aliases] of Object.entries(grupos)) for (const x of [campo,...aliases]) canonico.set(chave(x),campo);
function campoCanonico(s: string) { return canonico.get(chave(s)); }
function existeCampo(texto: string, campo: string) {
  // Preservar ficha original, inclusive valores que possam ser ambíguos ou contraditórios.
  return texto.split(/\r?\n/).some(l => {
    l=l.trim().replace(/^[-•*]\s*/,"");
    const i=l.indexOf(":");
    if(i>=0) return campoCanonico(l.slice(0,i))===campo;
    const prefixo=chave(l);
    return [campo,...(grupos[campo]??[])].some(k=>prefixo===chave(k)||prefixo.startsWith(chave(k)+" "));
  });
}
function valorAceitavel(s: string) {
  return s.length>0 && s.length<=180 && !/^(?:não informado|nao informado|n\/a|consulte|[-–—])/i.test(s) && !/https?:\/\//i.test(s) &&
  !/\b(?:a confirmar|não confirmado|nao confirmado|verifique|consulte|pode variar|dependendo da versão|ou mais|opcional)\b/i.test(s);
}
function explicitamente(campo:string, v:string) {
  // Só recuperar fatos identificáveis, não frases genéricas de marketing.
  const regras:Record<string,RegExp> = {
    "Memória RAM": /\b\d+(?:[.,]\d+)?\s*GB\b/i,
    "Armazenamento": /\b\d+(?:[.,]\d+)?\s*(?:GB|TB)\b/i,
    "Resolução": /\b(?:\d{3,4}\s*[x×]\s*\d{3,4}|\d{3,4}p|4K|8K|Full HD|HD\+|QHD|UHD|2K)\b/i,
    "Tela": /\d+(?:[.,]\d+)?\s*(?:["″]|polegadas|pol\b)|\b(?:AMOLED|OLED|LCD|IPS|TFT|QLED)\b/i,
    "Taxa de atualização": /\b\d+(?:[.,]\d+)?\s*Hz\b/i,
    "Processador": /\b(?:Intel|AMD|Ryzen|Snapdragon|MediaTek|Dimensity|Exynos|Apple|Unisoc|Helio|Pentium|Celeron|Core|Tensor)\b/i,
    "Sistema operacional": /\b(?:Android|Windows|Linux|webOS|Tizen|Roku|VIDAA|Fire OS|Vega OS|iOS|macOS|ChromeOS)\b/i,
    "Wi-Fi": /\b(?:Wi[- ]?Fi|802\.11|2[.,]4\s*GHz|5\s*GHz|6\s*GHz)\b/i,
    "Bluetooth": /\b(?:Bluetooth|[45]\.[0-9])\b/i,
    "Bateria": /\b\d+(?:[.,]\d+)?\s*(?:mAh|Wh)\b/i,
    "Autonomia": /\b\d+(?:[.,]\d+)?\s*(?:horas?|dias?|h\b)/i,
    "HDR": /\b(?:HDR10|HDR10\+|HLG|Dolby Vision)\b/i,
    "Capacidade": /\b\d+(?:[.,]\d+)?\s*(?:L|litros?|kg|GB|TB|mAh)\b/i,
    "Tensão da oferta": /^(?:127\s*V|110\s*V|220\s*V|230\s*V|bivolt|100\s*[-–]\s*240\s*V)$/i,
    "Potência": /\b\d+(?:[.,]\d+)?\s*W\b/i,
    "Conexão": /\b(?:HDMI|USB|Bluetooth|Wi[- ]?Fi|Ethernet|P2|RJ45)\b/i,
    "Áudio": /\b(?:Dolby|DTS|estéreo|mono|\d+\s*W)\b/i,
    "Peso": /\b\d+(?:[.,]\d+)?\s*(?:kg|g)\b/i,
    "Dimensões": /\d+(?:[.,]\d+)?\s*[x×]\s*\d+/i,
  };
  return !!regras[campo]?.test(v);
}
function tipo(p: AuditProduto) {
  const n=chave(p.nome);
  if(p.categoria==="Smartphone") return ["Processador","Memória RAM","Armazenamento","Tela","Bateria","Sistema operacional"];
  if(p.categoria==="Notebook") return ["Processador","Memória RAM","Armazenamento","Tela","Sistema operacional"];
  if(p.categoria==="Smart TV") return ["Tela","Resolução","Taxa de atualização","Sistema operacional","HDR","Conexão","Áudio"];
  if(n.includes("fire tv stick")) return ["Processador","Memória RAM","Armazenamento","Resolução","Sistema operacional","Wi-Fi","Bluetooth","HDR","Conexão","Áudio"];
  if(/\bmonitor\b/.test(n)) return ["Tela","Resolução","Taxa de atualização","Conexão"];
  if(/\b(?:fone|headset|earbuds)\b/.test(n)) return ["Conexão"];
  if(/\b(?:smartwatch|smart band|pulseira inteligente)\b/.test(n)||p.categoria==="Wearables") return ["Tela","Autonomia","Bluetooth"];
  if(/\b(?:camera de seguranca|camera ip)\b/.test(n)) return ["Resolução","Conexão"];
  if(/\b(?:geladeira|refrigerador|freezer|micro ondas|air fryer)\b/.test(n)) return ["Capacidade","Tensão da oferta"];
  return [];
}
export function planejar(p: AuditProduto) {
  const anterior=p.fichaTecnica??"";
  const candidatos=new Map<string,CampoRecuperado[]>();
  function sugerir(campo:string, valor:string, origem:CampoRecuperado["origem"]) {
    valor=valor.trim().replace(/[.;]$/,"");
    if(existeCampo(anterior,campo)||!valorAceitavel(valor)||!explicitamente(campo,valor)) return;
    // Evitar variações, memória virtual, alternativas e alegações condicionais.
    if (/\b(?:virtual|expandida|expansível|expansivel|opções|opcoes|variantes)\b|\s+ou\s+/i.test(valor)) return;
    if(!candidatos.has(campo)) candidatos.set(campo,[]);
    candidatos.get(campo)!.push({campo,valor,origem});
  }
  for(const [origem,texto] of [["Destaques",p.destaques],["Descrição",p.descricao]] as const) {
    // Apenas pares com rótulo explícito; nunca interpretar parágrafos livres.
    for(const linha of (texto??"").split(/\r?\n/)) {
      const m=linha.trim().match(/^[-•*]?\s*([^:;.!?]{1,45}):\s*(.{1,180})$/);
      const campo=m&&campoCanonico(m[1]);
      if(campo && m) sugerir(campo,m[2],origem);
    }
  }
  const n=p.nome;
  function titulo(campo:string,regex:RegExp) {
    const m=n.match(regex); if(m) sugerir(campo,m[1],"Título");
  }
  if(["Smartphone","Notebook"].includes(p.categoria)) {
    if(!/virtual|expandida|expansível|expansivel|\d+\s*\+\s*\d+/i.test(n)) titulo("Memória RAM",/\b(\d+\s*GB)\s*(?:de\s+)?(?:RAM|DDR[345]|LPDDR[345]X?)\b/i);
    if(!/virtual|expandida|expansível|expansivel|\d+\s*\+\s*\d+/i.test(n) && !/\d+\s*GB\s*(?:de\s+)?RAM\b/i.test(n)) titulo("Memória RAM",/\b(?:RAM|memória RAM)\s*(?:de\s+)?(\d+\s*GB)\b/i);
    titulo("Armazenamento",/\b(\d+\s*(?:GB|TB))\s*(?:de\s+)?(?:SSD|armazenamento)\b/i);
    if(!/\d+\s*(?:GB|TB)\s*(?:de\s+)?SSD\b/i.test(n)) titulo("Armazenamento",/\bSSD\s*(?:de\s+)?(\d+\s*(?:GB|TB))\b/i);
    if(p.categoria==="Smartphone") titulo("Bateria",/\b(\d[\d.,]*\s*mAh)\b/i);
  }
  if(["Smart TV","Notebook","Smartphone","Wearables"].includes(p.categoria)||/\bmonitor\b/i.test(n)) {
    titulo("Tela",/(\b\d{1,2}(?:[.,]\d{1,2})?\s*(?:polegadas|pol\b|["″]))/i);
    if(p.categoria!=="Smartphone"&&p.categoria!=="Wearables") titulo("Resolução",/\b(Full HD|4K|8K|QHD|UHD)\b/i);
    titulo("Taxa de atualização",/\b(\d{2,3}\s*Hz)\b/i);
  }
  if(["Eletrodomésticos","Casa Inteligente"].includes(p.categoria)&&/\b(?:geladeira|refrigerador|freezer|micro[- ]ondas|air fryer)\b/i.test(n)) {
    titulo("Capacidade",/\b(\d+(?:[.,]\d+)?\s*(?:L|litros?))\b/i);
    titulo("Tensão da oferta",/\b((?:110|127|220|230)\s*V|bivolt)\b/i);
  }
  // Não preencher se duas afirmações explícitas divergirem; ignorar diferença apenas de espaço/caixa.
  const adicionados=[...candidatos.values()].filter(x=>new Set(x.map(v=>v.valor.toLowerCase().replace(/\s+/g,""))).size===1).map(x=>x[0]);
  const ficha=adicionados.length?[anterior.trimEnd(),...adicionados.map(x=>x.campo+": "+x.valor)].filter(Boolean).join("\n"):anterior;
  const contagem=anterior.split(/\r?\n/).filter(l=>/^\s*[^:]+:\s*\S/.test(l)).length;
  return {id:p.id,nome:p.nome,categoria:p.categoria,adicionados,ficha,contagem,pendentes:tipo(p).filter(c=>!existeCampo(ficha,c)),
    semPositivos:!p.pontosPositivos?.trim()};
}
