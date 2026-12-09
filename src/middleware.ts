import { NextResponse, type NextRequest } from "next/server";
import { criarClienteAuth } from "@/lib/supabase/auth";

/** Renova a sessão vencida: páginas não conseguem gravar cookies. As rotas da API renovam sozinhas. */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = criarClienteAuth(
    () => request.cookies.getAll(),
    (cookies) => {
      cookies.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    },
  );
  try {
    await supabase.auth.getClaims();
  } catch (error) {
    console.error("[conta] falha ao renovar a sessão", error);
  }
  return response;
}

export const config = {
  runtime: "nodejs",
  matcher: ["/", "/login", "/dashboard", "/conversations", "/notifications", "/suppliers", "/radar", "/orders/:path*", "/invite/:path*"],
};
