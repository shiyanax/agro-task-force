import type { Metadata } from 'next';
import './globals.css';
import AccessProvider from './AccessProvider';
export const metadata: Metadata = { title: 'Agronat | Task Force', description: 'Maldives agricultural monitoring and hotline operations' };
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body><AccessProvider>{children}</AccessProvider></body></html>}