async function test() {
  const res = await fetch('http://localhost:3000/api/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'testu1', password: 'abc', city: 'xyz' })
  });
  console.log('Signup status:', res.status, await res.text());
}
test();
