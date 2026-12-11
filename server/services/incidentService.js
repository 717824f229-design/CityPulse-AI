import { query } from '../db/database.js';
import { createNotification } from './notificationService.js';
import { broadcastEvent } from '../websocket.js';

// Haversine distance in meters
export function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Deterministic Priority Engine
 * Returns { score, level, reasons }
 */
export function calculatePriority({
  severity = 3,
  estimatedAffected = 0,
  isRecurrent = false,
  safetyHazard = false,
  futureImpactLevel = 'MEDIUM',
  previousRepairFailed = false
}) {
  let score = 0;
  const reasons = [];

  // 1. Severity (1-5) -> up to 35 points
  const severityPoints = Math.round((severity / 5) * 35);
  score += severityPoints;
  if (severity === 5) {
    reasons.push('Immediate critical safety hazard (Level 5/5)');
  } else if (severity >= 4) {
    reasons.push(`High severity impact (Level ${severity}/5)`);
  }

  // 2. Estimated Affected Population -> up to 20 points
  if (estimatedAffected >= 1000) {
    score += 20;
    reasons.push(`Widespread community disruption (~${estimatedAffected}+ citizens affected)`);
  } else if (estimatedAffected >= 250) {
    score += 15;
    reasons.push(`Significant neighborhood impact (~${estimatedAffected} citizens affected)`);
  } else if (estimatedAffected >= 50) {
    score += 10;
    reasons.push(`Localized community impact (~${estimatedAffected} citizens affected)`);
  } else {
    score += 5;
  }

  // 3. Recurrence -> +15 points
  if (isRecurrent) {
    score += 15;
    reasons.push('Issue has happened before at or near this location');
  }

  // 4. Safety Hazard -> +15 points
  if (safetyHazard) {
    score += 15;
    reasons.push('Direct public safety hazard identified');
  }

  // 5. Future Impact -> up to 15 points (Fix: check CRITICAL first)
  if (futureImpactLevel === 'CRITICAL') {
    score += 15;
    reasons.push('High risk of cascading infrastructure damage if delayed');
  } else if (futureImpactLevel === 'HIGH') {
    score += 10;
    reasons.push('Risk of condition worsening if not fixed promptly');
  } else {
    score += 5;
  }

  // 6. Ineffective previous repair -> +10 points
  if (previousRepairFailed) {
    score += 10;
    reasons.push('Previous fix in this area was temporary or required re-work');
  }

  // Cap score between 10 and 100
  score = Math.min(Math.max(score, 10), 100);

  let level = 'P3';
  if (score >= 80) level = 'P1';
  else if (score >= 60) level = 'P2';
  else if (score >= 40) level = 'P3';
  else level = 'P4';

  return {
    score,
    level,
    reasons
  };
}

/**
 * Clear department mapping without arbitrary fallbacks
 * Water -> Water Department
 * Roads -> Roads Department
 * Traffic -> Traffic Department
 * Garbage -> Sanitation Department
 * Electricity -> Electricity Department
 * Drainage -> Drainage Department
 * Parks -> Public Works Department
 */
export async function matchDepartment(category) {
  const deptsRes = await query('SELECT * FROM departments WHERE status = $1', ['ACTIVE']);
  const departments = deptsRes.rows;

  const catLower = (category || '').toLowerCase();
  let primaryCode = 'ROADS';
  let expectedDeptName = 'Roads Department';
  let relatedCodes = [];

  if (catLower.includes('water')) {
    primaryCode = 'WATER';
    expectedDeptName = 'Water Department';
    relatedCodes = ['ROADS', 'TRAFFIC'];
  } else if (catLower.includes('road')) {
    primaryCode = 'ROADS';
    expectedDeptName = 'Roads Department';
    relatedCodes = ['TRAFFIC', 'DRAINAGE'];
  } else if (catLower.includes('traffic')) {
    primaryCode = 'TRAFFIC';
    expectedDeptName = 'Traffic Department';
    relatedCodes = ['ROADS', 'ELECTRICITY'];
  } else if (catLower.includes('garbage')) {
    primaryCode = 'SANITATION';
    expectedDeptName = 'Sanitation Department';
    relatedCodes = ['PUBLIC_WORKS'];
  } else if (catLower.includes('electric')) {
    primaryCode = 'ELECTRICITY';
    expectedDeptName = 'Electricity Department';
    relatedCodes = ['ROADS', 'TRAFFIC'];
  } else if (catLower.includes('drain')) {
    primaryCode = 'DRAINAGE';
    expectedDeptName = 'Drainage Department';
    relatedCodes = ['ROADS', 'WATER'];
  } else if (catLower.includes('park')) {
    primaryCode = 'PUBLIC_WORKS';
    expectedDeptName = 'Public Works Department';
    relatedCodes = ['ROADS'];
  }

  // Strict search: find department matching primaryCode or name
  const primary = departments.find(d =>
    d.department_code.toUpperCase().includes(primaryCode) ||
    d.department_name.toUpperCase().includes(primaryCode) ||
    (primaryCode === 'SANITATION' && d.department_name.toLowerCase().includes('garbage')) ||
    (primaryCode === 'ROADS' && d.department_name.toLowerCase().includes('road'))
  );

  // If department does not exist: DO NOT assign to departments[0]!
  const related = departments.filter(d =>
    primary && d.id !== primary.id &&
    relatedCodes.some(code =>
      d.department_code.toUpperCase().includes(code) ||
      d.department_name.toUpperCase().includes(code)
    )
  );

  return {
    primaryDeptId: primary ? primary.id : null,
    primaryDeptName: primary ? primary.department_name : null,
    expectedDeptName,
    relatedDeptIds: related.map(d => d.id)
  };
}

/**
 * Match a complaint to an active issue or create a new issue
 */
export async function matchOrCreateIncident({ complaint, triage }) {
  const { latitude, longitude, category, original_text, location_name } = complaint;

  // Search open/active issues within 300 meters and same category in the last 7 days
  const recentIncidentsRes = await query(
    `SELECT * FROM incidents
     WHERE status NOT IN ('CLOSED')
       AND created_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
     ORDER BY created_at DESC LIMIT 50`
  );

  let bestMatch = null;
  let bestScore = 0;

  for (const inc of recentIncidentsRes.rows) {
    const distMeters = calculateDistanceMeters(latitude, longitude, inc.latitude, inc.longitude);
    if (distMeters <= 300) {
      let score = 0;
      score += Math.max(0, (1 - distMeters / 300) * 0.4);

      if (inc.category === category) {
        score += 0.35;
      }

      const wordsA = original_text.toLowerCase().split(/\s+/);
      const wordsB = (inc.summary + ' ' + inc.title).toLowerCase().split(/\s+/);
      const common = wordsA.filter(w => w.length > 3 && wordsB.includes(w));
      if (common.length >= 2) {
        score += 0.25;
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatch = inc;
      }
    }
  }

  // Threshold for attaching: 0.65
  if (bestMatch && bestScore >= 0.65) {
    await query(
      `INSERT INTO incident_complaints (incident_id, complaint_id, match_score)
       VALUES ($1, $2, $3)`,
      [bestMatch.id, complaint.id, Math.round(bestScore * 100) / 100]
    );

    await query(
      `UPDATE complaints SET incident_id = $1, status = 'ASSIGNED' WHERE id = $2`,
      [bestMatch.id, complaint.id]
    );

    const updatedCount = (bestMatch.estimated_affected_citizens || 50) + 20;
    await query(
      `UPDATE incidents SET estimated_affected_citizens = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [updatedCount, bestMatch.id]
    );

    await query(
      `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        bestMatch.id,
        complaint.citizen_user_id,
        bestMatch.status,
        bestMatch.status,
        'COMPLAINT_ATTACHED',
        `Additional citizen complaint #${complaint.id} attached to this issue.`
      ]
    );

    broadcastEvent('INCIDENT_UPDATED', { incidentId: bestMatch.id, complaintId: complaint.id });

    return { incident: bestMatch, isNew: false, matchScore: bestScore };
  }

  // Create a NEW issue/incident
  const historicalRes = await query(
    `SELECT i.*, r.effectiveness, r.repair_type, r.created_at as resolution_date
     FROM incidents i
     LEFT JOIN resolutions r ON i.id = r.incident_id
     WHERE i.status IN ('RESOLVED', 'CLOSED')
     ORDER BY i.created_at DESC LIMIT 50`
  );

  let recurrenceCount = 0;
  let previousRepairFailed = false;

  for (const h of historicalRes.rows) {
    const dist = calculateDistanceMeters(latitude, longitude, h.latitude, h.longitude);
    if (dist <= 400 && h.category === category) {
      recurrenceCount++;
      if (h.effectiveness === 'INEFFECTIVE' || h.repair_type === 'TEMPORARY') {
        previousRepairFailed = true;
      }
    }
  }

  const isRecurrent = recurrenceCount > 0;

  // Department matching (strictly no arbitrary assignment)
  const { primaryDeptId, primaryDeptName, expectedDeptName, relatedDeptIds } = await matchDepartment(category);

  // Future impact calculation (Fix: check severity === 5 first)
  let futureImpactLevel = 'MEDIUM';
  let futurePrediction = '';
  if (triage.severity === 5) {
    futureImpactLevel = 'CRITICAL';
    futurePrediction = 'Critical safety hazard: Immediate municipal intervention needed.';
  } else if (triage.severity >= 4 || isRecurrent) {
    futureImpactLevel = 'HIGH';
    futurePrediction = 'High impact: Risk of worsening road/utility damage if not fixed soon.';
  } else {
    futureImpactLevel = 'LOW';
    futurePrediction = 'Standard routine repair required.';
  }

  const baseAffected = 50 + (triage.severity * 40) + (isRecurrent ? 80 : 0);
  const affectedEvidence = `Estimated based on local neighborhood radius (~300m) and severity (${triage.severity}/5).`;

  // Root-cause contributing factors
  const rootCauses = [
    {
      factor: isRecurrent ? 'Recurring wear on municipal infrastructure' : 'Physical material degradation or heavy load',
      type: 'POSSIBLE_CONTRIBUTING_FACTOR',
      confidence: isRecurrent ? 0.85 : 0.70,
      evidence: isRecurrent
        ? `Issue has occurred ${recurrenceCount} time(s) nearby in historical records.`
        : 'Initial citizen report indicators.',
      source: 'Historical Memory'
    }
  ];
  if (previousRepairFailed) {
    rootCauses.push({
      factor: 'Previous temporary fix degraded',
      type: 'POSSIBLE_CONTRIBUTING_FACTOR',
      confidence: 0.82,
      evidence: 'Prior resolution recorded as temporary or needed re-work.',
      source: 'Fix History'
    });
  }
  if (triage.safety_hazard) {
    rootCauses.push({
      factor: 'Immediate structural or public hazard',
      type: 'POSSIBLE_CONTRIBUTING_FACTOR',
      confidence: 0.90,
      evidence: 'High severity flag from description.',
      source: 'Safety Check'
    });
  }

  // Priority calculation
  const priorityInfo = calculatePriority({
    severity: triage.severity,
    estimatedAffected: baseAffected,
    isRecurrent,
    safetyHazard: triage.safety_hazard,
    futureImpactLevel,
    previousRepairFailed
  });

  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randCode = Math.floor(1000 + Math.random() * 9000);
  const incidentCode = `ISSUE-${dateStr}-${randCode}`;

  let slaHours = 48;
  if (priorityInfo.level === 'P1') slaHours = 12;
  else if (priorityInfo.level === 'P2') slaHours = 24;
  else if (priorityInfo.level === 'P4') slaHours = 96;

  // Insert Issue into PostgreSQL
  const incRes = await query(
    `INSERT INTO incidents (
      incident_code, title, summary, category, severity,
      priority_level, priority_score, priority_reasons, status,
      location_name, latitude, longitude, primary_department_id,
      recurrence_detected, recurrence_count, estimated_affected_citizens,
      affected_population_evidence, future_impact_level, future_impact_prediction,
      root_cause_hypotheses, sla_due_at
    ) VALUES (
      $1, $2, $3, $4, $5,
      $6, $7, $8, 'NEW',
      $9, $10, $11, $12,
      $13, $14, $15,
      $16, $17, $18,
      $19, CURRENT_TIMESTAMP + ($20 || ' hours')::INTERVAL
    ) RETURNING *`,
    [
      incidentCode,
      triage.summary || `${category} Issue`,
      triage.normalized_text || original_text,
      category,
      triage.severity,
      priorityInfo.level,
      priorityInfo.score,
      JSON.stringify(priorityInfo.reasons),
      location_name || 'Reported Location',
      latitude,
      longitude,
      primaryDeptId,
      isRecurrent,
      recurrenceCount,
      baseAffected,
      affectedEvidence,
      futureImpactLevel,
      futurePrediction,
      JSON.stringify(rootCauses),
      slaHours.toString()
    ]
  );

  const incident = incRes.rows[0];

  // Associate complaint
  await query(
    `INSERT INTO incident_complaints (incident_id, complaint_id, match_score)
     VALUES ($1, $2, 1.0)`,
    [incident.id, complaint.id]
  );

  await query(
    `UPDATE complaints SET incident_id = $1, status = 'NEW' WHERE id = $2`,
    [incident.id, complaint.id]
  );

  // Initial history record
  await query(
    `INSERT INTO incident_history (incident_id, actor_user_id, previous_status, new_status, action_type, notes)
     VALUES ($1, $2, NULL, 'NEW', 'ISSUE_REPORTED', $3)`,
    [
      incident.id,
      complaint.citizen_user_id,
      `Issue reported by citizen. Priority: ${priorityInfo.level} (Score: ${priorityInfo.score}).`
    ]
  );

  // If primary department exists, notify Department Head & create task
  if (primaryDeptId) {
    const primaryAction = `Inspect and repair ${category} at ${location_name || 'reported location'}.`;

    await query(
      `INSERT INTO department_impacts (incident_id, department_id, role_type, impact_description, recommended_action)
       VALUES ($1, $2, 'PRIMARY', $3, $4)`,
      [
        incident.id,
        primaryDeptId,
        `Primary responsibility for ${category} at ${location_name || 'location'}.`,
        primaryAction
      ]
    );

    // Find Department Head user if assigned
    const deptHeadRes = await query('SELECT head_user_id FROM departments WHERE id = $1', [primaryDeptId]);
    const headUserId = deptHeadRes.rows[0]?.head_user_id;

    // Notify Department Head
    await createNotification({
      recipient_user_id: headUserId || null,
      department_id: primaryDeptId,
      incident_id: incident.id,
      type: 'NEW_COMPLAINT',
      title: `New ${category} Issue: ${incident.title}`,
      message: `Citizen reported: "${original_text.slice(0, 100)}..." at ${location_name || 'reported location'}. Please assign a department worker.`,
      priority: priorityInfo.level === 'P1' ? 'URGENT' : 'HIGH'
    });

    // Create initial task for department
    const orderCode = `TASK-${dateStr}-${Math.floor(1000 + Math.random() * 9000)}`;
    await query(
      `INSERT INTO work_orders (order_code, incident_id, department_id, action_title, description, priority, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING')`,
      [
        orderCode,
        incident.id,
        primaryDeptId,
        `Fix ${category}: ${incident.title}`,
        primaryAction,
        priorityInfo.level
      ]
    );
  } else {
    // Required department does not exist! Notify Admin!
    console.warn(`[Department Setup Warning]: ${expectedDeptName} does not exist for category ${category}.`);
    // Find all Admin users
    const adminsRes = await query("SELECT id FROM users WHERE role = 'ADMIN'");
    for (const admin of adminsRes.rows) {
      await createNotification({
        recipient_user_id: admin.id,
        incident_id: incident.id,
        type: 'ADMIN_SETUP_WARNING',
        title: `Setup Required: Create ${expectedDeptName}`,
        message: `A new ${category} issue was reported, but "${expectedDeptName}" has not been created yet. Please create this department and assign a Department Head.`,
        priority: 'URGENT'
      });
    }
  }

  // Notify related departments
  for (const relDeptId of relatedDeptIds) {
    await createNotification({
      department_id: relDeptId,
      incident_id: incident.id,
      type: 'DEPARTMENT_ASSIGNED',
      title: `Notice: ${category} Issue Nearby`,
      message: `An issue was reported near your department's area. Possible coordination may be needed.`,
      priority: 'NORMAL'
    });
  }

  // Realtime WebSocket broadcast
  broadcastEvent('INCIDENT_CREATED', {
    incidentId: incident.id,
    code: incident.incident_code,
    priority: incident.priority_level,
    category: incident.category,
    primaryDeptId
  });

  return { incident, isNew: true, matchScore: 1.0 };
}

export default {
  calculateDistanceMeters,
  calculatePriority,
  matchDepartment,
  matchOrCreateIncident
};
