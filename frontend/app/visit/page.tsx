import VisitPage from "./VisitPage";

type Props = { searchParams: Promise<{ code?: string }> };

export default async function Page({ searchParams }: Props) {
  const { code = "" } = await searchParams;
  return <VisitPage initialCode={String(code).replace(/\D/g, "").slice(0, 10)} />;
}
