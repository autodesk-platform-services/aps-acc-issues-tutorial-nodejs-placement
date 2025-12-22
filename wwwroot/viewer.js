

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
    return new Promise(function (resolve, reject) {
        Autodesk.Viewing.Initializer({ env: 'AutodeskProduction2',  
                                       api: 'streamingV2',
                                       getAccessToken }, function () {
            const config = {
                extensions: ['Autodesk.DocumentBrowser']
            };
            viewer = new Autodesk.Viewing.GuiViewer3D(container, config);
            viewer.start();
            viewer.setTheme('light-theme');
            resolve(viewer);
        });
    });
}

async function onGeometryLoaded(evt) {
    await loadIssuePin(viewer);
}

export function loadModel(viewer, urn,viewableId) {
    return new Promise(function (resolve, reject) {
        function onDocumentLoadSuccess(doc) {
            viewer.loadDocumentNode(doc, 
                                    viewableId?doc.getRoot().findByGuid(viewableId) :
                                    doc.getRoot().getDefaultGeometry()).then(()=>{
                                         onGeometryLoaded({ type: 'manual-trigger' });
 
                                    })
            resolve(viewer.loadDocumentNode(doc, viewableId?doc.getRoot().findByGuid(viewableId) :doc.getRoot().getDefaultGeometry()));
        }
        function onDocumentLoadFailure(code, message, errors) {
            reject({ code, message, errors });
        }
        //viewer.setLightPreset(0);
        Autodesk.Viewing.Document.load('urn:' + urn, onDocumentLoadSuccess, onDocumentLoadFailure);
    });
}


