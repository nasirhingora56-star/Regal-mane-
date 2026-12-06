import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'REGAL MANE | Luxury Men’s Grooming Lounge',
  description:
    'Ultra-luxury men’s salon & grooming system with guided booking, Gujarati voice assistant, live queue, and big screen showcase.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-obsidian text-ivory antialiased">
        {children}
      </body>
    </html>
  );
}

