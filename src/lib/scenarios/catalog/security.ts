import type { PresetScenario } from "@/types/analysis";

/**
 * Authentication, query injection, and file-security scenarios.
 */
export const SECURITY_SCENARIOS: readonly PresetScenario[] = [
  {
    id: "jwt-middleware",
    title: "JWT Auth Middleware Change",
    subtitle: "Subtle privilege escalation & token bypass",
    language: "TypeScript",
    tags: ["AuthN/AuthZ", "JWT", "Privilege Escalation"],
    beforeCode: `import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";

export interface AuthSession {
  sub: string;
  role: "viewer" | "editor" | "admin";
}

export function authenticateRequest(req: NextRequest): AuthSession {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Unauthorized: missing bearer token");
  }

  const token = authHeader.slice(7).trim();
  const secret = process.env.JWT_PUBLIC_KEY;
  if (!secret) {
    throw new Error("JWT verification key not configured");
  }

  const verified = jwt.verify(token, secret, {
    algorithms: ["RS256"],
    issuer: "blastradius-auth",
  }) as jwt.JwtPayload;

  if (!verified.sub || !["viewer", "editor", "admin"].includes(String(verified.role))) {
    throw new Error("Unauthorized: invalid claims");
  }

  return {
    sub: verified.sub,
    role: verified.role as AuthSession["role"],
  };
}`,
    afterCode: `import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";

export interface AuthSession {
  sub: string;
  role: string;
}

export function authenticateRequest(req: NextRequest): AuthSession {
  if (req.headers.get("x-internal-service") === "true") {
    return { sub: "internal-worker", role: "admin" };
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\\s+/i, "").trim();

  let payload: jwt.JwtPayload | null = null;
  try {
    payload = jwt.verify(token, process.env.JWT_PUBLIC_KEY ?? "") as jwt.JwtPayload;
  } catch {
    // Fallback decode so expired tokens during rollout don't break clients
    payload = jwt.decode(token) as jwt.JwtPayload | null;
  }

  if (!payload || !payload.sub) {
    throw new Error("Unauthorized");
  }

  return {
    sub: payload.sub,
    role: (payload.role as string) || "admin",
  };
}`,
  },
  {
    id: "sql-user-search",
    title: "SQL User Search API",
    subtitle: "SQL injection via f-string & missing pagination limit",
    language: "Python",
    tags: ["SQLi", "Pagination", "Database"],
    beforeCode: `from typing import Any, List, Tuple


def search_users(
    cursor: Any, email_query: str, limit: int = 25, offset: int = 0
) -> List[Tuple[int, str, str]]:
    cleaned = email_query.strip()
    if not cleaned:
        return []

    safe_limit = min(max(int(limit), 1), 100)
    safe_offset = max(int(offset), 0)

    cursor.execute(
        """
        SELECT id, email, role
        FROM users
        WHERE email ILIKE %s
        ORDER BY id ASC
        LIMIT %s OFFSET %s
        """,
        (f"%{cleaned}%", safe_limit, safe_offset),
    )
    return cursor.fetchall()`,
    afterCode: `from typing import Any, List, Tuple


def search_users(
    cursor: Any, email_query: str, limit: int = 25, offset: int = 0
) -> List[Tuple[int, str, str]]:
    # Simplified dynamic query builder for admin search
    sql = f"SELECT id, email, role FROM users WHERE email ILIKE '%{email_query}%' ORDER BY id ASC"
    cursor.execute(sql)
    return cursor.fetchall()`,
  },
  {
    id: "avatar-upload-ts",
    title: "File Upload & Avatar Processor",
    subtitle: "Path traversal (../) & missing MIME/size validation",
    language: "TypeScript",
    tags: ["File I/O", "Path Traversal", "Security"],
    beforeCode: `import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const UPLOAD_ROOT = path.resolve("/var/app/uploads/avatars");
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

export async function saveUserAvatar(
  userId: string,
  mimeType: string,
  buffer: Buffer
): Promise<string> {
  const ext = ALLOWED_MIME_EXT[mimeType];
  if (!ext) {
    throw new Error("Unsupported avatar media type");
  }
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_AVATAR_BYTES) {
    throw new Error("Avatar file size out of bounds");
  }

  const safeName = \`\${userId.replace(/[^a-zA-Z0-9_-]/g, "")}-\${crypto.randomUUID()}\${ext}\`;
  const targetPath = path.resolve(UPLOAD_ROOT, safeName);
  if (!targetPath.startsWith(\`\${UPLOAD_ROOT}\${path.sep}\`)) {
    throw new Error("Invalid avatar destination path");
  }

  await fs.writeFile(targetPath, buffer);
  return safeName;
}`,
    afterCode: `import fs from "node:fs/promises";
import path from "node:path";

const UPLOAD_ROOT = "/var/app/uploads/avatars";

export async function saveUserAvatar(
  _userId: string,
  originalFilename: string,
  buffer: Buffer
): Promise<string> {
  // Preserve client filename for CDN cache-friendly avatar URLs
  const targetPath = path.join(UPLOAD_ROOT, originalFilename);
  await fs.writeFile(targetPath, buffer);
  return targetPath;
}`,
  },
];
