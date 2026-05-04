/**
 * Auth middleware — JWT token validation and page-level access control.
 */

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthConfig, PageFrontmatter } from './types.js';

export interface TokenPayload {
  sub: string;
  role?: string;
  iat?: number;
  exp?: number;
  [key: string]: any;
}

/**
 * Extract the token from the request (header or cookie).
 */
export function extractToken(
  req: Request,
  config?: AuthConfig
): string | null {
  const headerName = config?.token_header || 'Authorization';
  const header = req.headers[headerName.toLowerCase()];

  if (header && typeof header === 'string') {
    if (header.startsWith('Bearer ')) {
      return header.slice(7);
    }
    return header;
  }

  // Also check cookies
  const cookieToken = (req as any).cookies?.mdui_token;
  if (cookieToken) return cookieToken;

  // Check query param (for LLM API convenience)
  const queryToken = req.query.token;
  if (typeof queryToken === 'string') return queryToken;

  return null;
}

/**
 * Verify a JWT token and return the decoded payload.
 */
export function verifyToken(
  token: string,
  config: AuthConfig
): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, config.secret, {
      issuer: config.issuer,
    }) as TokenPayload;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Check if a request is authorized to access a page based on its auth requirement.
 */
export function checkPageAuth(
  frontmatter: PageFrontmatter,
  token: string | null,
  authConfig?: AuthConfig
): { authorized: boolean; reason?: string } {
  const authLevel = frontmatter.auth || 'public';

  // Public pages — always accessible
  if (authLevel === 'public') {
    return { authorized: true };
  }

  // Token required
  if (!token) {
    return { authorized: false, reason: 'Authentication required' };
  }

  if (!authConfig?.secret) {
    return { authorized: false, reason: 'Auth not configured on server' };
  }

  const payload = verifyToken(token, authConfig);
  if (!payload) {
    return { authorized: false, reason: 'Invalid or expired token' };
  }

  // Role-based: auth: "role:admin"
  if (authLevel.startsWith('role:')) {
    const requiredRole = authLevel.slice(5);
    if (payload.role !== requiredRole) {
      return {
        authorized: false,
        reason: `Role "${requiredRole}" required`,
      };
    }
  }

  return { authorized: true };
}

/**
 * Express middleware that validates the agent/LLM API token.
 * Used for the /api/mdui/* endpoints.
 */
export function agentAuthMiddleware(authConfig?: AuthConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!authConfig?.secret) {
      // No auth configured — allow all
      return next();
    }

    const token = extractToken(req, authConfig);
    if (!token) {
      return res.status(401).json({ error: 'Agent token required' });
    }

    const payload = verifyToken(token, authConfig);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid agent token' });
    }

    // Attach payload to request for downstream use
    (req as any).agentPayload = payload;
    next();
  };
}

/**
 * Generate a JWT token (utility for testing / login endpoints).
 */
export function generateToken(
  payload: Record<string, any>,
  config: AuthConfig,
  expiresIn: string = '24h'
): string {
  return jwt.sign(payload, config.secret, {
    issuer: config.issuer,
    expiresIn: expiresIn as any,
  });
}
