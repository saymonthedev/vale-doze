import type { MetadataRoute } from 'next'

/** Instalado na tela inicial, abre em tela cheia e direto no que a pessoa usa. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Vale Doze',
    short_name: 'Vale Doze',
    description: 'Marcador de Truco Paulista ao vivo, com o ranking do seu grupo.',
    lang: 'pt-BR',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#0a231b',
    theme_color: '#0a231b',
    categories: ['games', 'sports'],
    icons: [
      { src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icone-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icone-mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Nova partida', url: '/nova', icons: [{ src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png' }] },
      { name: 'Meus grupos', url: '/grupos', icons: [{ src: '/icons/icone-192.png', sizes: '192x192', type: 'image/png' }] },
    ],
  }
}
