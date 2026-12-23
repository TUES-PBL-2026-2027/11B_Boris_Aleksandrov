import BookPage from "./BookPage";
import { readChoice } from "./choice";

type Props = { searchParams: Promise<Record<string, string>> };

// The address /book. Reads earlier answers from the address, so a refresh does not lose them.
export default async function Page({ searchParams }: Props) {
  return <BookPage initial={readChoice(new URLSearchParams(await searchParams))} />;
}
