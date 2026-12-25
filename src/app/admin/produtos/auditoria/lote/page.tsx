"use client";
import Link from "next/link";
import { useState } from "react";
type Item = {id:number; nome:string; fichaAnterior:string|null; fichaProposta:string; fontes:string[]};
type Resultado = {id:number;nome:string;estado:string};
export default function ImportarLote(){
  const [texto,setTexto]=useState("");
  const [previa,setPrevia]=useState<Item[]>([]);
  const [resultado,setResultado]=useState<Resultado[]>([]);
  const [gravavel,setGravavel]=useState(false);
  const [ocupado,setOcupado]=useState(false);
  const [erro,setErro]=useState("");
  function ler():Item[] {
    const d=JSON.parse(texto);
    const itens=Array.isArray(d)?d:d?.itens;
    if(!Array.isArray(itens)||!itens.length||itens.length>20) throw new Error("Informe de 1 a 20 produtos.");
    return itens.map(x=>({id:x.id,nome:x.nome,fichaAnterior:x.fichaAnterior,fichaProposta:x.fichaProposta,fontes:x.fontes}));
  }
  async function enviar(acao:"prever"|"gravar",itens:Item[]) {
    setOcupado(true);setErro("");
    try {
      const r=await fetch("/api/admin/auditoria-produtos/lote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({acao,itens})});
      const d=await r.json();
      if(!r.ok)throw new Error(d.erro||"Falha no lote.");
      setResultado(d.resultados);setGravavel(d.permiteGravacao);
      if(acao==="prever")setPrevia(itens);else setPrevia([]);
    }catch(e){setErro(e instanceof Error?e.message:"Falha no lote.");setPrevia([]);}
    finally{setOcupado(false);}
  }
  function conferir(){setErro("");setPrevia([]);setResultado([]);try{void enviar("prever",ler());}catch(e){setErro(e instanceof Error?e.message:"JSON inválido.");}}
  const prontos=previa.filter(x=>resultado.some(y=>y.id===x.id&&y.estado==="pronto"));
  function gravar(){if(!gravavel||!prontos.length)return;if(!window.confirm("Gravar somente a ficha técnica dos "+prontos.length+" produtos prontos? Preços, links e outros dados não serão alterados."))return;void enviar("gravar",prontos);}
  return <main className="mx-auto max-w-5xl p-5 text-slate-900">
    <Link href="/admin/produtos/auditoria" className="text-blue-700">← Auditoria de fichas técnicas</Link>
    <h1 className="mt-4 text-3xl font-bold">Importar lote revisado</h1>
    <p className="mt-2 text-slate-600">Cole um lote JSON de até 20 produtos com ficha anterior, proposta e fontes. A prévia identifica divergências. Somente fichas técnicas correspondentes serão alteradas.</p>
    <label className="mt-5 block font-semibold" htmlFor="lote">Lote JSON</label>
    <textarea id="lote" rows={12} className="mt-2 w-full rounded border p-3 font-mono text-sm" value={texto} disabled={ocupado} onChange={e=>{setTexto(e.target.value);setPrevia([]);setResultado([]);setErro("");}} placeholder='{"itens":[{"id":1,"nome":"Produto","fichaAnterior":"Tela: ...","fichaProposta":"Tela: ...","fontes":["https://..."]}]}'/>
    <div className="my-4 flex flex-wrap gap-3">
      <button className="rounded border border-blue-500 p-3 text-blue-700 disabled:opacity-50" disabled={ocupado||!texto.trim()} onClick={conferir}>Conferir lote</button>
      <button className="rounded bg-blue-700 p-3 text-white disabled:opacity-50" disabled={ocupado||!gravavel||!prontos.length} onClick={gravar}>Gravar fichas prontas ({prontos.length})</button>
    </div>
    {ocupado&&<p role="status">Processando lote…</p>}
    {erro&&<p role="alert" className="rounded bg-red-50 p-3">{erro}</p>}
    {resultado.length>0&&<section aria-label="Resultado do lote" className="mt-5 space-y-3"><h2 className="text-xl font-semibold">Resultado</h2>
      <p role="status">{resultado.filter(x=>x.estado==="atualizado").length} atualizados · {resultado.filter(x=>x.estado==="já atualizado").length} já atualizados · {resultado.filter(x=>x.estado==="pronto").length} prontos · {resultado.filter(x=>!["atualizado","já atualizado","pronto"].includes(x.estado)).length} impedidos</p>
      {resultado.map(r=>{const x=previa.find(i=>i.id===r.id);return <article key={r.id} className="rounded-xl border p-4"><h3 className="font-semibold">#{r.id} · {r.nome}</h3><p className="font-medium">{r.estado}</p>{x&&<details className="mt-2"><summary>Conferir ficha anterior, nova ficha e fontes</summary><div className="grid gap-4 md:grid-cols-2"><div><h4>Anterior</h4><pre className="whitespace-pre-wrap text-sm">{x.fichaAnterior??"(vazia)"}</pre></div><div><h4>Proposta</h4><pre className="whitespace-pre-wrap text-sm">{x.fichaProposta}</pre></div></div><ul className="break-all text-sm">{x.fontes.map(f=><li key={f}>{f}</li>)}</ul></details>}<Link className="text-blue-700 text-sm" target="_blank" href={"/produtos/"+r.id}>Ver produto no site</Link></article>})}
    </section>}
  </main>
}
