import type { Metadata, Viewport } from 'next';
import './globals.css';
import AccessProvider from './AccessProvider';
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#153e34'};
export const metadata: Metadata = {
  metadataBase: new URL('https://agro-task-force.vercel.app'),
  title: 'Agronat | Task Force',
  description: 'Maldives agricultural monitoring and hotline operations',
  openGraph: {
    type: 'website',
    url: 'https://agro-task-force.vercel.app',
    siteName: 'Agronat Task Force',
    title: 'Agronat | Task Force',
    description: 'Maldives agricultural monitoring and hotline operations',
    images: [{url: '/agronat-share.png', width: 1200, height: 630, alt: 'Agro National Task Force'}],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Agronat | Task Force',
    description: 'Maldives agricultural monitoring and hotline operations',
    images: ['/agronat-share.png'],
  },
};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body><AccessProvider>{children}</AccessProvider></body></html>}
