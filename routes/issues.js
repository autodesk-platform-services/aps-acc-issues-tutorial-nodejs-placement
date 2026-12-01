const express = require('express');
const {
    authRefreshMiddleware,
    getIssues,
    createOrModifyIssues,
    getIssueSubtypes,
    getIssueRootcauses,
    getIssueCustomAttributesDefs,
    getIssueUserProfile,
    getPlacementIssuePins,
    getIssueTypes,
    upsertPinToIssue,
    getDocumentUrn,
} = require('../services/aps.js');

const router = express.Router();

router.use(authRefreshMiddleware);

// Promote key issue columns to the front of each JSON object for the table view.
function reorderIssueFields(issues) {
    return issues.map((item) => {
        const { id, displayId, title, description, status, issueSubtypeId, placements, ...rest } = item;
        return { id, displayId, title, description, status, issueSubtypeId, placements, ...rest };
    });
}

router.get('/api/issues/issues', async (req, res, next) => {
    try {
        const issues = await getIssues(req.query.projectId, req.internalOAuthToken.access_token);
        res.json(reorderIssueFields(issues));
    } catch (err) {
        next(err);
    }
});

router.post('/api/issues/issues', async (req, res, next) => {
    const { projectId, data: issues } = req.body;

    try {
        const importResults = await createOrModifyIssues(projectId, req.internalOAuthToken.access_token, issues);
        res.json(importResults);
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/subtypes', async (req, res, next) => {
    try {
        res.json(await getIssueSubtypes(req.query.projectId, req.internalOAuthToken.access_token));
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/types', async (req, res, next) => {
    try {
        res.json(await getIssueTypes(req.query.projectId, req.internalOAuthToken.access_token));
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/rootcauses', async (req, res, next) => {
    try {
        res.json(await getIssueRootcauses(req.query.projectId, req.internalOAuthToken.access_token));
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/customAttDefs', async (req, res, next) => {
    try {
        res.json(await getIssueCustomAttributesDefs(req.query.projectId, req.internalOAuthToken.access_token));
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/issueUserProfile', async (req, res, next) => {
    try {
        const issueUserProfile = await getIssueUserProfile(req.query.projectId, req.internalOAuthToken.access_token);
        res.json([issueUserProfile]);
    } catch (err) {
        next(err);
    }
});

/**
 * Loads pin + document metadata for a selected issue so the Viewer can show the model and pushpins.
 * Expects projectId, lineageUrn, guid, issueId, title, and status in the POST body.
 */
router.post('/api/issues/get-placements', async (req, res, next) => {
    const { projectId, lineageUrn, guid, issueId, title, status } = req.body;

    try {
        const issueIds = [issueId];
        const payload = {
            issueIds,
            'filter[placements.lineageUrn]': [lineageUrn],
        };

        const pins = await getPlacementIssuePins(projectId, req.internalOAuthToken.access_token, payload);

        if (!pins.results || pins.results.length === 0) {
            console.warn('pins:batch-get returned no results', { projectId, issueId, lineageUrn, guid });
            return res.status(404).json({
                error: 'No placement pins found for this issue and document.',
                hint: 'Confirm projectId matches the selected ACC project, and that lineageUrn matches placements[].lineageUrn from GET issues.',
                request: payload,
            });
        }

        const issueInThisDocument = issueIds.map((id) => {
            const pin = pins.results.find((result) => result.issueId === id);
            return { id, title, status, pin: pin ?? null };
        });

        const documentVersionUrn = pins.results[0].viewableInfo.documentVersionUrn;
        const documentData = await getDocumentUrn(
            'b.' + projectId,
            documentVersionUrn,
            req.internalOAuthToken.access_token
        );

        res.json({
            documentVersionUrn,
            derivativesUrn: documentData.relationships.derivatives.data.id,
            lineageUrn,
            guid,
            issueInThisDocument,
        });
    } catch (err) {
        next(err);
    }
});

router.post('/api/issues/upsert', async (req, res, next) => {
    const { projectId, issueId, data: payload } = req.body;

    try {
        const importResults = await upsertPinToIssue(
            projectId,
            issueId,
            payload,
            req.internalOAuthToken.access_token
        );
        res.json(importResults);
    } catch (err) {
        next(err);
    }
});

module.exports = router;