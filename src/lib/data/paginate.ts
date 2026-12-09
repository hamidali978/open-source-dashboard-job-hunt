import "server-only";

type Opts<W, R> = {
  where: W;
  /** Optional DateTime/scalar column to sort ascending with NULLs last (MongoDB has no `nulls: "last"`). */
  field: string;
  skip: number;
  take: number;
  find: (where: W, skip: number, take: number) => Promise<R[]>;
  count: (where: W) => Promise<number>;
};

/**
 * Paginates "field ASC, NULLs last" on MongoDB, where null/missing values always sort first.
 * Rows with a value are served first, then rows without one; at most 3 cheap queries, no transaction.
 */
export async function pageNullsLast<W extends object, R>(o: Opts<W, R>): Promise<{ rows: R[]; total: number }> {
  const withValue = { AND: [o.where, { [o.field]: { not: null } }] } as unknown as W;
  const without = { AND: [o.where, { [o.field]: null }] } as unknown as W;

  const [total, valued] = await Promise.all([o.count(o.where), o.count(withValue)]);
  let rows: R[];
  if (o.skip < valued) {
    rows = await o.find(withValue, o.skip, o.take);
    if (rows.length < o.take) rows = rows.concat(await o.find(without, 0, o.take - rows.length));
  } else {
    rows = await o.find(without, o.skip - valued, o.take);
  }
  return { rows, total };
}
