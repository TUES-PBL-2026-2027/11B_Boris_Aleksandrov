import BookPage from "./BookPage";
import { readChoice } from "./choice";

type Props = { searchParams: Promise<Record<string, string>> };

export default async function Page({ searchParams }: Props) {
  return <BookPage initial={readChoice(new URLSearchParams(await searchParams))} />;
}
