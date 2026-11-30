import './globals.css';
export const metadata = { title: 'Student Records', description: 'Add and manage student records' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0f766e' };
export default function RootLayout({ children }) {
  return (<html lang="en"><body>{children}</body></html>);
}
