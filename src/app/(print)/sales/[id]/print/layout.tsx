export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-white print:m-0 print:p-0">{children}</body>
    </html>
  );
}
