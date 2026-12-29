import { FamilyPage } from "@/components/FamilyPage.tsx";
import { Top } from "@/components/parts.tsx";
import { FAMILY_AGREEMENT } from "@/lib/family.ts";
export const metadata = { title: "Been There: your family's page", description: "A private page for one family." };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <><Top plain /><FamilyPage token={(await params).token} agreement={FAMILY_AGREEMENT} /></>; }
