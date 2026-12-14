/**
 * Purpose: Defines the shared safe user listing query, including role and requester client/project fields.
 * Called by: Imported by authentication and user routes when returning account data.
 */
export const safeUserQuery = `
  SELECT u.id,u.username AS username,
    COALESCE(NULLIF(u.full_name,''),concat_ws(' ',u.first_name,u.last_name),u.username) AS name,
    u.first_name AS "firstName",u.last_name AS "lastName",
    COALESCE(NULLIF(u.full_name,''),concat_ws(' ',u.first_name,u.last_name),u.username) AS "fullName",
    u.email,u.role_id AS "roleId",r.name AS "roleName",u.active,
    CASE WHEN u.active THEN 'ACTIVE' ELSE 'DISABLED' END AS status,
    u.created_at AS "createdAt",u.updated_at AS "updatedAt",
    account.client_names AS "clientName",account.project_names AS "projectName",
    account.client_ids AS "clientIds",account.project_ids AS "projectIds"
  FROM users u JOIN roles r ON r.id=u.role_id
  LEFT JOIN LATERAL (
    SELECT string_agg(DISTINCT c.name, ', ' ORDER BY c.name) AS client_names,
      string_agg(DISTINCT p.name, ', ' ORDER BY p.name) AS project_names,
      array_agg(DISTINCT c.id) AS client_ids,array_agg(DISTINCT p.id) AS project_ids
    FROM requester_projects rp JOIN projects p ON p.id=rp.project_id JOIN clients c ON c.id=p.client_id
    WHERE rp.requester_user_id=u.id AND rp.status='active'
  ) account ON TRUE
`;
