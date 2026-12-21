import { createHmac, timingSafeEqual } from "node:crypto";

/** Twilio signs the full URL plus the POST fields in name order. */
export function twilioSignature(token: string, url: string, params: Record<string, string>) {
  const data = Object.keys(params)
    .sort()
    .reduce((text, key) => text + key + params[key], url);
  return createHmac("sha1", token).update(data, "utf8").digest("base64");
}

export function twilioSignatureOk(token: string, url: string, params: Record<string, string>, signature: string) {
  if (!token || !signature) return false;
  const expected = twilioSignature(token, url, params);
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function formParams(form: FormData) {
  const params: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") params[key] = value;
  }
  return params;
}
