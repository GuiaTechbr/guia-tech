import test from "node:test";
import assert from "node:assert/strict";
import { especificacoesComparacao as parse } from "../../src/lib/comparison-products.ts";
const fire = fichaTecnica => parse({nome:"Amazon Fire TV Stick HD",categoria:"TV e Streaming",fichaTecnica});
test("normaliza resoluções e separa HDR e codecs sem inventar valores",()=>{
 const f=fire("Resoluções: 1080p\nArmazenamento interno: 8 GB\nVídeo: HDR10, HDR10+, HLG, H.265, H.264, VP9\nPortas: HDMI e micro-USB\nWi-Fi: Wi-Fi 5\nControle: Alexa");
 assert.equal(f.get("resolucao").valor,"1080p");
 assert.equal(f.get("armazenamento").valor,"8 GB");
 assert.equal(f.get("hdr").valor,"HDR10, HDR10+, HLG");
 assert.equal(f.get("codecs de video").valor,"H.265, H.264, VP9");
 assert.equal(f.get("conexao a tv").valor,"HDMI");
 assert.equal(f.get("portas").valor,"HDMI e micro-USB");
 assert.equal(f.get("controle remoto").valor,"Alexa");
 assert.ok(!f.has("memoria ram"));
});
test("RAM física não é RAM virtual; ausências permanecem ausências",()=>{
 const f=parse({nome:"Celular",categoria:"Smartphone",fichaTecnica:"RAM: 8 GB\nRAM virtual: 4 GB\nResolução: Não informado\nSistema: Android 15"});
 assert.equal(f.get("memoria ram").valor,"8 GB");
 assert.equal(f.get("ram virtual").valor,"4 GB");
 assert.equal(f.get("sistema operacional").valor,"Android 15");
 assert.ok(!f.has("resolucao"));
});
test("fichas antigas sem dois-pontos recuperam prefixos explícitos",()=>{
 const f=parse({nome:"Notebook",categoria:"Notebook",fichaTecnica:"Processador Intel Core i5; Memória RAM 8 GB; Wi-Fi 6; Cabo incluso"});
 assert.equal(f.get("processador").valor,"Intel Core i5");
 assert.equal(f.get("memoria ram").valor,"8 GB");
 assert.equal(f.get("wi fi").valor,"6");
 assert.equal(f.get("outras informacoes").valor,"Cabo incluso");
});
test("não confunde voltagem, autonomia e potência nem remove informações",()=>{
 const f=parse({nome:"Geladeira",categoria:"Eletrodomésticos",fichaTecnica:"Voltagem: 127 V\nTipo de degelo: Frost Free\nCapacidade: 332 L"});
 assert.equal(f.get("tensao da oferta").valor,"127 V");
 assert.equal(f.get("degelo").valor,"Frost Free");
 assert.equal(f.get("capacidade").valor,"332 L");
});
