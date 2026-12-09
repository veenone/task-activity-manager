// pageMemberRows pages an execution's own rows and its child executions' runs
// as one list (#688): the own rows come first, and each row lands on exactly
// one page. total is what the pager counts.
export function pageMemberRows<A, B>(own: A[], child: B[], page: number, size: number) {
  const start = page * size;
  const end = start + size;
  return {
    own: own.slice(start, end),
    child: child.slice(Math.max(0, start - own.length), Math.max(0, end - own.length)),
    total: own.length + child.length,
  };
}
