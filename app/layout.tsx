import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Vigil — Know who\'s leaving before they do',
  description: 'Vigil monitors your SaaS users and flags who\'s about to cancel — days before they do.',
  icons: {
    icon: [
      {
        url: '/logo-icon.png',
        type: 'image/png',
        sizes: '512x512',
      },
    ],
    shortcut: '/logo-icon.png',
    apple: '/logo-icon.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0 }}>
        {children}
      </body>
    </html>
  )
}
