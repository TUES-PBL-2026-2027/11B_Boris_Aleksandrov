import VisitPage from "./VisitPage";

type Props = { searchParams: Promise<{ code?: string }> };

// The address /visit. The code may already be in the link, for example /visit?code=1234567890.
export default async function Page({ searchParams }: Props) {
  const { code = "" } = await searchParams;
  return <VisitPage initialCode={String(code).replace(/\D/g, "").slice(0, 10)} />;
}
