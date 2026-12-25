"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
type Item={id:number;nome:string;categoria:string;adicionados:{campo:string;valor:string;origem:string}[];contagem:number;pendentes:string[];semPositivos:boolean;versao:string};
export default function AuditoriaProdutos(){
  const [itens,setItens]=useState<Item[]>([]);
  const [categoria,setCategoria]=useState("");
  const [filtro,setFiltro]=useState("recuperar");
  const [selecionados,setSelecionados]=useState<number[]>([]);
  const [gravavel,setGravavel]=useState(false);
  const [carregando,setCarregando]=useState(true);
  const [mensagem,setMensagem]=useState("");
  const [erro,setErro]=useState("");
  const [salvando,setSalvando]=useState(false);
  async function carregar(limparErro=true){
    setCarregando(true); if(limparErro)setErro("");
    try {const r=await fetch("/api/admin/auditoria-produtos",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.erro||"Falha ao consultar.");setItens(d.itens);setGravavel(d.permiteGravacao);setSelecionados([]);}
    catch(e){setErro(e instanceof Error?e.message:"Falha ao consultar.");}finally{setCarregando(false);}
  }
  useEffect(()=>{void carregar()},[]);
  const visiveis=itens.filter(i=>(!categoria||categoria===i.categoria)&&(filtro==="todos"||(filtro==="recuperar"?i.adicionados.length>0:i.pendentes.length>0||i.contagem<5||i.semPositivos)));
  const elegiveis=visiveis.filter(i=>i.adicionados.length>0);
  const aprovar=itens.filter(i=>selecionados.includes(i.id)&&i.adicionados.length);
  async function salvar(){
    if(!aprovar.length||!gravavel)return;
    if(!window.confirm("Adicionar os campos selecionados a "+aprovar.length+" produtos? Os outros dados serão preservados."))return;
    setSalvando(true);setErro("");let atualizados=0,campos=0,falhas=0;
    try{
      for(let j=0;j<aprovar.length;j+=20){
        const r=await fetch("/api/admin/auditoria-produtos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({itens:aprovar.slice(j,j+20).map(i=>({id:i.id,versao:i.versao}))})});
        const d=await r.json();if(!r.ok)throw new Error(d.erro||"Falha na gravação.");
        for(const x of d.resultados){if(x.estado==="atualizado"){atualizados++;campos+=x.campos;}else falhas++;}
        setMensagem("Atualizados: "+atualizados+" produtos, "+campos+" campos. Não gravados: "+falhas+".");
      }
    }catch(e){setErro(e instanceof Error?e.message:"Falha na gravação.");}
    finally{setSalvando(false);await carregar(false);}
  }
  return <main className="mx-auto max-w-6xl p-5 text-slate-900">
    <Link href="/admin/produtos" className="text-blue-700">← Gerenciar produtos</Link>
    <h1 className="mt-4 text-3xl font-bold">Auditoria de fichas técnicas</h1>
    <Link href="/admin/produtos/auditoria/lote" className="mt-3 inline-block rounded-lg border border-blue-200 px-4 py-2 font-semibold text-blue-700">Importar lote revisado</Link>
    <p className="mt-2 text-slate-600">Revise os dados recuperáveis do próprio cadastro antes de gravar. Os demais campos precisam de confirmação independente; as sugestões não equivalem à verificação do fabricante.</p>
    <div className="my-5 grid gap-3 sm:grid-cols-4">
      {[["Produtos",itens.length],["Com sugestões",itens.filter(i=>i.adicionados.length).length],["Revisão necessária",itens.filter(i=>i.pendentes.length||i.contagem<5||i.semPositivos).length],["Sem pontos positivos",itens.filter(i=>i.semPositivos).length]].map(([nome,n])=><div key={nome} className="rounded-xl border bg-white p-4"><div className="text-sm text-slate-600">{nome}</div><strong className="text-2xl">{n}</strong></div>)}
    </div>
    <div className="flex flex-wrap gap-3 items-center">
      <label>Categoria <select className="rounded border p-2" value={categoria} onChange={e=>setCategoria(e.target.value)}><option value="">Todas</option>{[...new Set(itens.map(i=>i.categoria))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Mostrar <select className="rounded border p-2" value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="recuperar">Sugestões recuperáveis</option><option value="pendentes">Revisão necessária</option><option value="todos">Todos</option></select></label>
      <button className="rounded border p-2" disabled={salvando||carregando} onClick={()=>setSelecionados([...new Set([...selecionados,...elegiveis.map(i=>i.id)])])}>Selecionar sugestões visíveis</button>
      <button className="rounded border p-2" disabled={salvando} onClick={()=>setSelecionados([])}>Limpar seleção</button>
      <button className="rounded bg-blue-700 p-2 text-white disabled:opacity-50" disabled={!gravavel||salvando||carregando||!aprovar.length} onClick={salvar}>Gravar selecionados ({aprovar.length})</button>
    </div>
    {mensagem&&<p role="status" className="my-3 rounded bg-emerald-50 p-3">{mensagem}</p>}
    {erro&&<p role="alert" className="my-3 rounded bg-red-50 p-3">{erro}</p>}
    {carregando?<p className="my-4">Consultando catálogo…</p>:<p className="my-4">{visiveis.length} produtos no filtro.</p>}
    <div className="space-y-3">{visiveis.map(i=><article key={i.id} className="rounded-xl border bg-white p-4">
      <div className="flex gap-3 items-start"><input type="checkbox" aria-label={"Selecionar "+i.nome} checked={selecionados.includes(i.id)} disabled={!i.adicionados.length||salvando} onChange={e=>setSelecionados(old=>e.target.checked?[...old,i.id]:old.filter(x=>x!==i.id))}/><div><h2 className="font-semibold">{i.nome}</h2><p className="text-sm text-slate-600">#{i.id} · {i.categoria} · {i.contagem} campos com rótulo</p></div><Link className="ml-auto text-blue-700 text-sm" href={"/produtos/"+i.id} target="_blank">Ver produto</Link></div>
      {i.adicionados.length>0&&<ul className="ml-7 mt-2 text-sm">{i.adicionados.map(c=><li key={c.campo} className="text-emerald-800">{c.campo}: {c.valor} ({c.origem})</li>)}</ul>}
      {(i.pendentes.length>0||i.contagem<5||i.semPositivos)&&<p className="ml-7 mt-2 text-sm text-amber-800">Revisar: {[...i.pendentes,...(i.contagem<5?["ficha resumida"]:[]),...(i.semPositivos?["pontos positivos"]:[])].join(", ")}.</p>}
    </article>)}</div>
  </main>
}