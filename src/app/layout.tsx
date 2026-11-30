export const metadata = {
  title: "Renovamed",
  description: "Plataforma de continuidade de tratamento da Plenno Medical",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
