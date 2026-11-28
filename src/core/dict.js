export async function loadDictionary(fetchText) {
  const text = await fetchText('content/words.txt');
  return new Set(text.split('\n').map((w) => w.trim()).filter(Boolean));
}

export function makeIsWord(set) {
  return (w) => set.has(String(w).toLowerCase());
}
