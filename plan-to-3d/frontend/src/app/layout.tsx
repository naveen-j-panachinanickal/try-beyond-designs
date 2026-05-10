import "./globals.css";

export const metadata = {
  title: "Plan To 3D",
  description: "Create a simple 3D home preview from a house plan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

