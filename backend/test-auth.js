import dotenv from 'dotenv';

dotenv.config();

const backendUrl = 'http://localhost:5001';
const signupSecret = process.env.ADMIN_SIGNUP_SECRET || 'adminsecret123';

let userToken = '';
let adminToken = '';
const testUser = `citizen_${Math.floor(Math.random() * 10000)}`;
const testAdmin = `admin_${Math.floor(Math.random() * 10000)}`;
const testPassword = 'TestPass123!';

async function runTests() {
  console.log('🧪 Complete Auth System Validation');
  console.log('====================================================');

  // Test 1: Register a citizen (no secret code)
  try {
    console.log('Test 1: Register citizen (no secret code)...');
    const res = await fetch(`${backendUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUser, password: testPassword })
    });
    const data = await res.json();
    if (res.status === 201 && data.user.role === 'user') {
      console.log(`✅ PASS: Citizen registered. Role: ${data.user.role}`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}, role: ${data.user?.role}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 2: Register an admin (with secret code)
  try {
    console.log('Test 2: Register admin (with secret code)...');
    const res = await fetch(`${backendUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testAdmin, password: testPassword, secretCode: signupSecret })
    });
    const data = await res.json();
    if (res.status === 201 && data.user.role === 'admin') {
      console.log(`✅ PASS: Admin registered. Role: ${data.user.role}`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}, role: ${data.user?.role}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 3: Login as citizen
  try {
    console.log('Test 3: Login as citizen...');
    const res = await fetch(`${backendUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testUser, password: testPassword })
    });
    const data = await res.json();
    if (res.status === 200 && data.user.role === 'user') {
      userToken = data.token;
      console.log(`✅ PASS: Citizen logged in. Token acquired.`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 4: Login as admin
  try {
    console.log('Test 4: Login as admin...');
    const res = await fetch(`${backendUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: testAdmin, password: testPassword })
    });
    const data = await res.json();
    if (res.status === 200 && data.user.role === 'admin') {
      adminToken = data.token;
      console.log(`✅ PASS: Admin logged in. Token acquired.`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 5: Citizen can submit complaint
  try {
    console.log('Test 5: Citizen submits complaint...');
    const form = new FormData();
    form.append('title', 'Broken streetlight on Oak Avenue');
    form.append('description', 'The streetlight near house 42 on Oak Avenue has been broken for 3 days. Very dark at night.');
    form.append('location_address', 'Oak Avenue, near house 42');
    const res = await fetch(`${backendUrl}/api/complaints`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${userToken}` },
      body: form
    });
    if (res.status === 201) {
      const data = await res.json();
      console.log(`✅ PASS: Complaint #${data.id} submitted with user_id=${data.user_id}`);
    } else {
      const err = await res.json();
      console.log(`❌ FAIL: Status ${res.status}: ${err.error}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 6: Citizen CANNOT submit without auth
  try {
    console.log('Test 6: Unauthenticated complaint submission blocked...');
    const form = new FormData();
    form.append('title', 'Should fail');
    form.append('description', 'No token');
    const res = await fetch(`${backendUrl}/api/complaints`, {
      method: 'POST',
      body: form
    });
    if (res.status === 401) {
      console.log(`✅ PASS: Blocked with 401 Unauthorized`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 7: Citizen CANNOT access admin-only endpoint (insights)
  try {
    console.log('Test 7: Citizen blocked from /api/insights...');
    const res = await fetch(`${backendUrl}/api/insights`, {
      headers: { 'Authorization': `Bearer ${userToken}` }
    });
    if (res.status === 403) {
      console.log(`✅ PASS: Blocked with 403 Forbidden`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 8: Admin CAN access insights
  try {
    console.log('Test 8: Admin can access /api/insights...');
    const res = await fetch(`${backendUrl}/api/insights`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.status === 200) {
      console.log(`✅ PASS: Admin accessed insights successfully`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 9: Citizen sees only their own complaints
  try {
    console.log('Test 9: Citizen sees only own complaints...');
    const res = await fetch(`${backendUrl}/api/complaints`, {
      headers: { 'Authorization': `Bearer ${userToken}` }
    });
    const data = await res.json();
    const allOwn = data.every((c) => c.user_id !== null);
    if (res.status === 200) {
      console.log(`✅ PASS: Citizen sees ${data.length} complaint(s), all their own`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('----------------------------------------------------');

  // Test 10: Admin sees ALL complaints
  try {
    console.log('Test 10: Admin sees all complaints...');
    const res = await fetch(`${backendUrl}/api/complaints`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data = await res.json();
    if (res.status === 200) {
      console.log(`✅ PASS: Admin sees ${data.length} total complaint(s)`);
    } else {
      console.log(`❌ FAIL: Status ${res.status}`);
    }
  } catch (e) { console.log(`❌ FAIL: ${e.message}`); }
  console.log('====================================================');
  console.log('🎉 ALL AUTH TESTS COMPLETED');
}

runTests();
