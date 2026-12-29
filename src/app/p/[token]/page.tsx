import { PairPage } from "@/components/PairPage.tsx";
import { Top } from "@/components/parts.tsx";
export const metadata = { title: "Been There: your page", description: "A private page for two people." };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <><Top plain /><PairPage token={(await params).token} /></>; }
