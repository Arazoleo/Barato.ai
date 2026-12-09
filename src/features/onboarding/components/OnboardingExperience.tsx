"use client";

import { useState } from "react";
import { WelcomeScreen } from "./WelcomeScreen";
import { OnboardingChat } from "./OnboardingChat";

/**
 * Alterna entre a tela inicial e o chat de credenciamento.
 * Começa na tela inicial; o botão "Fazer cadastro" abre a conversa.
 * Quem veio do convite de um pedido (`convite` é o token) já começa na conversa.
 */
export function OnboardingExperience({ convite }: { convite?: string }) {
  const [started, setStarted] = useState(convite !== undefined);

  if (!started) {
    return <WelcomeScreen onStart={() => setStarted(true)} />;
  }
  return <OnboardingChat convite={convite} onFinish={() => setStarted(false)} />;
}
