#!/usr/bin/env node
/**
 * UNFOMO Integration Test Runner
 * Tests all major features and reports status
 */

import http from 'http';

const BASE_URL = 'http://localhost:3000';
let token1 = '';
let token2 = '';
let userId1 = '';
let userId2 = '';

function request(method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, body: parsed, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, body: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n=== UNFOMO INTEGRATION TEST SUITE ===\n');

  try {
    // Test 1: Health Check
    console.log('TEST 1: Health Check');
    const health = await request('GET', '/api/health');
    console.log(`  Status: ${health.status}`);
    console.log(`  Database: ${health.body.database}`);
    console.log(`  AI Configured: ${health.body.aiConfigured}`);
    console.log(health.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 2: Register User 1
    console.log('TEST 2: Register User 1');
    const reg1 = await request('POST', '/api/auth/register', {
      email: `user${Date.now()}@test.com`,
      password: 'TestPass123',
      displayName: 'User One',
    });
    if (reg1.status === 201) {
      token1 = reg1.body.token;
      userId1 = reg1.body.user.id;
      console.log(`  User ID: ${userId1}`);
      console.log(`  Email: ${reg1.body.user.email}`);
      console.log('  ✓ PASS\n');
    } else {
      console.log(`  Error: ${reg1.body.error}`);
      console.log('  ✗ FAIL\n');
    }

    // Test 3: Register User 2
    console.log('TEST 3: Register User 2');
    const reg2 = await request('POST', '/api/auth/register', {
      email: `user${Date.now() + 1}@test.com`,
      password: 'TestPass456',
      displayName: 'User Two',
    });
    if (reg2.status === 201) {
      token2 = reg2.body.token;
      userId2 = reg2.body.user.id;
      console.log(`  User ID: ${userId2}`);
      console.log(`  Email: ${reg2.body.user.email}`);
      console.log('  ✓ PASS\n');
    } else {
      console.log(`  Error: ${reg2.body.error}`);
      console.log('  ✗ FAIL\n');
    }

    // Test 4: Dashboard
    console.log('TEST 4: Dashboard Retrieval (User 1)');
    const dash = await request('GET', '/api/dashboard', null, token1);
    console.log(`  Status: ${dash.status}`);
    console.log(`  Has activeGoals: ${Array.isArray(dash.body.activeGoals)}`);
    console.log(`  Has aiUsage: ${!!dash.body.aiUsage}`);
    console.log(dash.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 5: Onboarding
    console.log('TEST 5: Onboarding (User 1)');
    const onboard = await request('PUT', '/api/auth/onboarding', {
      primaryConcerns: ['Career', 'Social media'],
      comparisonHabits: 'I check LinkedIn too often',
      careerWorries: 'Worried about career progression',
      lifestyleComparison: 'Compare lifestyle with friends',
      relationshipFomo: 'Feel pressure about relationships',
      socialMediaHabits: 'Scroll too much on Instagram',
      personalGoals: 'Build confidence and skills',
      preferredInterventionStyle: 'balanced',
      completed: true,
    }, token1);
    console.log(`  Status: ${onboard.status}`);
    console.log(`  Response: ${onboard.body.ok ? 'OK' : onboard.body.error}`);
    console.log(onboard.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 6: Create Emotional Check-in
    console.log('TEST 6: Emotional Check-in (User 1)');
    const checkin = await request('POST', '/api/checkins', {
      mood: 'anxious',
      emotionalIntensity: 7,
      comparisonLevel: 6,
      positiveExperiences: 'Had good lunch with friend',
      negativeExperiences: 'Saw promotion on LinkedIn',
      notes: 'Feeling a bit behind today',
      triggers: ['social-media', 'career'],
      checkinDate: new Date().toISOString().slice(0, 10),
    }, token1);
    console.log(`  Status: ${checkin.status}`);
    console.log(`  Created: ${checkin.status === 201}`);
    console.log(checkin.status === 201 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 7: Get Check-ins
    console.log('TEST 7: Retrieve Check-ins (User 1)');
    const getCheckins = await request('GET', '/api/checkins', null, token1);
    console.log(`  Status: ${getCheckins.status}`);
    console.log(`  Check-ins Count: ${getCheckins.body.checkins?.length || 0}`);
    console.log(getCheckins.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 8: Create FOMO Event
    console.log('TEST 8: Create FOMO Event (User 1)');
    const fomo = await request('POST', '/api/fomo', {
      whatHappened: 'Saw colleague get promoted on LinkedIn',
      triggerSource: 'LinkedIn',
      thoughts: 'I am falling behind, should have applied for that role',
      emotion: 'anxious',
      intensity: 8,
      category: 'Career',
      categorisationMethod: 'manual',
      eventDate: new Date().toISOString().slice(0, 10),
    }, token1);
    console.log(`  Status: ${fomo.status}`);
    console.log(`  Created: ${fomo.status === 201}`);
    console.log(fomo.status === 201 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 9: Get FOMO Events
    console.log('TEST 9: Retrieve FOMO Events (User 1)');
    const getFomo = await request('GET', '/api/fomo', null, token1);
    console.log(`  Status: ${getFomo.status}`);
    console.log(`  Events Count: ${getFomo.body.events?.length || 0}`);
    console.log(getFomo.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 10: Create Journal Entry
    console.log('TEST 10: Create Journal Entry (User 1)');
    const journal = await request('POST', '/api/journal', {
      title: 'Reflecting on Today',
      content: 'Today was a day of mixed emotions. Saw a colleague promoted which triggered some career anxiety...',
      category: 'Reflection',
      gratitudeItems: ['Good weather', 'Supportive friends'],
      entryDate: new Date().toISOString().slice(0, 10),
    }, token1);
    console.log(`  Status: ${journal.status}`);
    console.log(`  Created: ${journal.status === 201}`);
    console.log(journal.status === 201 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 11: Get Journal Entries
    console.log('TEST 11: Retrieve Journal Entries (User 1)');
    const getJournal = await request('GET', '/api/journal', null, token1);
    console.log(`  Status: ${getJournal.status}`);
    console.log(`  Entries Count: ${getJournal.body.entries?.length || 0}`);
    console.log(getJournal.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 12: Create Goal
    console.log('TEST 12: Create Personal Goal (User 1)');
    const goal = await request('POST', '/api/journey/goals', {
      title: 'Complete project proposal',
      description: 'Finish the Q1 project proposal',
      category: 'Career',
      targetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      progress: 25,
    }, token1);
    console.log(`  Status: ${goal.status}`);
    console.log(`  Created: ${goal.status === 201}`);
    console.log(goal.status === 201 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 13: Get Goals
    console.log('TEST 13: Retrieve Personal Goals (User 1)');
    const getGoals = await request('GET', '/api/journey', null, token1);
    console.log(`  Status: ${getGoals.status}`);
    console.log(`  Goals Count: ${getGoals.body.goals?.length || 0}`);
    console.log(getGoals.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 14: Get JOMO Challenges
    console.log('TEST 14: Retrieve JOMO Challenges');
    const jomo = await request('GET', '/api/jomo', null, token1);
    console.log(`  Status: ${jomo.status}`);
    console.log(`  Challenges Count: ${jomo.body.challenges?.length || 0}`);
    console.log(jomo.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 15: Get Notifications
    console.log('TEST 15: Retrieve Notification Preferences (User 1)');
    const notif = await request('GET', '/api/auth/notifications', null, token1);
    console.log(`  Status: ${notif.status}`);
    console.log(`  Preferences present: ${!!notif.body.preferences}`);
    console.log(notif.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 16: Update Profile
    console.log('TEST 16: Update Profile (User 1)');
    const profile = await request('PATCH', '/api/auth/profile', {
      displayName: 'User One Updated',
      bio: 'Learning to manage FOMO',
      aiConsent: true,
    }, token1);
    console.log(`  Status: ${profile.status}`);
    console.log(`  Updated displayName: ${profile.body.user?.displayName}`);
    console.log(profile.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 17: Get Me (Current User)
    console.log('TEST 17: Get Current User (User 1)');
    const me = await request('GET', '/api/auth/me', null, token1);
    console.log(`  Status: ${me.status}`);
    console.log(`  Email: ${me.body.user?.email}`);
    console.log(`  Onboarding Completed: ${me.body.user?.onboardingCompleted}`);
    console.log(me.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 18: Cross-User Data Isolation (User 2 cannot see User 1's data)
    console.log('TEST 18: Cross-User Data Isolation');
    const userCross = await request('GET', '/api/fomo', null, token2);
    console.log(`  Status: ${userCross.status}`);
    const user1DataCount = (await request('GET', '/api/fomo', null, token1)).body.events?.length || 0;
    const user2DataCount = userCross.body.events?.length || 0;
    console.log(`  User 1 events: ${user1DataCount}`);
    console.log(`  User 2 events: ${user2DataCount}`);
    console.log(user2DataCount === 0 && user1DataCount > 0 ? '  ✓ PASS (Isolated)\n' : '  ✗ FAIL\n');

    // Test 19: Logout
    console.log('TEST 19: Logout (User 1)');
    const logout = await request('POST', '/api/auth/logout', {}, token1);
    console.log(`  Status: ${logout.status}`);
    console.log(logout.status === 200 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    // Test 20: Verify Token Revoked
    console.log('TEST 20: Verify Token Revoked After Logout');
    const revoked = await request('GET', '/api/dashboard', null, token1);
    console.log(`  Status: ${revoked.status}`);
    console.log(`  Properly rejected: ${revoked.status === 401}`);
    console.log(revoked.status === 401 ? '  ✓ PASS\n' : '  ✗ FAIL\n');

    console.log('=== TESTS COMPLETE ===\n');
  } catch (error) {
    console.error('Test Error:', error.message);
  }
}

await runTests();
