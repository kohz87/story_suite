// Story Director v2, part **cast**: one planner call, asked once more after a failed connection. The planner runs in the background
// (no reply waits on it), so the only time limit is the call's own (CALL_MS, in the request); there is no second wait to count.

/** The errors a planner call is asked again for: a connection that failed. A refusal, an empty answer or a time-out is not asked again. */
const RETRY_ON = new Set(['FAILED']);

/** `model.callModel(request)`, asked once more (two requests at most) when the first failed with a broken connection. */
export async function callOnce(model, request) {
    const first = await model.callModel(request);
    if (first?.ok || !RETRY_ON.has(first?.error)) return first;
    return model.callModel(request);
}
