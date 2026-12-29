import { FamilyStart } from "@/components/FamilyStart.tsx";
import { Top } from "@/components/parts.tsx";
import { FAMILY_AGREEMENT } from "@/lib/family.ts";
export const metadata = { title: "Been There: start your family's page" };
export default function Page() { return <><Top plain /><main id="main"><FamilyStart agreement={FAMILY_AGREEMENT} /></main></>; }
