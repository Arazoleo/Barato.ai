import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authDoPedido } from "@/features/account/lib/sessao";

export async function POST() {
  // Só neste aparelho.
  await (await authDoPedido()).signOut({ scope: "local" });
  // Se o Supabase não respondeu, os cookies continuam lá: apaga de qualquer jeito.
  const jar = await cookies();
  jar.getAll().filter(({ name }) => name.startsWith("sb-")).forEach(({ name }) => jar.delete(name));
  return NextResponse.json({ ok: true });
}
