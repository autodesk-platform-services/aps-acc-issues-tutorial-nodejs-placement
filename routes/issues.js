const express = require('express');
var bodyParser = require('body-parser');

const { authRefreshMiddleware,
    getIssues,
    createOrModifyIssues,
    getIssueSubtypes,
    getIssueRootcauses,
    getIssueCustomAttributesDefs,
    getIssueUserProfile,
    getPlacementIssuePins,
    getDocumentUrn,
    getIssueTypes,
    upsertPinToIssue,
    getIssuesByDocument
} = require('../services/aps.js');

let router = express.Router();

router.use(authRefreshMiddleware);

//get issues
router.get('/api/issues/issues', async function (req, res, next) {
    try {
        const issues = await getIssues(req.query.projectId, req.internalOAuthToken.access_token);
        const reordered = issues.map(item => {
            const { id, displayId, title, description, status, issueSubtypeId, placements, ...rest } = item;
            return { id, displayId, title, description, status, issueSubtypeId, placements, ...rest };
        });
        res.json(reordered);
    } catch (err) {
        next(err);
    }
});

//create new issue or modify issue
router.post('/api/issues/issues', bodyParser.json(), async function (req, res, next) {
    const projectId = req.body.projectId;
    const issues = req.body.data;

    try {
        const importResults = await createOrModifyIssues(projectId, req.internalOAuthToken.access_token, issues);
        res.json(importResults);

    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/subtypes', async function (req, res, next) {
    try {
        const subTypes = await getIssueSubtypes(req.query.projectId, req.internalOAuthToken.access_token);
        res.json(subTypes);
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/types', async function (req, res, next) {
    try {
        const subTypes = await getIssueTypes(req.query.projectId, req.internalOAuthToken.access_token);
        res.json(subTypes);
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/rootcauses', async function (req, res, next) {
    try {
        const rootcauses = await getIssueRootcauses(req.query.projectId, req.internalOAuthToken.access_token);
        res.json(rootcauses);
    } catch (err) {
        next(err);
    }
});

router.get('/api/issues/customAttDefs', async function (req, res, next) {
    try {
        const customAttributes = await getIssueCustomAttributesDefs(req.query.projectId, req.internalOAuthToken.access_token);
        res.json(customAttributes);
    } catch (err) {
        next(err);
    }
});


router.get('/api/issues/issueUserProfile', async function (req, res, next) {
    try {
        const issueUserProfile = await getIssueUserProfile(req.query.projectId, req.internalOAuthToken.access_token);
        res.json([issueUserProfile]);
    } catch (err) {
        next(err);
    }
});

//get pin data of placement issue
router.post('/api/issues/get-placements', bodyParser.json(), async function (req, res, next) {
    const projectId = req.body.projectId;
    const lineageUrn = req.body.lineageUrn;
    const guid = req.body.guid;


    try {
        const allIssues = await getIssuesByDocument(projectId, req.internalOAuthToken.access_token, lineageUrn);

        const issuesOfThisViewable = allIssues.filter(issue => {
            if (issue.placements && issue.placements.length > 0) {
                for (const placement of issue.placements) {
                    if (placement.viewable && placement.viewable.guid === guid) {
                        return true;
                    }
                }
            }
            return false;
        });

        const issueIds = issuesOfThisViewable.map(item => item.id);

        const payload = {
            issueIds: issueIds,
            'filter[placements.lineageUrn]': [
                lineageUrn
            ]
        }

        const pins = await getPlacementIssuePins(projectId, req.internalOAuthToken.access_token, payload);


        const mergedArray = issuesOfThisViewable.map(item1 => {
            // Find the corresponding item in jsonArray2 by matching the 'id'
            const item2 = pins.results.find(item2 => item2.issueId === item1.id);

            // If a corresponding item is found, add it as a 'pin' property
            if (item2) {
                return { ...item1, pin: item2 };  // Add 'pin' as an array with item2 inside
            }

            // If no match is found, just return the item from jsonArray1
            return { ...item1, pin: {} };  // Empty array for 'pin' if no match
        });


        const documentVersionUrn = pins.results[0].viewableInfo.documentVersionUrn;
        const documentData = await getDocumentUrn('b.' + projectId, documentVersionUrn, req.internalOAuthToken.access_token);
        const derivativesUrn = documentData.relationships.derivatives.data.id;
        const placementsData = {
            documentVersionUrn: documentVersionUrn,
            derivativesUrn: derivativesUrn,
            lineageUrn: lineageUrn,
            guid: guid,
            issueInThisDocument: mergedArray
        }
        res.json(placementsData);

    } catch (err) {
        next(err);
    }
});

//upsert issue
router.post('/api/issues/upsert', bodyParser.json(), async function (req, res, next) {
    const projectId = req.body.projectId;
    const issueId = req.body.issueId;
    const payload = req.body.data;

    try {
        const importResults = await upsertPinToIssue(projectId, issueId, payload, req.internalOAuthToken.access_token);
        res.json(importResults);
    } catch (err) {
        next(err);
    }
});


module.exports = router;
