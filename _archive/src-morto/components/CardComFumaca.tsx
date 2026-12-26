import React from "react";
import SmokeCard from "@/components/ui/smoke-card";

export function CardComFumaca() {
    return (
        <SmokeCard className="relative w-full max-w-sm rounded-2xl backdrop-blur-md p-8 transition-all duration-300 hover:border-white/20">
            {/* Camada superior para o conteúdo (z-10 para ficar acima do efeito) */}
            <div className="relative z-10 flex flex-col items-start gap-4 h-full pointer-events-auto">
                {/* Decoração / Ícone */}
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white shadow-inner backdrop-blur-sm">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-6 h-6 opacity-90"
                    >
                        <path d="m12 14 4-4"></path>
                        <path d="M3.34 19a10 10 0 1 1 17.32 0"></path>
                    </svg>
                </div>

                {/* Título e Descrição com fonte monoespaçada */}
                <div className="mt-2 flex-grow">
                    <h3 className="font-mono text-2xl font-bold tracking-tight text-white mb-3">
                        Premium Feature
                    </h3>
                    <p className="font-mono text-sm leading-relaxed text-zinc-300">
                        Acesse estatísticas avançadas e tenha mais controle. O futuro da organização com monitoramento contínuo em tempo real.
                    </p>
                </div>

                {/* Botão interativo */}
                <button className="mt-6 w-full md:w-auto inline-flex items-center justify-center rounded-lg bg-white text-black px-6 py-2.5 font-mono text-sm font-semibold transition-all duration-300 hover:bg-zinc-200 hover:shadow-[0_0_15px_rgba(255,255,255,0.4)] active:scale-95 cursor-pointer">
                    Saiba Mais
                </button>
            </div>
        </SmokeCard>
    );
}

export default CardComFumaca;
