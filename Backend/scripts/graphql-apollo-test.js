// Integration test for the Apollo GraphQL layer (Backend/server.js).
//
// Boots the REAL server as a child process against an in-memory MongoDB
// (mongodb-memory-server) with NO Redis running, then exercises the full
// spec flow over HTTP:
//   register -> login (JWT) -> admin-only mutation blocked for regular user
//   -> admin creates category -> create product -> products/search/category
//   filter queries -> cart add/update -> create order -> order status rules
//   -> create review + rating aggregate -> dashboard stats -> unauthenticated
//   `me` must return UNAUTHENTICATED.
//
// Run from the repo root:  node Backend/scripts/graphql-apollo-test.js
// Exit code 0 = all checks passed.

import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const PORT = 5055;
const GQL = `http://127.0.0.1:${PORT}/graphql`;

let passed = 0;
let failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name} ${extra}`);
  }
};

async function gql(query, variables, token) {
  const res = await fetch(GQL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  return { status: res.status, body: await res.json() };
}

const errCode = (r) => r.body?.errors?.[0]?.extensions?.code;
const errMsg = (r) => r.body?.errors?.[0]?.message || '';

async function waitForServer(proc, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (proc.exitCode !== null) throw new Error(`server exited early with code ${proc.exitCode}`);
    try {
      const r = await gql('{ __typename }');
      if (r.status === 200) return;
    } catch (_) {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('server did not come up in time');
}

let mongo;
let serverProc;
let dbDir;
try {
  // Keep the mongod data dir on the home filesystem: /tmp on small sandboxes
  // can be a tiny tmpfs and wiredTiger refuses to create indexes when the
  // volume has < 500MB free.
  dbDir = fs.mkdtempSync(path.join(os.homedir(), '.graphql-apollo-test-mongo-'));
  mongo = await MongoMemoryServer.create({ instance: { dbPath: dbDir } });
  const uri = mongo.getUri('graphql_apollo_test');
  console.log(`In-memory MongoDB: ${uri}`);

  serverProc = spawn('node', ['Backend/server.js'], {
    cwd: repoRoot,
    env: {
      ...process.env,
      MONGO_URI: uri,
      JWT_SECRET: 'test-secret-for-apollo-suite',
      PORT: String(PORT),
      NODE_ENV: 'development',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProc.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
  serverProc.stderr.on('data', (d) => process.stdout.write(`[server:err] ${d}`));

  await waitForServer(serverProc);
  check('server boots with NO Redis and serves /graphql', true);

  // --- register + login -----------------------------------------------------
  const reg = await gql(
    `mutation { register(name: "Alice", email: "alice@example.com", password: "secret123", phoneNo: "0901000001") { _id name email isAdmin token } }`
  );
  check('register returns user + JWT', !!reg.body?.data?.register?.token, JSON.stringify(reg.body?.errors || ''));
  const aliceId = reg.body.data.register._id;
  const aliceToken = reg.body.data.register.token;

  const regBob = await gql(
    `mutation { register(name: "Bob", email: "bob@example.com", password: "secret123", phoneNo: "0901000002") { _id token } }`
  );
  const bobId = regBob.body?.data?.register?._id;
  check('second user registers', !!bobId);

  // Promote Bob to admin directly in DB (no public API for this by design).
  await mongoose.connect(uri);
  await mongoose.connection.db.collection('users').updateOne({ email: 'bob@example.com' }, { $set: { isAdmin: true } });
  await mongoose.disconnect();

  const login = await gql(
    `mutation { login(email: "alice@example.com", password: "secret123") { _id token } }`
  );
  check('login returns JWT', !!login.body?.data?.login?.token);
  const bobLogin = await gql(
    `mutation { login(email: "bob@example.com", password: "secret123") { _id isAdmin token } }`
  );
  const bobToken = bobLogin.body?.data?.login?.token;
  check('admin login sees isAdmin=true', bobLogin.body?.data?.login?.isAdmin === true);

  const meAnon = await gql(`query { me { _id } }`);
  check('me without token -> UNAUTHENTICATED', errCode(meAnon) === 'UNAUTHENTICATED', errMsg(meAnon));

  const me = await gql(`query { me { _id email } }`, null, aliceToken);
  check('me with token returns the user', me.body?.data?.me?._id === aliceId);

  // --- authorization: admin-only mutation blocked for regular user ---------
  const catByAlice = await gql(`mutation { createCategory(name: "Electronics") { _id name } }`, null, aliceToken);
  check(
    'regular user createCategory -> FORBIDDEN',
    errCode(catByAlice) === 'FORBIDDEN',
    `${errCode(catByAlice)} ${errMsg(catByAlice)}`
  );

  const cat = await gql(`mutation { createCategory(name: "Electronics") { _id name } }`, null, bobToken);
  const categoryId = cat.body?.data?.createCategory?._id;
  check('admin createCategory works', !!categoryId, JSON.stringify(cat.body?.errors || ''));

  // --- products -------------------------------------------------------------
  const prod = await gql(
    `mutation CreateProduct($input: ProductInput!) {
       createProduct(input: $input) { _id name category { _id name } user { _id name } rating numReviews }
     }`,
    {
      input: {
        name: 'Wooden Study Desk',
        image: '/images/desk.jpg',
        description: 'A sturdy second-hand study desk',
        categoryId,
      },
    },
    aliceToken
  );
  const productId = prod.body?.data?.createProduct?._id;
  check('createProduct works (category/user resolved)', !!productId && prod.body.data.createProduct.category?._id === categoryId, JSON.stringify(prod.body?.errors || ''));

  const list = await gql(`query { products(page: 1, limit: 10) { items { _id name } total page pages } }`);
  check('products query lists the product', list.body?.data?.products?.total >= 1 && list.body.data.products.items.some((p) => p._id === productId));

  const search = await gql(`query { searchProducts(term: "Wooden Desk") { items { _id } total } }`);
  check('searchProducts finds it', search.body?.data?.searchProducts?.items?.some((p) => p._id === productId), JSON.stringify(search.body?.errors || ''));

  const byCat = await gql(
    `query ProductsByCategory($categoryId: ID!) { productsByCategory(categoryId: $categoryId) { items { _id } total } }`,
    { categoryId }
  );
  check('productsByCategory filters correctly', byCat.body?.data?.productsByCategory?.items?.some((p) => p._id === productId));

  // --- cart (synced to Mongo) ----------------------------------------------
  const cart1 = await gql(
    `mutation { addToCart(productId: "${productId}", qty: 2) { _id items { product { _id } qty } } }`,
    null,
    bobToken
  );
  check('addToCart qty=2', cart1.body?.data?.addToCart?.items?.[0]?.qty === 2, JSON.stringify(cart1.body?.errors || ''));

  const cart2 = await gql(
    `mutation { updateCartItem(productId: "${productId}", qty: 3) { items { qty } } }`,
    null,
    bobToken
  );
  check('updateCartItem qty=3', cart2.body?.data?.updateCartItem?.items?.[0]?.qty === 3);

  const myCart = await gql(`query { myCart { items { product { _id } qty } } }`, null, bobToken);
  check('myCart persists in Mongo', myCart.body?.data?.myCart?.items?.length === 1);

  // --- order ----------------------------------------------------------------
  const order = await gql(
    `mutation { createOrder { _id status items { product { _id } qty name } } }`,
    null,
    bobToken
  );
  const orderId = order.body?.data?.createOrder?._id;
  check('createOrder from cart (status PENDING, snapshot name)', !!orderId && order.body.data.createOrder.status === 'PENDING' && order.body.data.createOrder.items[0].name === 'Wooden Study Desk', JSON.stringify(order.body?.errors || ''));

  const cartAfter = await gql(`query { myCart { items { qty } } }`, null, bobToken);
  check('cart is empty after createOrder', (cartAfter.body?.data?.myCart?.items || []).length === 0);

  // Bob is an admin by now, so the "owner but NOT admin" rule is exercised
  // with a fresh regular user (Carol) and her own order below, after the
  // admin-confirm check.

  // Make Alice the admin for status change instead: use a second admin path —
  // Bob IS the buyer here; promote Alice too and let her confirm.
  await mongoose.connect(uri);
  await mongoose.connection.db.collection('users').updateOne({ email: 'alice@example.com' }, { $set: { isAdmin: true } });
  await mongoose.disconnect();
  const login2 = await gql(`mutation { login(email: "alice@example.com", password: "secret123") { token } }`);
  const adminToken = login2.body?.data?.login?.token;
  const confirmed = await gql(
    `mutation { updateOrderStatus(id: "${orderId}", status: CONFIRMED) { _id status } }`,
    null,
    adminToken
  );
  check('admin updateOrderStatus -> CONFIRMED', confirmed.body?.data?.updateOrderStatus?.status === 'CONFIRMED', JSON.stringify(confirmed.body?.errors || ''));

  // --- review + rating aggregate -------------------------------------------
  const review = await gql(
    `mutation { createReview(productId: "${productId}", rating: 5, comment: "Great desk") { _id rating user { _id } } }`,
    null,
    bobToken
  );
  check('createReview works', review.body?.data?.createReview?.rating === 5, JSON.stringify(review.body?.errors || ''));

  const detail = await gql(`query { product(id: "${productId}") { _id rating numReviews } }`);
  check('product rating aggregate = 5.0 / 1 review', detail.body?.data?.product?.rating === 5 && detail.body?.data?.product?.numReviews === 1, JSON.stringify(detail.body?.data || ''));

  // --- order status rules for a NON-admin owner (Carol) ----------------------
  const reg3 = await gql(
    `mutation { register(name: "Carol", email: "carol@example.com", password: "secret123", phoneNo: "0901000003") { token } }`
  );
  const carolToken = reg3.body?.data?.register?.token;
  check('third user (Carol, regular) registers', !!carolToken);
  await gql(`mutation { addToCart(productId: "${productId}", qty: 1) { _id } }`, null, carolToken);
  const order2 = await gql(`mutation { createOrder { _id status } }`, null, carolToken);
  const order2Id = order2.body?.data?.createOrder?._id;
  check('Carol creates her own order', !!order2Id && order2.body.data.createOrder.status === 'PENDING');
  const carolConfirm = await gql(
    `mutation { updateOrderStatus(id: "${order2Id}", status: CONFIRMED) { _id status } }`,
    null,
    carolToken
  );
  check('non-admin owner cannot CONFIRM own order -> FORBIDDEN', errCode(carolConfirm) === 'FORBIDDEN', `${errCode(carolConfirm)} ${errMsg(carolConfirm)}`);
  const carolCancel = await gql(
    `mutation { updateOrderStatus(id: "${order2Id}", status: CANCELLED) { _id status } }`,
    null,
    carolToken
  );
  check('non-admin owner CAN cancel own PENDING order', carolCancel.body?.data?.updateOrderStatus?.status === 'CANCELLED', JSON.stringify(carolCancel.body?.errors || ''));

  // --- dashboard -------------------------------------------------------------
  const dashForbidden = await gql(`query { dashboardStats { users } }`, null, carolToken);
  check('dashboardStats for regular user -> FORBIDDEN', errCode(dashForbidden) === 'FORBIDDEN', `${errCode(dashForbidden)} ${errMsg(dashForbidden)}`);

  const dash = await gql(
    `query { dashboardStats { users products categories orders reviews pendingOrders } }`,
    null,
    adminToken
  );
  const ds = dash.body?.data?.dashboardStats;
  check('dashboardStats returns real counts', !!ds && ds.users >= 3 && ds.products >= 1 && ds.orders >= 1 && ds.reviews >= 1, JSON.stringify(ds || dash.body?.errors || ''));
} catch (err) {
  failed += 1;
  console.error('FATAL', err);
} finally {
  if (serverProc) serverProc.kill('SIGTERM');
  if (mongo) await mongo.stop();
  if (dbDir) fs.rmSync(dbDir, { recursive: true, force: true });
}

console.log(`\n=== GraphQL Apollo integration test: ${passed} passed, ${failed} failed ===`);
process.exit(failed === 0 ? 0 : 1);
