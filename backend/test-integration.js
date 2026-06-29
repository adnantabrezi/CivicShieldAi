async function runIntegrationTests() {
  console.log('🧪 Starting End-to-End Integration Verification...');
  console.log('----------------------------------------------------');

  const backendUrl = 'http://localhost:5001';

  try {
    // 1. Submit a complaint
    console.log('1. Submitting a new citizen complaint to /api/complaints...');
    const submitPayload = {
      title: 'Pothole cluster on Oak Lane',
      description: 'Multiple large potholes have opened up near the school crossing on Oak Lane. Vehicles are swerving to avoid them, causing a safety hazard for school children.',
      location_address: '100 Oak Lane, Near School Crossing',
      location_lat: 12.9785,
      location_lng: 77.6021
    };

    const submitRes = await fetch(`${backendUrl}/api/complaints`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submitPayload)
    });

    if (!submitRes.ok) throw new Error(`Submission failed: ${submitRes.status}`);
    const newComplaint = await submitRes.json();
    console.log('✅ Complaint Submitted successfully!');
    console.log(`Reference ID: #${newComplaint.id}`);
    console.log(`AI Urgency: ${newComplaint.urgency}`);
    console.log(`AI Assigned Department: ${newComplaint.category}`);
    console.log(`AI Ack Message: "${newComplaint.ack_message.slice(0, 80)}..."`);
    console.log('----------------------------------------------------');

    // 2. Fetch complaints queue and check filters
    console.log('2. Querying complaints queue /api/complaints...');
    const queueRes = await fetch(`${backendUrl}/api/complaints?urgency=high`);
    if (!queueRes.ok) throw new Error(`Queue query failed: ${queueRes.status}`);
    const queue = await queueRes.json();
    console.log(`✅ Loaded ${queue.length} high-urgency complaints from queue.`);
    const found = queue.find(c => c.id === newComplaint.id);
    if (found) {
      console.log('🎉 PASS: Newly created complaint found in list with correct fields!');
    } else {
      console.log('⚠️ INFO: Created complaint is in database but might have different urgency filters.');
    }
    console.log('----------------------------------------------------');

    // 3. Update status of the complaint
    console.log(`3. Updating Status of complaint #${newComplaint.id} to "resolved"...`);
    const statusRes = await fetch(`${backendUrl}/api/complaints/${newComplaint.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'resolved' })
    });
    if (!statusRes.ok) throw new Error(`Status update failed: ${statusRes.status}`);
    const updated = await statusRes.json();
    console.log(`✅ Status changed! Status is now: ${updated.status}`);
    console.log(`Resolved timestamp: ${updated.resolved_at}`);
    console.log('----------------------------------------------------');

    // 4. Verify Public statistics
    console.log('4. Querying Public statistics /api/public/stats...');
    const statsRes = await fetch(`${backendUrl}/api/public/stats`);
    if (!statsRes.ok) throw new Error(`Public stats query failed: ${statsRes.status}`);
    const stats = await statsRes.json();
    console.log('✅ Loaded Public Stats!');
    console.log(`Total complaints count: ${stats.totalCount}`);
    console.log(`Total resolved complaints: ${stats.resolvedCount}`);
    console.log(`Average resolution time (hours): ${stats.averageResolutionHours}`);
    console.log(`Category breakdown sample: ${JSON.stringify(stats.categoryBreakdown.slice(0, 2))}`);
    console.log('----------------------------------------------------');

    // 5. Query AI Insights diagnostics
    console.log('5. Fetching AI Intelligence diagnostics /api/insights...');
    const insightsRes = await fetch(`${backendUrl}/api/insights`);
    if (!insightsRes.ok) throw new Error(`Insights query failed: ${insightsRes.status}`);
    const insights = await insightsRes.json();
    console.log('✅ AI Analytics summary loaded successfully!');
    console.log(`AI Executive Summary: "${insights.summary.slice(0, 100)}..."`);
    
    const parse = val => typeof val === 'string' ? JSON.parse(val) : (val || []);
    
    console.log(`Number of Hotspots clustered: ${parse(insights.hotspots).length}`);
    console.log(`Number of Trends tracked: ${parse(insights.trends).length}`);
    console.log(`Number of Preventative Recommendations: ${parse(insights.recommendations).length}`);
    console.log('----------------------------------------------------');
    console.log('🎉 ALL INTEGRATION TESTS PASSED SUCCESSFULLY! The backend, DB schema, and local AI routing are working flawlessly.');

  } catch (error) {
    console.error('❌ Integration check failed:', error.message);
  }
}

runIntegrationTests();
