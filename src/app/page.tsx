import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { buscarConta } from "@/features/account/lib/sessao";
import { OnboardingExperience } from "@/features/onboarding/components/OnboardingExperience";

export default async function OnboardingPage() {
  if (await buscarConta()) {
    redirect("/dashboard");
  }
  return (
    <AppShell>
      <OnboardingExperience />
    </AppShell>
  );
}
