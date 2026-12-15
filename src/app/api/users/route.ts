import { NextRequest, NextResponse } from "next/server";
import { getSoftOneClientID } from "@/lib/softone";
import type {
    AppUser,
    GetUserPayload,
    GetUserResponse,
    SaveUserPayload,
    SaveUserPermissionItem,
    SaveUserPermissions,
    SaveUserResponse,
    SaveUserRoutePayload,
    UserPermissions,
    UserWithPermissions,
} from "@/lib/users/types";
import { callUserService, getSession, jsonError, sessionCan } from "./_lib/shared";

function normalizePermissionItems(items: SaveUserPermissionItem[]): SaveUserPermissionItem[] {
    return items.map((item) =>
        typeof item === "string"
            ? item.trim()
            : { code: item.code.trim(), isActive: 0 as const }
    );
}

function normalizePermissions(value: SaveUserPermissions): SaveUserPermissions {
    return {
        modules: normalizePermissionItems(value.modules),
        features: normalizePermissionItems(value.features),
        branches: normalizePermissionItems(value.branches),
    };
}

function isPermissionItem(entry: unknown) {
    if (typeof entry === "string") return entry.trim().length > 0;
    if (!entry || typeof entry !== "object") return false;

    const permission = entry as { code?: unknown; isActive?: unknown };
    return (
        typeof permission.code === "string" &&
        permission.code.trim().length > 0 &&
        permission.isActive === 0
    );
}

function isCompletePermissions(value: unknown): value is SaveUserPermissions {
    if (!value || typeof value !== "object") {
        return false;
    }

    const { modules, features, branches } = value as Partial<SaveUserPermissions>;

    return [modules, features, branches].every(
        (items) => Array.isArray(items) && items.every(isPermissionItem)
    );
}

function hasValidNumericFlags(user: SaveUserRoutePayload["user"]) {
    return (["isActive", "isSuperAdmin", "isCustomer"] as const).every(
        (field) =>
            user[field] === undefined || user[field] === 0 || user[field] === 1
    );
}

function sanitizeUser(value: SaveUserRoutePayload["user"]) {
    const allowedFields: Array<keyof AppUser | "password"> = [
        "username",
        "password",
        "fname",
        "lname",
        "email",
        "mobile",
        "role",
        "mainBranch",
        "isActive",
        "isSuperAdmin",
        "isCustomer",
        "trdr",
    ];
    const user: Record<string, unknown> = {};

    for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(value, field)) {
            user[field] = value[field as keyof typeof value];
        }
    }

    user.username = String(value.username ?? "").trim();
    return user as SaveUserPayload["user"];
}

async function lookupUsers(clientID: string, username = "") {
    const payload: GetUserPayload = {
        clientID,
        ...(username ? { username } : {}),
    };

    return callUserService<GetUserResponse>(payload, "getUser");
}

/** The ERP's current record for exactly this username, or null. */
async function findUser(
    clientID: string,
    username: string
): Promise<UserWithPermissions | null> {
    const data = await lookupUsers(clientID, username);
    const normalized = username.toLocaleLowerCase();

    return (
        (data.users ?? []).find(
            (entry) => entry.user.username.toLocaleLowerCase() === normalized
        ) ?? null
    );
}

const PERMISSION_TYPES = ["modules", "features", "branches"] as const;

function activeCodes(permissions: UserPermissions | undefined, type: keyof UserPermissions) {
    return new Set(
        (permissions?.[type] ?? [])
            .filter((entry) => entry.isActive === 1)
            .map((entry) => entry.code.trim())
    );
}

/**
 * Why a caller who is not a super admin may not save this user, or null.
 * Such a caller may not touch super admins, make one, or grant a code
 * (module, feature, branch, main branch) that they do not hold themselves.
 * Codes the target already holds may be kept as they are.
 */
function getEscalationError(
    caller: UserWithPermissions,
    target: UserWithPermissions | null,
    user: SaveUserRoutePayload["user"],
    permissions: SaveUserPermissions | undefined
): string | null {
    if (caller.user.isSuperAdmin === 1) return null;

    if (target?.user.isSuperAdmin === 1) {
        return "Μόνο super admin μπορεί να επεξεργαστεί super admin.";
    }
    if (user.isSuperAdmin === 1) {
        return "Μόνο super admin μπορεί να ορίσει super admin.";
    }

    for (const type of PERMISSION_TYPES) {
        const callerCodes = activeCodes(caller.permissions, type);
        if (type === "branches") callerCodes.add(String(caller.user.mainBranch ?? "").trim());
        const targetCodes = activeCodes(target?.permissions, type);

        const granted = (permissions?.[type] ?? [])
            .filter((item): item is string => typeof item === "string")
            .map((code) => code.trim());
        const notAllowed = granted.find(
            (code) => !targetCodes.has(code) && !callerCodes.has(code)
        );
        if (notAllowed) {
            return `Δεν μπορείτε να δώσετε δικαίωμα που δεν έχετε: ${notAllowed}.`;
        }
    }

    const mainBranch = String(user.mainBranch ?? "").trim();
    const targetMainBranch = String(target?.user.mainBranch ?? "").trim();
    const callerBranches = activeCodes(caller.permissions, "branches");
    callerBranches.add(String(caller.user.mainBranch ?? "").trim());
    if (mainBranch && mainBranch !== targetMainBranch && !callerBranches.has(mainBranch)) {
        return `Δεν μπορείτε να ορίσετε κατάστημα που δεν έχετε: ${mainBranch}.`;
    }

    return null;
}

async function getUsers(req: NextRequest, username = "") {
    if (!sessionCan(await getSession(req), "users-list")) {
        return jsonError("Δεν έχετε δικαίωμα διαχείρισης χρηστών.", 403);
    }

    const clientID = getSoftOneClientID();
    if (!clientID) {
        return jsonError("Δεν έχει ρυθμιστεί ο SoftOne client ID.", 500);
    }

    return NextResponse.json(await lookupUsers(clientID, username));
}

/** List all users and permissions using an upstream payload of only { clientID }. */
export async function GET(req: NextRequest) {
    try {
        return await getUsers(req);
    } catch (error) {
        console.error("[users:getUser:list] Server error", error);
        return jsonError(
            error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
            500
        );
    }
}

/** Look up a single username, used while validating a new user. */
export async function POST(req: NextRequest) {
    try {
        const body = (await req.json().catch(() => ({}))) as {
            username?: unknown;
        };
        const username =
            typeof body.username === "string" ? body.username.trim() : "";

        if (!username) {
            return jsonError("Το username είναι υποχρεωτικό.", 400);
        }

        return await getUsers(req, username);
    } catch (error) {
        console.error("[users:getUser:lookup] Server error", error);
        return jsonError(
            error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
            500
        );
    }
}

/**
 * Create or update a user. Updating needs `edit-user`; a caller with only
 * `create-user` may save usernames that do not exist yet.
 */
export async function PATCH(req: NextRequest) {
    try {
        const session = await getSession(req);
        const canEdit = sessionCan(session, "edit-user");
        const canCreate = sessionCan(session, "create-user");

        if (!session || (!canEdit && !canCreate)) {
            return jsonError("Δεν έχετε δικαίωμα διαχείρισης χρηστών.", 403);
        }

        const clientID = getSoftOneClientID();
        if (!clientID) {
            return jsonError("Δεν έχει ρυθμιστεί ο SoftOne client ID.", 500);
        }

        const body = (await req.json().catch(() => ({}))) as Partial<SaveUserRoutePayload>;
        const username = String(body.user?.username ?? "").trim();

        if (!username) {
            return jsonError("Το username είναι υποχρεωτικό.", 400);
        }

        if (!body.user || !hasValidNumericFlags(body.user)) {
            return jsonError("Οι αριθμητικές σημαίες χρήστη πρέπει να είναι 0 ή 1.", 400);
        }

        if (
            body.user.isCustomer === 1 &&
            (!Number.isInteger(body.user.trdr) || Number(body.user.trdr) <= 0)
        ) {
            return jsonError("Απαιτείται έγκυρο TRDR για χρήστη πελάτη.", 400);
        }

        if (body.permissions !== undefined && !isCompletePermissions(body.permissions)) {
            return jsonError("Το σύνολο δικαιωμάτων δεν είναι έγκυρο.", 400);
        }

        // Read both accounts from the ERP: the session's codes may be up to 7 days old.
        const [caller, target] = await Promise.all([
            findUser(clientID, session.username),
            findUser(clientID, username),
        ]);

        if (!caller || caller.user.isActive !== 1) {
            return jsonError("Δεν ήταν δυνατή η επιβεβαίωση του λογαριασμού σας.", 403);
        }

        if (!canEdit && target) {
            return jsonError("Δεν έχετε δικαίωμα επεξεργασίας χρηστών.", 403);
        }

        const escalationError = getEscalationError(
            caller,
            target,
            body.user,
            body.permissions
        );
        if (escalationError) {
            return jsonError(escalationError, 403);
        }

        const payload: SaveUserPayload = {
            clientID,
            by: session.username,
            user: sanitizeUser({ ...body.user, username }),
            ...(body.permissions !== undefined
                ? { permissions: normalizePermissions(body.permissions) }
                : {}),
        };
        const data = await callUserService<SaveUserResponse>(payload, "saveUser");

        return NextResponse.json(data);
    } catch (error) {
        console.error("[users:saveUser] Server error", error);
        return jsonError(
            error instanceof Error ? error.message : "Σφάλμα διακομιστή.",
            500
        );
    }
}
