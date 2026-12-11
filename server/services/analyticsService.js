import { query } from '../db/database.js';

export async function getSystemAnalytics() {
  // Aggregate real system metrics from PostgreSQL
  const countsRes = await query(`
    SELECT
      (SELECT COUNT(*) FROM complaints) as total_complaints,
      (SELECT COUNT(*) FROM incidents) as total_incidents,
      (SELECT COUNT(*) FROM incidents WHERE status IN ('INCIDENT_IDENTIFIED', 'REPORTED')) as pending_incidents,
      (SELECT COUNT(*) FROM incidents WHERE status = 'IN_PROGRESS') as in_progress_incidents,
      (SELECT COUNT(*) FROM incidents WHERE status IN ('RESOLVED', 'MONITORING', 'CLOSED')) as resolved_incidents,
      (SELECT COUNT(*) FROM incidents WHERE recurrence_detected = TRUE) as recurring_incidents,
      (SELECT COUNT(*) FROM incidents WHERE priority_level = 'P1') as p1_incidents,
      (SELECT COUNT(*) FROM incidents WHERE priority_level = 'P2') as p2_incidents,
      (SELECT COUNT(*) FROM work_orders) as total_work_orders,
      (SELECT COUNT(*) FROM work_orders WHERE status = 'COMPLETED') as completed_work_orders,
      (SELECT COUNT(*) FROM work_orders WHERE status = 'BLOCKED') as blocked_work_orders,
      (SELECT COUNT(*) FROM maintenance_plans) as total_maintenance_plans,
      (SELECT COUNT(*) FROM maintenance_plans WHERE status = 'OVERDUE') as overdue_maintenance_plans,
      (SELECT COUNT(*) FROM users) as total_users,
      (SELECT COUNT(*) FROM users WHERE role = 'CITIZEN') as total_citizens,
      (SELECT COUNT(*) FROM users WHERE role = 'OFFICER') as total_officers,
      (SELECT COUNT(*) FROM users WHERE role = 'DEPARTMENT_HEAD') as total_heads,
      (SELECT COUNT(*) FROM departments) as total_departments,
      (SELECT COALESCE(SUM(estimated_affected_citizens), 0) FROM incidents) as total_affected_citizens,
      (SELECT COUNT(*) FROM ai_runs) as total_ai_runs
  `);

  const categoryBreakdownRes = await query(`
    SELECT category, COUNT(*) as count
    FROM incidents
    GROUP BY category
    ORDER BY count DESC
  `);

  const priorityBreakdownRes = await query(`
    SELECT priority_level, COUNT(*) as count
    FROM incidents
    GROUP BY priority_level
    ORDER BY priority_level ASC
  `);

  const statusBreakdownRes = await query(`
    SELECT status, COUNT(*) as count
    FROM incidents
    GROUP BY status
  `);

  return {
    metrics: countsRes.rows[0],
    categoryBreakdown: categoryBreakdownRes.rows,
    priorityBreakdown: priorityBreakdownRes.rows,
    statusBreakdown: statusBreakdownRes.rows
  };
}

export async function getDepartmentAnalytics(departmentId) {
  // Aggregate real metrics for a specific department
  const countsRes = await query(`
    SELECT
      (SELECT COUNT(*) FROM incidents WHERE primary_department_id = $1) as total_incidents,
      (SELECT COUNT(*) FROM incidents WHERE primary_department_id = $1 AND status IN ('INCIDENT_IDENTIFIED', 'REPORTED')) as pending_incidents,
      (SELECT COUNT(*) FROM incidents WHERE primary_department_id = $1 AND status = 'IN_PROGRESS') as in_progress_incidents,
      (SELECT COUNT(*) FROM incidents WHERE primary_department_id = $1 AND status IN ('RESOLVED', 'MONITORING', 'CLOSED')) as resolved_incidents,
      (SELECT COUNT(*) FROM incidents WHERE primary_department_id = $1 AND recurrence_detected = TRUE) as recurring_incidents,
      (SELECT COUNT(*) FROM incidents WHERE primary_department_id = $1 AND priority_level = 'P1') as p1_incidents,
      (SELECT COUNT(*) FROM work_orders WHERE department_id = $1) as total_work_orders,
      (SELECT COUNT(*) FROM work_orders WHERE department_id = $1 AND status IN ('PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS')) as open_work_orders,
      (SELECT COUNT(*) FROM work_orders WHERE department_id = $1 AND status = 'COMPLETED') as completed_work_orders,
      (SELECT COUNT(*) FROM work_orders WHERE department_id = $1 AND status = 'BLOCKED') as blocked_work_orders,
      (SELECT COUNT(*) FROM maintenance_plans WHERE department_id = $1) as total_maintenance,
      (SELECT COUNT(*) FROM maintenance_plans WHERE department_id = $1 AND status = 'OVERDUE') as overdue_maintenance,
      (SELECT COUNT(*) FROM users WHERE department_id = $1 AND role = 'OFFICER') as officer_count,
      (SELECT COALESCE(SUM(estimated_affected_citizens), 0) FROM incidents WHERE primary_department_id = $1) as affected_citizens
  `, [departmentId]);

  const workloadRes = await query(`
    SELECT u.id, u.full_name, COUNT(w.id) as active_work_orders
    FROM users u
    LEFT JOIN work_orders w ON u.id = w.assigned_officer_id AND w.status IN ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS')
    WHERE u.department_id = $1 AND u.role = 'OFFICER'
    GROUP BY u.id, u.full_name
    ORDER BY active_work_orders DESC
  `, [departmentId]);

  return {
    metrics: countsRes.rows[0],
    officerWorkload: workloadRes.rows
  };
}

export async function getHotspots() {
  // Query spatial clusters from PostgreSQL
  const res = await query(`
    SELECT
      location_name,
      ROUND(latitude::numeric, 3) as lat_cluster,
      ROUND(longitude::numeric, 3) as lon_cluster,
      COUNT(*) as incident_count,
      STRING_AGG(DISTINCT category, ', ') as categories,
      MAX(priority_level) as highest_priority,
      SUM(CASE WHEN recurrence_detected = TRUE THEN 1 ELSE 0 END) as recurrence_count,
      SUM(estimated_affected_citizens) as total_affected
    FROM incidents
    GROUP BY location_name, ROUND(latitude::numeric, 3), ROUND(longitude::numeric, 3)
    HAVING COUNT(*) >= 1
    ORDER BY incident_count DESC
    LIMIT 20
  `);

  return res.rows.map(h => ({
    location: h.location_name || `Cluster (${h.lat_cluster}, ${h.lon_cluster})`,
    latitude: parseFloat(h.lat_cluster),
    longitude: parseFloat(h.lon_cluster),
    incident_count: parseInt(h.incident_count, 10),
    categories: h.categories,
    highest_priority: h.highest_priority,
    recurrence_count: parseInt(h.recurrence_count, 10),
    total_affected: parseInt(h.total_affected || 0, 10),
    risk_level: parseInt(h.recurrence_count, 10) > 0 || h.highest_priority === 'P1' ? 'HIGH' : 'MEDIUM'
  }));
}

export default {
  getSystemAnalytics,
  getDepartmentAnalytics,
  getHotspots
};
