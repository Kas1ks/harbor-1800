const failures: string[] = [];

export function assert(cond: unknown, message: string) {
  if (!cond) failures.push(message);
}

export function throws(fn: () => void, message: string) {
  try {
    fn();
  } catch {
    return;
  }
  failures.push(message);
}

export function finish(label: string) {
  if (failures.length) {
    for (const failure of failures) console.error(failure);
    throw new Error(`${label}: ${failures.length} проверок не прошли`);
  }
  console.log(label, "ok");
}
