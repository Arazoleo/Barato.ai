import { z } from "zod";

/** Regras de senha segura, mostradas no cadastro e conferidas de novo no servidor. */
export const regrasDaSenha = [
  { texto: "8 caracteres ou mais", atende: (senha: string) => senha.length >= 8 },
  { texto: "Uma letra maiúscula", atende: (senha: string) => /\p{Lu}/u.test(senha) },
  { texto: "Uma letra minúscula", atende: (senha: string) => /\p{Ll}/u.test(senha) },
  { texto: "Um número", atende: (senha: string) => /\d/.test(senha) },
  { texto: "Um símbolo, como ! @ # ou -", atende: (senha: string) => /[^\p{L}\p{N}\s]/u.test(senha) },
];

export const senhaSegura = (senha: string) => regrasDaSenha.every(({ atende }) => atende(senha));

/** O limite de 72 é do bcrypt, que o Supabase usa. */
export const senhaSchema = z
  .string({ error: "Crie uma senha." })
  .max(72, "Use até 72 caracteres na senha.")
  .refine(senhaSegura, "A senha precisa de 8 caracteres, com maiúscula, minúscula, número e símbolo.");
