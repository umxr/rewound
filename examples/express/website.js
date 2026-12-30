// The website hands a new customer to the shop, and tries again until the shop says that it is done.
const signUp = async (attempt) => {
  try {
    const response = await fetch('http://shop/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.com' }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return;
  } catch {}
  if (attempt < 8) setTimeout(signUp, 1000 * 2 ** attempt, attempt + 1);
};
void signUp(1);
