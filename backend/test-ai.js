import { analyzeComplaint } from './aiService.js';

const departmentsList = [
  { id: 1, name: 'Sanitation & Waste Management', sla_hours: 24 },
  { id: 2, name: 'Water, Sewage & Utilities', sla_hours: 36 },
  { id: 3, name: 'Electricity, Power & Grid', sla_hours: 12 },
  { id: 4, name: 'Roads, Traffic & Infrastructure', sla_hours: 72 },
  { id: 5, name: 'Public Safety & Emergency Services', sla_hours: 4 },
  { id: 6, name: 'General Administration & Support', sla_hours: 48 }
];

async function runTest() {
  console.log('🧪 Starting Ollama AI Service Test...');
  console.log('---------------------------------------');
  
  const testTitle = 'Water pipeline leak';
  const testDesc = 'There is a massive water leak on Main Street near house 24B. Water is flooding the sidewalk and road, creating dangerous driving conditions. Need immediate repairs.';
  
  console.log(`Title: "${testTitle}"`);
  console.log(`Description: "${testDesc}"`);
  console.log('\n⏳ Sending to Ollama (qwen2.5:3b)...');
  
  const startTime = Date.now();
  try {
    const result = await analyzeComplaint(testTitle, testDesc, departmentsList);
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    
    console.log(`\n✅ Completed in ${duration}s!`);
    console.log('---------------------------------------');
    console.log('AI Analysis Output:');
    console.log(JSON.stringify(result, null, 2));
    
    if (result.assigned_department_id === 2) {
      console.log('\n🎉 PASS: Correctly routed to Water, Sewage & Utilities!');
    } else {
      console.log('\n⚠️ WARNING: Expected department ID 2, got:', result.assigned_department_id);
    }
  } catch (error) {
    console.error('\n❌ Test failed with error:', error.message);
  }
}

runTest();
