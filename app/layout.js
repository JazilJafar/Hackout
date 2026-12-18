import './globals.css';

export const metadata = {
  title: 'HACKOUT | Hack Club',
  description: 'Build a fun project about health, fitness or sports, and we\'ll mail you gear. A Hack Club YSWS for teens.',
  icons: { icon: '/assets/favicon.svg' },
};

export const viewport = { themeColor: '#fbf8f1' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Figtree:wght@400..800&family=Oswald:wght@500..700&family=Permanent+Marker&family=Saira:wdth,wght@50..125,400..900&family=Ultra&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
