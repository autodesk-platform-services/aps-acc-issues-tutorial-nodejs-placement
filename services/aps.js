const { SdkManagerBuilder } = require('@aps_sdk/autodesk-sdkmanager');
const { AuthenticationClient, ResponseType } = require('@aps_sdk/authentication');
const { DataManagementClient } = require('@aps_sdk/data-management');
const { IssuesClient } = require('@aps_sdk/construction-issues');
const { AdminClient } = require('@aps_sdk/construction-account-admin');
const { post, get } = require('./fetch_common');

const {
    APS_CLIENT_ID,
    APS_CLIENT_SECRET,
    APS_CALLBACK_URL,
    INTERNAL_TOKEN_SCOPES,
    betaEndpoints,
} = require('../config.js');

const service = module.exports = {};

const sdk = SdkManagerBuilder.create().build();
const sdkClientOptions = { sdkManager: sdk };

const authenticationClient = new AuthenticationClient(sdkClientOptions);
const dataManagementClient = new DataManagementClient(sdkClientOptions);
const issuesClient = new IssuesClient(sdkClientOptions);
const adminClient = new AdminClient(sdkClientOptions);

/** Accumulates paginated SDK list responses until all pages are fetched. */
async function fetchAllPages(requestPage) {
    const allResults = [];
    let offset = 0;
    let totalResults = 0;

    do {
        const resp = await requestPage(offset);
        const page = resp.results ?? [];
        console.log(`Fetched ${page.length} records (offset ${offset})`);
        allResults.push(...page);
        offset += resp.pagination.limit;
        totalResults = resp.pagination.totalResults;
    } while (offset < totalResults);

    return allResults;
}

function bearerHeaders(token, json = false) {
    const headers = { Authorization: `Bearer ${token}` };
    if (json) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

// --- Authentication ---

service.getAuthorizationUrl = () =>
    authenticationClient.authorize(APS_CLIENT_ID, ResponseType.Code, APS_CALLBACK_URL, INTERNAL_TOKEN_SCOPES);

service.authCallbackMiddleware = async (req, res, next) => {
    const internalCredentials = await authenticationClient.getThreeLeggedToken(
        APS_CLIENT_ID,
        req.query.code,
        APS_CALLBACK_URL,
        { clientSecret: APS_CLIENT_SECRET }
    );

    req.session.internal_token = internalCredentials.access_token;
    req.session.refresh_token = internalCredentials.refresh_token;
    req.session.expires_at = Date.now() + internalCredentials.expires_in * 1000;
    next();
};

service.authRefreshMiddleware = async (req, res, next) => {
    const { refresh_token, expires_at } = req.session;
    if (!refresh_token) {
        res.status(401).end();
        return;
    }

    if (expires_at < Date.now()) {
        const internalCredentials = await authenticationClient.refreshToken(refresh_token, APS_CLIENT_ID, {
            clientSecret: APS_CLIENT_SECRET,
            scopes: INTERNAL_TOKEN_SCOPES,
        });

        req.session.internal_token = internalCredentials.access_token;
        req.session.refresh_token = internalCredentials.refresh_token;
        req.session.expires_at = Date.now() + internalCredentials.expires_in * 1000;
    }

    req.internalOAuthToken = {
        access_token: req.session.internal_token,
        expires_in: Math.round((req.session.expires_at - Date.now()) / 1000),
    };
    next();
};

service.getUserProfile = (accessToken) => authenticationClient.getUserInfo(accessToken);

// --- Data Management ---

service.getHubs = async (accessToken) => {
    const resp = await dataManagementClient.getHubs({ accessToken });
    return resp.data;
};

service.getProjects = async (hubId, accessToken) => {
    const resp = await dataManagementClient.getHubProjects(hubId, { accessToken });
    return resp.data;
};

// --- Issues ---

service.getIssues = (projectId, token) =>
    fetchAllPages((offset) => issuesClient.getIssues(projectId, { accessToken: token, offset }));

service.getIssuesByDocument = (projectId, token, filterLinkedDocumentUrn) => {
    const linkedDocumentUrns = filterLinkedDocumentUrn == null
        ? undefined
        : Array.isArray(filterLinkedDocumentUrn)
            ? filterLinkedDocumentUrn
            : [filterLinkedDocumentUrn];

    return fetchAllPages((offset) =>
        issuesClient.getIssues(projectId, {
            accessToken: token,
            offset,
            filterLinkedDocumentUrn: linkedDocumentUrns,
        })
    );
};

service.createOrModifyIssues = async (projectId, token, data) => {
    const results = { created: [], modified: [], failed: [] };

    await Promise.all(
        data.map(async (oneIssueData) => {
            try {
                const { id, csvRowNum, ...payload } = oneIssueData;
                const isNewIssue = id === '' || id === undefined || id === null;

                if (isNewIssue) {
                    const resp = await issuesClient.createIssue(projectId, payload, { accessToken: token });
                    results.created.push({ id: resp.id, csvRowNum });
                    console.log(`Created issue ${resp.id} (CSV row ${csvRowNum})`);
                } else {
                    const resp = await issuesClient.patchIssueDetails(projectId, id, payload, { accessToken: token });
                    results.modified.push({ id: resp.id, csvRowNum });
                    console.log(`Modified issue ${resp.id} (CSV row ${csvRowNum})`);
                }
            } catch (e) {
                results.failed.push({ csvRowNum: oneIssueData.csvRowNum, reason: e.toString() });
                console.log(`Import failed for CSV row ${oneIssueData.csvRowNum}: ${e}`);
            }
        })
    );

    return results;
};

// --- Admin (project users) ---

service.getProjectUsers = (projectId, token) =>
    fetchAllPages((offset) => adminClient.getProjectUsers(projectId, { accessToken: token, offset }));

// --- Issue settings ---

service.getIssueSubtypes = async (projectId, token) => {
    const types = await fetchAllPages((offset) =>
        issuesClient.getIssuesTypes(projectId, { accessToken: token, include: 'subtypes', offset })
    );
    return types.flatMap((item) => item.subtypes ?? []);
};

service.getIssueTypes = (projectId, token) =>
    fetchAllPages((offset) =>
        issuesClient.getIssuesTypes(projectId, { accessToken: token, include: 'subtypes', offset })
    );

service.getIssueRootcauses = async (projectId, token) => {
    const categories = await fetchAllPages((offset) =>
        issuesClient.getRootCauseCategories(projectId, { accessToken: token, include: 'rootcauses', offset })
    );
    return categories.flatMap((item) => item.rootCauses ?? []);
};

service.getIssueCustomAttributesDefs = (projectId, token) =>
    fetchAllPages((offset) => issuesClient.getAttributeDefinitions(projectId, { accessToken: token, offset }));

service.getIssueUserProfile = (projectId, token) =>
    issuesClient.getUserProfile(projectId, { accessToken: token });

// --- Placements / pins (beta REST) ---

service.getPlacementIssuePins = async (projectId, token, payload) => {
    const endpoint = betaEndpoints.pinsBatchGet(projectId);
    const response = await post(endpoint, bearerHeaders(token, true), JSON.stringify(payload));
    console.log(
        `pins:batch-get project=${projectId} issueIds=${payload.issueIds?.length ?? 0} results=${response.results?.length ?? 0}`
    );
    return response;
};

service.getDocumentUrn = async (projectId, versionId, accessToken) => {
    const endpoint = betaEndpoints.dataManagementVersion(projectId, versionId);
    const response = await get(endpoint, bearerHeaders(accessToken));
    return response.data;
};

/**
 * Viewer Document.load id: url-safe base64 of the full version URN (APS simple-viewer urnify).
 * Kept server-side for symmetry with client encoding when needed for API responses.
 */
service.buildDerivativesUrn = (documentVersionUrn) => {
    if (!documentVersionUrn || !documentVersionUrn.startsWith('urn:')) {
        throw new Error('documentVersionUrn must be a version URN string');
    }
    return Buffer.from(documentVersionUrn, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

service.upsertPinToIssue = async (projectId, issueId, payload, token) => {
    const endpoint = betaEndpoints.placementsUpsert(projectId, issueId);
    return post(endpoint, bearerHeaders(token, true), JSON.stringify(payload));
};