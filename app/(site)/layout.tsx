import Card from "@/components/reusable/Card";
import Sidebar from "@/components/features/Sidebar";
import Navbar from "@/components/features/Navbar";
import Chatbot from "@/components/features/Chatbot";

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-[#f2f1f6] dark:bg-[#313131]">
      <div className="grid grid-cols-8 w-full min-h-screen">
        <div className="lg:col-span-2 lg:block hidden sticky top-0 h-screen p-6">
          <div className="h-full">
            <Card className="h-full">
              <Sidebar/>
            </Card> 
          </div>
        </div>
        <div className="lg:col-span-6 col-span-8 p-6 lg:mb-0 mb-24">
          {children}
        </div>
      </div>
      <Chatbot/>
      <Navbar/>
    </div>
  );
}
