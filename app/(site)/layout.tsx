import SiteShell from "@/components/features/SiteShell";

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-[#f2f1f6] dark:bg-[#313131]">
      <SiteShell>{children}</SiteShell>
    </div>
  );
}
