// AWS Signature Version 4 signing for REST calls made from backend functions.
// Works with the Web Crypto API available in the function runtime.

const encoder = new TextEncoder();

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(data) {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  return toHex(await crypto.subtle.digest('SHA-256', bytes));
}

async function hmac(keyBytes, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const payload = typeof data === 'string' ? encoder.encode(data) : data;
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, payload));
}

export function uriEncode(value) {
  return encodeURIComponent(String(value)).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()
  );
}

export function encodeKeyPath(path) {
  return String(path)
    .split('/')
    .map((part) => uriEncode(part))
    .join('/');
}

export function amzDateNow() {
  return new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function canonicalQueryString(params) {
  return [...params.entries()]
    .map(([k, v]) => [uriEncode(k), uriEncode(v)])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
}

async function signingKey(secretAccessKey, dateStamp, region, service) {
  let key = await hmac(encoder.encode('AWS4' + secretAccessKey), dateStamp);
  key = await hmac(key, region);
  key = await hmac(key, service);
  key = await hmac(key, 'aws4_request');
  return key;
}

/**
 * Sign an AWS REST request with SigV4 headers.
 * Returns the headers to send (including Authorization).
 */
export async function signAwsRequest({
  method,
  url,
  headers = {},
  body = '',
  service,
  region,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  amzDate,
}) {
  const parsed = new URL(url);
  const dateTime = amzDate || amzDateNow();
  const dateStamp = dateTime.slice(0, 8);
  const payloadHash = await sha256Hex(body || '');

  const merged = { host: parsed.host, 'x-amz-date': dateTime, ...headers };
  if (sessionToken) merged['x-amz-security-token'] = sessionToken;
  if (service === 's3') merged['x-amz-content-sha256'] = payloadHash;

  const headerNames = Object.keys(merged)
    .map((name) => name.toLowerCase())
    .sort();

  const canonicalHeaders = headerNames
    .map((name) => {
      const original = Object.keys(merged).find((k) => k.toLowerCase() === name);
      const value = String(merged[original]).trim().replace(/\s+/g, ' ');
      return `${name}:${value}\n`;
    })
    .join('');

  const signedHeaders = headerNames.join(';');
  const canonicalRequest = [
    method.toUpperCase(),
    parsed.pathname || '/',
    canonicalQueryString(parsed.searchParams),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    dateTime,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const key = await signingKey(secretAccessKey, dateStamp, region, service);
  const signature = toHex(await hmac(key, stringToSign));

  return {
    headers: {
      ...merged,
      Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    signature,
  };
}

/**
 * Build a time limited presigned URL for an S3 object.
 */
export async function presignS3Url({
  bucket,
  key,
  region,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  expiresIn = 3600,
  method = 'GET',
  amzDate,
}) {
  const host = `${bucket}.s3.${region}.amazonaws.com`;
  const path = '/' + encodeKeyPath(key);
  const dateTime = amzDate || amzDateNow();
  const dateStamp = dateTime.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const params = new Map();
  params.set('X-Amz-Algorithm', 'AWS4-HMAC-SHA256');
  params.set('X-Amz-Credential', `${accessKeyId}/${credentialScope}`);
  params.set('X-Amz-Date', dateTime);
  params.set('X-Amz-Expires', String(expiresIn));
  params.set('X-Amz-SignedHeaders', 'host');
  if (sessionToken) params.set('X-Amz-Security-Token', sessionToken);

  const query = canonicalQueryString(params);
  const canonicalRequest = [
    method.toUpperCase(),
    path,
    query,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    dateTime,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signing = await signingKey(secretAccessKey, dateStamp, region, 's3');
  const signature = toHex(await hmac(signing, stringToSign));

  return `https://${host}${path}?${query}&X-Amz-Signature=${signature}`;
}