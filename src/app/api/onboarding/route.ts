import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  resolveKind,
  toAddressRows,
  toRestaurantRow,
  toSupplierRow,
  type RestaurantRow,
  type SupplierRow,
} from "@/features/onboarding/lib/mapToDb";
import type { Answers } from "@/features/onboarding/types";

interface Payload {
  answers?: Answers;
}

export async function POST(request: Request) {
  let body: Payload;
  try {
    body = (await request.json()) as Payload;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const answers = body.answers;
  if (!answers || typeof answers !== "object") {
    return NextResponse.json({ error: "Respostas ausentes." }, { status: 400 });
  }

  const kind = resolveKind(answers);
  if (!kind) {
    return NextResponse.json({ error: "Tipo de conta inválido." }, { status: 400 });
  }

  const supabase = getSupabaseServer();
  const row = kind === "fornecedor" ? toSupplierRow(answers) : toRestaurantRow(answers);

  // Validação mínima dos campos obrigatórios (NOT NULL no schema).
  if (!row.nome || !row.cnpj || !row.responsavel || !row.telefone || !row.email) {
    return NextResponse.json({ error: "Campos obrigatórios ausentes." }, { status: 400 });
  }

  const { data: inserted, error } =
    kind === "fornecedor"
      ? await supabase.from("suppliers").insert(row as SupplierRow).select("id").single()
      : await supabase.from("restaurants").insert(row as RestaurantRow).select("id").single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: "Falha ao gravar o cadastro." },
      { status: 500 },
    );
  }

  const ownerId = (inserted as { id: string }).id;
  const addresses = toAddressRows(answers);
  if (addresses.length > 0) {
    const ownerType = kind === "fornecedor" ? "supplier" : "restaurant";
    const { error: addrError } = await supabase.from("addresses").insert(
      addresses.map((a) => ({ ...a, owner_type: ownerType, owner_id: ownerId })),
    );
    if (addrError) {
      return NextResponse.json(
        { error: "Cadastro gravado, mas falhou ao salvar os endereços." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ id: ownerId, tipo: kind }, { status: 201 });
}
