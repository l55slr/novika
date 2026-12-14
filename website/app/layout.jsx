import "./globals.css";

export const metadata = {
  title: "Novika — Check npm updates",
  description: "Test npm dependency updates in a temporary copy of your project, run your existing checks, and choose which passing updates to install.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
