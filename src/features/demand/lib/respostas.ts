import { NextResponse } from "next/server";

export const erro = (error: string, status: number) => NextResponse.json({ error }, { status });

export const semFornecedor = () => erro("Entre com a conta do fornecedor para continuar.", 401);
