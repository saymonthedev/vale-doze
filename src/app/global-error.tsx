'use client'

import './globals.css'

/** Último recurso: a moldura do aplicativo inteiro falhou, então esta página se vira sozinha. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body className="grid min-h-dvh place-items-center px-6 text-center font-sans">
        <title>Vale Doze</title>
        <main>
          <h1 className="text-3xl font-bold">O aplicativo não abriu</h1>
          <p className="mx-auto mt-3 max-w-[36ch] text-fog">Pode ter sido a internet ou o servidor. O que já foi marcado está guardado.</p>
          <button type="button" onClick={() => retry()} className="mt-7 h-13 rounded-xl bg-ivory px-6 font-bold text-ink">
            Tentar de novo
          </button>
        </main>
      </body>
    </html>
  )
}
