import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getAdminLogado } from "@/lib/admin-auth";
import { podeGravarBanco, AVISO_BANCO_LOCAL } from "@/lib/database-config";
import prisma from "@/lib/prisma";
import { planejar } from "@/lib/auditoria-produtos";
import { z } from "zod";
export const dynamic = "force-dynamic";
const selecao = { id:true,nome:true,categoria:true,fichaTecnica:true,destaques:true,descricao:true,pontosPositivos:true } as const;
const digest = (p: ReturnType<typeof planejar>) => createHash("sha256").update(JSON.stringify(p)).digest("hex");
const entrada = z.object({ itens:z.array(z.object({id:z.number().int().positive(),versao:z.string().regex(/^[a-f0-9]{64}$/)})).min(1).max(20) });
export async function GET() {
  if(!(await getAdminLogado())) return Response.json({erro:"Sessão expirada. Entre novamente no ADM."},{status:401});
  const produtos=await prisma.produto.findMany({select:selecao,orderBy:{id:"asc"}});
  const itens=produtos.map(p=>{const plano=planejar(p); const {ficha,...resumo}=plano; return {...resumo,versao:digest(plano)};});
  return Response.json({itens,permiteGravacao:podeGravarBanco()},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(req:Request) {
  if(!(await getAdminLogado())) return Response.json({erro:"Sessão expirada. Entre novamente no ADM."},{status:401});
  if(!podeGravarBanco()) return Response.json({erro:AVISO_BANCO_LOCAL},{status:503});
  if(!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({erro:"Formato inválido."},{status:415});
  const parsed=entrada.safeParse(await req.json().catch(()=>null));
  if(!parsed.success) return Response.json({erro:"Seleção inválida."},{status:400});
  const resultados:{id:number;estado:string;campos:number}[]=[];
  for(const item of parsed.data.itens) {
    const p=await prisma.produto.findUnique({where:{id:item.id},select:selecao});
    if(!p) {resultados.push({id:item.id,estado:"não encontrado",campos:0});continue;}
    const plano=planejar(p);
    if(!plano.adicionados.length||digest(plano)!==item.versao) {resultados.push({id:item.id,estado:"prévia alterada",campos:0});continue;}
    try {
      const {count}=await prisma.produto.updateMany({where:{id:p.id,nome:p.nome,categoria:p.categoria,fichaTecnica:p.fichaTecnica,destaques:p.destaques,descricao:p.descricao,pontosPositivos:p.pontosPositivos},data:{fichaTecnica:plano.ficha}});
      resultados.push({id:p.id,estado:count?"atualizado":"prévia alterada",campos:count?plano.adicionados.length:0});
    } catch {resultados.push({id:p.id,estado:"falha na gravação",campos:0});}
  }
  if(resultados.some(r=>r.estado==="atualizado")) {
    revalidatePath("/");revalidatePath("/ofertas");revalidatePath("/busca");revalidatePath("/favoritos");revalidatePath("/comparar");revalidatePath("/categoria/[nome]","page");revalidatePath("/produtos/[id]","page");
  }
  return Response.json({resultados});
}