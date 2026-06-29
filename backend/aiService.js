import dotenv from 'dotenv';

dotenv.config();

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';

/**
 * Call Ollama API with format: "json"
 */
async function callOllama(messages, jsonMode = true) {
  const endpoint = `${OLLAMA_URL}/api/chat`;
  const body = {
    model: OLLAMA_MODEL,
    messages,
    stream: false,
  };

  if (jsonMode) {
    body.format = 'json';
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`🤖 Ollama error response: ${errText}`);
      throw new Error(`Ollama server returned status ${response.status}`);
    }

    const data = await response.json();
    return data.message.content;
  } catch (error) {
    console.error('❌ Error communicating with Ollama:', error.message);
    throw error;
  }
}

/**
 * Auto-detect complaint category, urgency, sentiment, responsible department, and draft acknowledgement
 */
export async function analyzeComplaint(title, description, departmentsList, citizenName = "Citizen") {
  const departmentsStr = departmentsList.map(d => `- "${d.name}" (SLA: ${d.sla_hours} hours)`).join('\n');
  
  const systemPrompt = `You are an AI assistant specialized in analyzing citizen/customer complaints.
Your job is to read the complaint and categorize it, assess urgency, perform sentiment analysis, assign the most appropriate department, and draft an acknowledgement message.

You MUST respond in JSON format matching the schema below:
{
  "category": "detected category name matching one of the department names if possible",
  "urgency": "low" | "medium" | "high" | "critical",
  "sentiment": "angry" | "frustrated" | "neutral" | "concerned" | "hopeful",
  "assigned_department_id": null or the integer id of the best matching department,
  "assigned_department_name": "the name of the assigned department",
  "estimated_hours": integer (the SLA hours of the department or custom hours based on urgency),
  "ack_message": "A professional, polite and reassuring message addressing the citizen BY THEIR REAL NAME, acknowledging their complaint, thanking them, and stating the department that will handle it and the estimated resolution timeline."
}

Available departments:
${departmentsStr}
(Include their corresponding ID and name in your JSON. If none match, assign to "General Administration & Support").

Urgency Guideline:
- critical: Immediate safety hazards (e.g., live wires, severe flooding, active traffic blockages).
- high: High disruptions (e.g., traffic light failure, garbage heap near school, no water for 2 days).
- medium: Standard issues (e.g., minor potholes, single street light out).
- low: Information/minor aesthetic issues.`;

  const userPrompt = `Citizen Name: ${citizenName}
Complaint Title: ${title}
Complaint Description: ${description}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt }
  ];

  try {
    const responseText = await callOllama(messages, true);
    const result = JSON.parse(responseText);

    // Validate that the assigned department actually exists in the provided list
    let matchedDept = departmentsList.find(d => d.id === result.assigned_department_id);
    if (!matchedDept) {
      // Fallback matching by name
      matchedDept = departmentsList.find(d => 
        d.name.toLowerCase().includes(result.assigned_department_name?.toLowerCase() || '') ||
        (result.category && d.name.toLowerCase().includes(result.category.toLowerCase()))
      );
    }

    // Default fallback if matching failed
    if (!matchedDept) {
      matchedDept = departmentsList.find(d => d.name.includes('General Administration')) || departmentsList[0];
    }

    return {
      category: matchedDept.name,
      urgency: ['low', 'medium', 'high', 'critical'].includes(result.urgency) ? result.urgency : 'medium',
      sentiment: result.sentiment || 'neutral',
      assigned_department_id: matchedDept.id,
      estimated_hours: matchedDept.sla_hours,
      ack_message: result.ack_message || `Thank you for filing your complaint regarding "${title}". It has been received and assigned to ${matchedDept.name} for resolution.`
    };
  } catch (error) {
    console.error('⚠️ Falling back to default heuristics due to Ollama error.');
    // Robust fallback values if Ollama is down/errors
    const defaultDept = departmentsList.find(d => d.name.includes('General Administration')) || departmentsList[0];
    return {
      category: defaultDept.name,
      urgency: 'medium',
      sentiment: 'neutral',
      assigned_department_id: defaultDept.id,
      estimated_hours: defaultDept.sla_hours,
      ack_message: `We have received your complaint: "${title}". It will be reviewed by the General Administration team shortly. We appreciate your feedback.`
    };
  }
}

/**
 * Generate AI Insights, including trend analysis, root causes, and predictive recommendations
 */
export async function generateAIInsights(complaintsList) {
  if (!complaintsList || complaintsList.length === 0) {
    return {
      summary: "No complaints filed yet to perform analysis.",
      trends: [],
      root_causes: [],
      recommendations: []
    };
  }

  // Format a subset of complaints for the prompt to avoid context overflow
  const complaintsData = complaintsList.slice(0, 50).map(c => ({
    id: c.id,
    title: c.title,
    category: c.category,
    urgency: c.urgency,
    sentiment: c.sentiment,
    address: c.location_address,
    status: c.status
  }));

  const systemPrompt = `You are a city management data scientist analyzing recent citizen complaints.
Analyze the complaints data provided and output a structured JSON containing:
1. "summary": A concise paragraph highlighting current civic health, major problems, and general sentiment.
2. "trends": An array of up to 4 items detailing trending issues. Each item should have "issue" (string), "frequency" (string or count), and "description" (string detailing the pattern).
3. "root_causes": An array of up to 3 items detailing root causes. Each item should have "category" (string), "cause" (string explanation), and "evidence" (complaints referencing it).
4. "recommendations": An array of up to 4 items detailing predictive/preventative suggestions. Each item should have "action" (concrete project or operational change) and "prevention" (how it prevents future complaints).

Respond strictly with JSON.`;

  const userPrompt = `Here are the recent complaints filed by citizens:\n${JSON.stringify(complaintsData, null, 2)}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt }
  ];

  try {
    const responseText = await callOllama(messages, true);
    return JSON.parse(responseText);
  } catch (error) {
    console.error('⚠️ Falling back to default insights due to Ollama error.');
    return {
      summary: "Temporary error loading AI insights. Showing system-generated heuristics.",
      trends: [
        { issue: "General Maintenance", frequency: "N/A", description: "Reviewing ongoing complaints for infrastructure and utilities." }
      ],
      root_causes: [
        { category: "Infrastructure", cause: "Seasonal weather impacts and aging grid infrastructure.", evidence: "Assorted public complaints" }
      ],
      recommendations: [
        { action: "Proactive inspections", prevention: "Establish scheduled inspections of utility nodes to prevent unexpected failures." }
      ]
    };
  }
}
