const { Scopes } = require('@aps_sdk/authentication');
require('dotenv').config();

const {
    APS_CLIENT_ID,
    APS_CLIENT_SECRET,
    APS_CALLBACK_URL,
    SERVER_SESSION_SECRET,
    PORT: ENV_PORT,
} = process.env;

if (!APS_CLIENT_ID || !APS_CLIENT_SECRET || !APS_CALLBACK_URL || !SERVER_SESSION_SECRET) {
    console.warn('Missing required environment variables. See README for .env setup.');
    process.exit(1);
}

/** Scopes for the 3-legged token used by this sample (read/write data, accounts, viewables). */
const INTERNAL_TOKEN_SCOPES = [
    Scopes.DataRead,
    Scopes.DataWrite,
    Scopes.AccountRead,
    Scopes.ViewablesRead,
];

const PORT = ENV_PORT || 8080;

const APS_BASE_URL = 'https://developer.api.autodesk.com';

/** Beta Construction Issues endpoints not yet covered by the Issues SDK helpers. */
const betaEndpoints = {
    pinsBatchGet: (projectId) =>
        `${APS_BASE_URL}/construction/issues/v1/projects/${projectId}/pins:batch-get`,
    placementsUpsert: (projectId, issueId) =>
        `${APS_BASE_URL}/construction/issues/v1/projects/${projectId}/issues/${issueId}/placements:upsert`,
    dataManagementVersion: (projectId, versionId) =>
        `${APS_BASE_URL}/data/v1/projects/${projectId}/versions/${encodeURIComponent(versionId)}`,
};

module.exports = {
    APS_CLIENT_ID,
    APS_CLIENT_SECRET,
    APS_CALLBACK_URL,
    SERVER_SESSION_SECRET,
    INTERNAL_TOKEN_SCOPES,
    PORT,
    APS_BASE_URL,
    betaEndpoints,
};