async function collectDiscoveryResults(cursor, matches, limit) {
  const results = [];
  try {
    for await (const candidate of cursor) {
      if (matches(candidate)) results.push(candidate);
      if (results.length >= limit) break;
    }
  } finally {
    await cursor.close();
  }
  return results;
}

export { collectDiscoveryResults };
