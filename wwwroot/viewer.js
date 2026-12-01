import { loadIssuePin } from './issues.js';

let viewer = null;

export function getViewer() {
    return viewer;
}

async function getAccessToken(callback) {
    try {
        const resp = await fetch('/api/auth/token');
        if (!resp.ok) {
            throw new Error(await resp.text());
        }
        const { access_token, expires_in } = await resp.json();
        callback(access_token, expires_in);
    } catch (err) {
        alert('Could not obtain access token. See the console for more details.');
        console.error(err);
    }
}

export function initViewer(container) {
    return new Promise((resolve) => {
        // Route model/derivative requests to the correct regional endpoint (EMEA, AUS, GBR, etc.)
        if (Autodesk.Viewing.FeatureFlags?.set) {
            Autodesk.Viewing.FeatureFlags.set('DS_ENDPOINTS', true);
        }
        Autodesk.Viewing.Initializer(
            { env: 'AutodeskProduction2', api: 'streamingV2', getAccessToken },
            () => {
                viewer = new Autodesk.Viewing.GuiViewer3D(container, {
                    extensions: ['Autodesk.DocumentBrowser'],
                });
                viewer.start();
                viewer.setTheme('light-theme');
                resolve(viewer);
            }
        );
    });
}

function encodeDocumentIdForViewer(urnOrVersionUrn) {
    if (!urnOrVersionUrn) {
        throw new Error('Missing document URN');
    }
    if (urnOrVersionUrn.startsWith('urn:adsk.') || urnOrVersionUrn.startsWith('urn:')) {
        if (typeof Autodesk.Viewing.toUrlSafeBase64 === 'function') {
            return Autodesk.Viewing.toUrlSafeBase64(urnOrVersionUrn);
        }
        return btoa(urnOrVersionUrn)
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=/g, '');
    }
    return urnOrVersionUrn;
}

export function loadModel(viewerInstance, urnOrVersionUrn, viewableId) {
    return new Promise((resolve, reject) => {
        const encodedUrn = encodeDocumentIdForViewer(urnOrVersionUrn);
        const documentId = 'urn:' + encodedUrn;

        function onDocumentLoadSuccess(doc) {
            const viewable = viewableId
                ? doc.getRoot().findByGuid(viewableId)
                : doc.getRoot().getDefaultGeometry();
            viewerInstance
                .loadDocumentNode(doc, viewable)
                .then(() => loadIssuePin(viewerInstance).then(() => resolve(viewerInstance)))
                .catch(reject);
        }

        function onDocumentLoadFailure(code, message, errors) {
            console.error('Document.load failed', { documentId, code, message, errors });
            reject({ code, message, errors });
        }

        Autodesk.Viewing.Document.load(documentId, onDocumentLoadSuccess, onDocumentLoadFailure);
    });
}