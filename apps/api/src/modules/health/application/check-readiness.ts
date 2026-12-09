export async function checkReadiness(
  probe: () => Promise<boolean>,
): Promise<boolean> {
  try {
    return await probe();
  } catch {
    return false;
  }
}
