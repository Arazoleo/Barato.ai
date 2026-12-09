import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Endereços de antes de as pastas irem para o inglês.
  redirects: async () => [
    { source: "/pedidos/novo", destination: "/orders/new", permanent: false },
    { source: "/pedidos/:token", destination: "/orders/:token", permanent: false },
  ],
};

export default nextConfig;
