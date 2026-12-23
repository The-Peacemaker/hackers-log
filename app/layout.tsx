import type { Metadata } from 'next';
import { Instrument_Serif, Inter, JetBrains_Mono, Anton } from 'next/font/google';
import './globals.css';
import SiteHeader from '@/components/Header';
import SiteFooter from '@/components/Footer';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-display',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: "Benedict's Notebook",
    template: "%s — Benedict's Notebook",
  },
  description:
    'Writings on vulnerability research, systems architecture, open source, and the craft of building software that lasts.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable} ${anton.variable}`}
    >
      <head>
        <link rel="stylesheet" href="https://www.nerdfonts.com/assets/css/webfont.css" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css"
        />
        <meta name="color-scheme" content="dark light" />
        <meta name="theme-color" content="#0B0B0C" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  // Dark is the default for everyone. Light only applies when
                  // the reader explicitly chose it via the theme toggle.
                  var t = localStorage.getItem('notebook-theme');
                  if (t === 'light') {
                    document.documentElement.classList.remove('dark');
                  } else {
                    document.documentElement.classList.add('dark');
                  }
                } catch (e) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SiteHeader />
        <div className="flex-1 w-full" id="main-content">
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
