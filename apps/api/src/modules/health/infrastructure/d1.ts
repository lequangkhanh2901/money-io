// The subset of the D1 binding used by the readiness probe.
export interface D1Binding {
  prepare(sql: string): {
    first(column: string): Promise<unknown>;
  };
}

export async function probeD1(db: D1Binding | undefined): Promise<boolean> {
  return (await db?.prepare("SELECT 1 AS ready").first("ready")) === 1;
}
