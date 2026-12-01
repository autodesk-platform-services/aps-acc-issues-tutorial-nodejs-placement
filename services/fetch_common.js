const fetch = require('node-fetch');

/**
 * Thin fetch wrappers for APS REST calls where the Node SDK does not expose an endpoint yet.
 * Non-2xx responses throw with status, status text, and body for easier debugging.
 */

async function parseErrorResponse(response) {
    const message = await response.text();
    throw new Error(`${response.status} ${response.statusText} ${message}`);
}

async function get(endpoint, headers) {
    const response = await fetch(endpoint, { headers });
    if (response.status === 200) {
        return response.json();
    }
    await parseErrorResponse(response);
}

async function post(endpoint, headers, body) {
    const response = await fetch(endpoint, {
        method: 'POST',
        headers: headers || {},
        body: body ?? null,
    });
    if (response.status === 200 || response.status === 201) {
        return response.json();
    }
    if (response.status === 202 || response.status === 204) {
        return true;
    }
    await parseErrorResponse(response);
}

module.exports = { get, post };