import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { Toaster } from '@/components/ui/toaster'
import { siteUrl } from '@/lib/site'
import './globals.css'

const archivo = localFont({
  src: './fonts/archivo-latin.woff2',
  variable: '--font-archivo',
  weight: '100 900',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Vale Doze · marcador de Truco Paulista', template: '%s · Vale Doze' },
  description:
    'Placar de Truco Paulista ao vivo no celular: uma pessoa marca, todo mundo acompanha, e cada partida vira ranking do grupo.',
  applicationName: 'Vale Doze',
  appleWebApp: { capable: true, title: 'Vale Doze', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
  openGraph: { type: 'website', locale: 'pt_BR', siteName: 'Vale Doze', url: '/' },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a231b',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={archivo.variable}>
      <body className="font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
