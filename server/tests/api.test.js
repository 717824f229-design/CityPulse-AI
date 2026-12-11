import { initDatabase, query } from '../db/database.js';
import { hashPassword, comparePassword, registerUser, loginUser } from '../services/authService.js';
import { calculatePriority, calculateDistanceMeters, matchOrCreateIncident } from '../services/incidentService.js';
import { triageComplaint, validateAiTriageOutput } from '../services/aiService.js';

async function runTests() {
  console.log('=== STARTING CITYPULSE AI TEST SUITE ===');

  // Test 1: Database Initialization
  console.log('\n[Test 1] Verifying PostgreSQL connection and schema...');
  await initDatabase();
  const tableCheck = await query(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
  `);
  const tables = tableCheck.rows.map(r => r.table_name);
  console.log('Detected tables in PostgreSQL:', tables.join(', '));
  if (!tables.includes('users') || !tables.includes('incidents') || !tables.includes('complaints')) {
    throw new Error('Crucial tables missing in schema!');
  }
  console.log('✓ Test 1 Passed: PostgreSQL schema verified.');

  // Test 2: AI Triage Schema Validator Model (Pydantic equivalent)
  console.log('\n[Test 2] Testing strict AI triage schema validator...');
  const validated = validateAiTriageOutput({
    category: 'water supply leak',
    severity: 4,
    confidence: 0.95,
    entities: ['water pipe', 'pipeline'],
    infrastructure_affected: 'Main Water Line',
    summary: 'Burst water pipe flooding the street',
    safety_hazard: true,
    detected_language: 'en',
    normalized_english_text: 'Burst water pipe flooding the street'
  });
  console.log('Validated AI Triage Output:', validated);
  if (validated.category !== 'Water' || validated.severity !== 4 || validated.confidence !== 0.95) {
    throw new Error('Schema validation failed to enforce constraints!');
  }
  console.log('✓ Test 2 Passed: Schema validator model strictly enforced.');

  // Test 3: Haversine Distance Calculation
  console.log('\n[Test 3] Testing Haversine Geographic Distance...');
  const dist = calculateDistanceMeters(12.9716, 77.5946, 12.9726, 77.5946);
  console.log(`Calculated distance: ${Math.round(dist)} meters`);
  if (dist < 100 || dist > 125) {
    throw new Error(`Distance calculation unexpected: ${dist}`);
  }
  console.log('✓ Test 3 Passed: Geospatial distance accurate.');

  // Test 4: Multilingual NLP Triage
  console.log('\n[Test 4] Testing Multilingual NLP Triage Engine...');
  const triageTamil = await triageComplaint({
    text: 'முக்கிய சாலையில் குடிநீர் குழாய் உடைந்து தண்ணீர் வீணாகிறது',
    locationName: 'Madurai Road',
    latitude: 9.9252,
    longitude: 78.1198
  });
  console.log('Tamil Triage Output:', triageTamil.category, triageTamil.detected_language);
  if (triageTamil.detected_language !== 'ta' || !triageTamil.category.includes('Water')) {
    throw new Error('Failed to classify Tamil water leak complaint.');
  }
  console.log('✓ Test 4 Passed: Multilingual NLP triage validated.');

  console.log('\n=== ALL CITYPULSE AI CORE ENGINE TESTS PASSED ===');
}

runTests().catch(err => {
  console.error('\n❌ Test Suite Failed:', err);
  process.exit(1);
});
