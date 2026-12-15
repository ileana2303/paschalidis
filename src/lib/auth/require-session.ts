import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { normalizeBranchCode } from "@/lib/auth/branches";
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

/** True when the session may act as this branch (one of its signed branches). */
export function canUseBranch(session: SessionUser, branch: unknown): boolean {
    const code = normalizeBranchCode(branch as string | number | null | undefined);
    return code !== "" && session.branches.includes(code);
}

function branchMessage(branch: unknown) {
    const code = normalizeBranchCode(branch as string | number | null | undefined);
    return `Δεν έχετε πρόσβαση στο κατάστημα ${code || "(κενό)"}.`;
}

/** 403 response for a branch the session may not act as. */
export function branchForbiddenResponse(branch: unknown) {
    return NextResponse.json(
        { success: false, message: branchMessage(branch) },
        { status: 403 }
    );
}

/** Thrown by assertBranchAccess; order routes turn it into a 403. */
export class BranchAccessError extends Error {
    readonly status = 403;

    constructor(branch: unknown) {
        super(branchMessage(branch));
        this.name = "BranchAccessError";
    }
}

/** Throws BranchAccessError unless the session may act as every given branch. */
export function assertBranchAccess(session: SessionUser, ...branches: unknown[]) {
    const denied = branches.find((branch) => !canUseBranch(session, branch));
    if (denied !== undefined) throw new BranchAccessError(denied);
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
