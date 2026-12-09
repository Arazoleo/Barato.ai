import { redirect } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/layout/AppShell";
import { buscarConta } from "@/features/account/lib/sessao";
import { linkDoConvite } from "@/features/invites/lib/texto";
import { OnboardingExperience } from "@/features/onboarding/components/OnboardingExperience";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ convite?: string | string[] }> }) {
  const { convite } = await searchParams;
  const token = z.uuid().safeParse(convite).data;
  if (await buscarConta()) {
    redirect(token ? linkDoConvite(token) : "/dashboard");
  }
  return (
    <AppShell>
      <OnboardingExperience convite={token} />
    </AppShell>
  );
}
