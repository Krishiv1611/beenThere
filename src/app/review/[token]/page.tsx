import { ReviewPage } from "@/components/Review.tsx";
export const metadata = { title: "Been There: your clips" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <ReviewPage token={(await params).token} />; }
