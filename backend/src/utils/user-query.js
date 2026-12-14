export const safeUserQuery = `
  SELECT u.id,u.username AS name,u.email,u.role_id AS "roleId",
    r.name AS "roleName",u.active,u.created_at AS "createdAt"
  FROM users u JOIN roles r ON r.id=u.role_id
`;
