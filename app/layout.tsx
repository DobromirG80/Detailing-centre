import type { Metadata, Viewport } from 'next'
import type { CSSProperties } from 'react'
import { studio } from '@/config/site'
import { validateStudioConfig } from '@/config/validate'
import '@fontsource-variable/manrope'
import './globals.css'
import './studio.css'
import './inquiry.css'

validateStudioConfig()

const { seo } = studio
const background = studio.theme['--background']
const backgroundRgb = [1, 3, 5].map((offset) => Number.parseInt(background.slice(offset, offset + 2), 16)).join(',')
const themeStyle = { ...studio.theme, '--background-rgb': backgroundRgb }
export const metadata: Metadata = {
  icons: { icon: seo.icon },
}

export const viewport: Viewport = { colorScheme: 'dark', themeColor: background, width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="bg" className="dark" style={themeStyle as CSSProperties}><body className="antialiased">{children}</body></html>
}
