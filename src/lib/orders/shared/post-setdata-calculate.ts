import {
    getSoftOneEndpoint,
    parseJsonWithEncodingFallback,
    postSoftOne,
} from "@/lib/softone";
import type { CalculateSetDataEnvelope, SetDataObject } from "./setdata-envelope";

type PostSetDataCalculateParams = {
    payload: CalculateSetDataEnvelope<unknown, SetDataObject>;
    endpointEnvKey: string;
    logLabel: string;
    failureMessage: string;
};

type SetDataCalculateResult<TData = unknown> = {
    success?: boolean;
    message?: string;
    error?: string;
    errorcode?: number | string;
    data?: TData;
};

function forLogging(payload: CalculateSetDataEnvelope<unknown, SetDataObject>) {
    return {
        ...payload,
        clientID: `***${payload.clientID.slice(-6)} (len ${payload.clientID.length})`,
    };
}

export async function postSetDataCalculate<TData = unknown>({
    payload,
    endpointEnvKey,
    logLabel,
    failureMessage,
}: PostSetDataCalculateParams): Promise<TData> {
    const endpoint = getSoftOneEndpoint({ endpointEnvKey });

    console.info(
        `${logLabel} calculate -> ${endpoint} (${endpointEnvKey})`,
        JSON.stringify(forLogging(payload))
    );

    const response = await postSoftOne(payload, { endpoint });

    if (!response.ok) {
        const errorText = await response.text();
        console.error(
            `${logLabel} calculate HTTP ${response.status} error body:`,
            errorText
        );

        const detail = errorText.replace(/\s+/g, " ").trim().slice(0, 300);

        throw new Error(
            `${failureMessage} (HTTP ${response.status}${detail ? `: ${detail}` : ""})`
        );
    }

    const result = (await parseJsonWithEncodingFallback(
        response
    )) as SetDataCalculateResult<TData>;

    if (result.success === false) {
        console.error(`${logLabel} calculate rejected:`, JSON.stringify(result));

        const reason = String(result.error ?? result.message ?? "").trim();
        const code =
            result.errorcode !== undefined ? ` [${result.errorcode}]` : "";

        throw new Error(
            reason ? `${failureMessage}: ${reason}${code}` : `${failureMessage}${code}`
        );
    }

    if (!result.data) {
        throw new Error(failureMessage);
    }

    return result.data;
}