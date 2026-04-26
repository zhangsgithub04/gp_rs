import type { Metadata } from 'next';
import { Space_Grotesk } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Degree Progression Explorer',
  description:
    'Interactive undirected graph evolution simulator using the Degree Progression Function μ',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className={`${spaceGrotesk.className} h-full bg-slate-900`}>
        {children}
      </body>
    </html>
  );
}
