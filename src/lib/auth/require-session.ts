import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { canAccessPath, hasPermission } from "@/lib/auth/permissions";
import { verifySessionToken, type SessionUser } from "@/lib/auth/session-token";

const UNAUTHORIZED_MESSAGE = "Απαιτείται σύνδεση.";
const FORBIDDEN_MESSAGE = "Δεν έχετε δικαίωμα πρόσβασης.";

type RequireSessionOptions = {
    /** The caller must be allowed to open this page (its module), or any one of these pages. */
    path?: string | readonly string[];
    /** The caller must hold this module or feature code. */
    permission?: string;
    /** Extra fields for the error body, so list routes keep their response shape. */
    errorBody?: Record<string, unknown>;
};

/** The verified session from the request cookie, or null. Presence alone is never enough. */
export function getRequestSession(req: NextRequest): Promise<SessionUser | null> {
    return verifySessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
}

/** True when the session may open at least one of the given pages. */
export function canAccessAnyPath(
    session: SessionUser,
    paths: string | readonly string[]
): boolean {
    return (typeof paths === "string" ? [paths] : paths).some((path) =>
        canAccessPath(session, path)
    );
}

/**
 * Verifies the signed session cookie and, optionally, a page or permission.
 * Returns the session, or a 401/403 response to return as-is:
 *
 *     const session = await requireSession(req);
 *     if (session instanceof NextResponse) return session;
 */
export async function requireSession(
    req: NextRequest,
    { path, permission, errorBody }: RequireSessionOptions = {}
): Promise<SessionUser | NextResponse> {
    const session = await getRequestSession(req);

    if (!session) {
        return NextResponse.json(
            { success: false, message: UNAUTHORIZED_MESSAGE, ...errorBody },
            { status: 401 }
        );
    }

    if (
        (path && !canAccessAnyPath(session, path)) ||
        (permission && !hasPermission(session, permission))
    ) {
        return NextResponse.json(
            { success: false, message: FORBIDDEN_MESSAGE, ...errorBody },
            { status: 403 }
        );
    }

    return session;
}
