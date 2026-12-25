import { revalidatePath } from "next/cache";
import { getAdminLogado } from "@/lib/admin-auth";
import { podeGravarBanco, AVISO_BANCO_LOCAL } from "@/lib/database-config";
import prisma from "@/lib/prisma";
import { z } from "zod";

export const dynamic = "force-dynamic";
const fonte = z.string().max(2048).refine(s => {
  try { const u = new URL(s); return u.protocol === "https:" && !u.username && !u.password; }
  catch { return false; }
});
const itemSchema = z.object({
  id: z.number().int().positive(),
  nome: z.string().min(1).max(500),
  fichaAnterior: z.string().max(20000).nullable(),
  fichaProposta: z.string().min(1).max(20000).refine(x=>!!x.trim() && x.split(/\r?\n/).some(l=>/^\s*[^:]+:\s*\S/.test(l))),
  fontes: z.array(fonte).min(1).max(15)
});
const entrada = z.object({
  acao: z.enum(["prever","gravar"]),
  itens: z.array(itemSchema).min(1).max(20).refine(xs => new Set(xs.map(x=>x.id)).size===xs.length)
});

export async function POST(req: Request) {
  if (!(await getAdminLogado())) return Response.json({erro:"Sessão expirada. Entre novamente no ADM."},{status:401});
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({erro:"Formato inválido."},{status:415});
  const parsed = entrada.safeParse(await req.json().catch(()=>null));
  if (!parsed.success) return Response.json({erro:"Lote inválido: use até 20 IDs distintos, nome, ficha anterior, proposta e fontes HTTPS."},{status:400});
  const {acao,itens} = parsed.data;
  if (acao==="gravar" && !podeGravarBanco()) return Response.json({erro:AVISO_BANCO_LOCAL},{status:503});
  const resultados:{id:number;nome:string;estado:string}[]=[];
  for (const item of itens) {
    const p = await prisma.produto.findUnique({where:{id:item.id},select:{id:true,nome:true,fichaTecnica:true}});
    if (!p) { resultados.push({id:item.id,nome:item.nome,estado:"não encontrado"}); continue; }
    if (p.nome!==item.nome) { resultados.push({id:item.id,nome:item.nome,estado:"nome divergente"}); continue; }
    if (p.fichaTecnica===item.fichaProposta) { resultados.push({id:item.id,nome:item.nome,estado:"já atualizado"}); continue; }
    if (p.fichaTecnica!==item.fichaAnterior) { resultados.push({id:item.id,nome:item.nome,estado:"ficha anterior divergente"}); continue; }
    if (acao==="prever") { resultados.push({id:item.id,nome:item.nome,estado:"pronto"}); continue; }
    try {
      const {count}=await prisma.produto.updateMany({where:{id:item.id,nome:item.nome,fichaTecnica:item.fichaAnterior},data:{fichaTecnica:item.fichaProposta}});
      resultados.push({id:item.id,nome:item.nome,estado:count===1?"atualizado":"ficha anterior divergente"});
    } catch { resultados.push({id:item.id,nome:item.nome,estado:"falha na gravação"}); }
  }
  if (resultados.some(r=>r.estado==="atualizado")) {
    revalidatePath("/"); revalidatePath("/ofertas"); revalidatePath("/busca"); revalidatePath("/favoritos"); revalidatePath("/comparar");
    revalidatePath("/categoria/[nome]","page"); revalidatePath("/produtos/[id]","page");
  }
  return Response.json({resultados,permiteGravacao:podeGravarBanco()},{headers:{"Cache-Control":"no-store"}});
}
