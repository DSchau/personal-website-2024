// Kept free of `@/` imports so the Node test runner can load it directly.
export interface DatedRead {
  dateRead: string;
  pageCount: number;
}

export interface ReadsByYear<Book extends DatedRead = DatedRead> {
  year: number;
  books: Book[];
  // Books without a known page count add 0.
  pages: number;
}

export function groupReadsByYear<Book extends DatedRead>(books: Book[]): ReadsByYear<Book>[] {
  const groups = new Map<number, Book[]>();

  for (const book of books) {
    const year = new Date(book.dateRead).getUTCFullYear();
    if (Number.isNaN(year)) {
      continue;
    }
    const list = groups.get(year);
    if (list) {
      list.push(book);
    } else {
      groups.set(year, [book]);
    }
  }

  return [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, yearBooks]) => ({
      year,
      books: yearBooks,
      pages: yearBooks.reduce((sum, book) => sum + (book.pageCount || 0), 0),
    }));
}
