import { refreshTable, initTableTabs } from './table.js';

 // Continue to placement button - starts position capture
$('#continueToPlacement').click(async function () {
    const title = $('#issueTitle').val().trim();
    const issueSubtypeId = $('#modalIssueSubTypes').val();

    // Store form data globally for later use
    window.pendingIssue = {
        title: title,
        issueSubtypeId: issueSubtypeId,
        status: 'open' 
    };

    // Close modal
    document.getElementById('createIssueModal').style.display = 'none';

    await new Promise(resolve => setTimeout(resolve, 300));

    try {
        const { placements } = await startPositionCapture(); 
        if(!window.isUpsert){
            const newIssuePayload = {
                title: window.pendingIssue.title,
                issueSubtypeId: window.pendingIssue.issueSubtypeId,
                status: 'open',
                published: true,
                placements: placements
             }; 

            await createIssue(newIssuePayload);
                 refreshTable(window.projectId.replace('b.',''),window.projectId.replace('b.',''));

        }
        else{ 
             //asking user to select an issue in the table to upsert with the placement
            alert(`Please select the issue in the table to upsert with the placement.`);
            window.placementsToUpsert = placements;

             //await upsertIssue(placements);
        }
        //await reloadPinsForCurrentDocument();

        window.pendingIssue = null;
    } catch (error) {
        console.error('Issue creation failed:', error);
        alert('Issue creation failed. Please try again.');
    }
});

async function createIssue(newIssuePayload) {
    const projectId = window.projectId; 

    const data = { 
        projectId: window.projectId,
        data: [newIssuePayload]
    }  

     const resp = await axios.post(`/api/issues/issues`, data, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

     console.log('new issue (from Viewer) is created successfully:', resp.data);

     refreshTable(window.projectId.replace('b.',''),window.projectId.replace('b.',''));
}

export async function upsertIssue(issueId,placements) {
    const projectId = window.projectId; 
 
    const data = { 
        projectId: window.projectId,
        issueId: issueId,
        data: { placements }
    }  

     const resp = await axios.post(`/api/issues/upsert`, data, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

     console.log('the issue (from Viewer) is upserted successfully:', resp.data);
}

 

$('#cancelPlacement').click(async function () {
    document.getElementById('createIssueModal').style.display = 'none';
});

// Modal event handlers
$('#modalIssueTypes').change(function () {
    const selectedTypeId = $(this).val();
    populateModalSubTypes(selectedTypeId);
});

$('#modalIssueSubTypes').change(function () {
    validateModalForm();
});

$('#issueTitle').on('input', function () {
    validateModalForm();
});

let pinsLoadingInProgress = false; // Flag to prevent duplicate pin loading
export async function loadIssuePin(viewer) {

    // Prevent duplicate execution
    if (pinsLoadingInProgress)
        return;

    pinsLoadingInProgress = true;

    // Load PushPin extension with options to enable editing
    const pushPinOptions = {
        hideRfisButton: true,
        hideFieldIssuesButton: true,
        allowEdit: true,
        enableDragging: false
    };

    let extension = await viewer.loadExtension('Autodesk.BIM360.Extension.PushPin', pushPinOptions);

    try {
        extension.removeAllItems();
        extension.showAll();
    } catch (e) {
        console.warn('PushPin extension not ready:', e.message);
    }

    // Wait for everything to load before fetching pins
    setTimeout(async () => {
        try {
            const model = window.viewer.model;
            if (!model) {
                console.warn('No model loaded');
                return;
            }

            window.issueInThisDocument.forEach((issue, index) => {

                    let pin = issue.pin; // Assuming one placement and one pin per issue for simplicity
                    let transformedPosition;

                    if (model.is3d()) {
                        // 3D models: use API position directly (already in world coordinates)
                        transformedPosition = pin.position;
                    } else {
                        // 2D models: API stores normalized coordinates (0-1 range) that need to be converted back to model space
                        transformedPosition = convertUnitToModelPosition(model, pin.position);
                        transformedPosition.z = pin.z || 0;
                    }

                    const pushpinConfig = {
                        id: issue.id,
                        issueId: issue.id,
                        label: issue.title || 'Issue',
                        status: issue.status || 'open',
                        position: transformedPosition,  // Use the full transformed position object (includes x, y, z)
                        type: 'issues',
                        objectId: pin.objectId || null,
                        viewerState: pin.viewerState || null,
                        editable: false
                    };

                    // For 3D models, also include externalId if available
                    if (model.is3d() && pin.externalId) {
                        pushpinConfig.externalId = pin.externalId;
                    }

                    // Use loadItemsV2 for 3D models, loadItems for 2D
                    if (model.is3d()) {
                        extension.loadItemsV2([pushpinConfig]);
                    } else {
                        extension.loadItems([pushpinConfig]);
                    }
            });

        } catch (error) {
            console.error('Error loading pins:', error);
        } finally {
            pinsLoadingInProgress = false;

            //select the pin that corresponds to the current row after a short delay
          
                try {
                    const pushPinExtension = viewer.getExtension('Autodesk.BIM360.Extension.PushPin');
                    if (!pushPinExtension) {
                        console.warn('PushPin extension not loaded');
                        return;
                    }

                    const row = window.currentRow;
                    if (!row) {
                        console.warn('No current row selected');
                        return;
                    }

                    const issueId = row.id;
                    const pushPinManager = pushPinExtension.pushPinManager;
                    const pinItem = pushPinManager.getItemById(issueId);

                    if (pinItem) {
                        pushPinManager.selectOne(issueId);
                    } else {
                        console.warn('No pin found for issue ID:', issueId);
                    }
                } catch (err) {
                    console.error('Error selecting pin for current row:', err);
                }       
        } 
     
    }, 2000);
}

export function inputBasicData(projectId) {

     document.getElementById('createIssueModal').style.display = 'flex';
    populateIssueTypes(window.projectId)
    // Reset form
    $('#createIssueForm')[0].reset();
    $('#modalIssueSubTypes').prop('disabled', true);
    $('#continueToPlacement').prop('disabled', true);
}


export async function populateIssueTypes(projectId) {
    $('#modalIssueTypes').empty();
    $('#modalIssueTypes').append($('<option>').val('').text('Select Issue Type'));

    const issueTypes = await axios.get(`/api/issues/types?projectId=${projectId}`);
    if (!issueTypes) {
        throw new Error(`Failed to load issue data: ${res.status}`);
    }
    issueTypes.data.forEach(type => {
        $('#modalIssueTypes').append($('<option>').val(type.id).text(type.title));
    });

    // Store types globally for subtype population
    window.issueTypesData = issueTypes.data;
}

export function populateModalSubTypes(selectedTypeId) {
    const subtypeDropdown = $('#modalIssueSubTypes');
    const continueButton = $('#continueToPlacement');

    if (!selectedTypeId || !window.issueTypesData) {
        subtypeDropdown.empty();
        subtypeDropdown.append($('<option>').val('').text('Select Subtype'));
        subtypeDropdown.prop('disabled', true);
        continueButton.prop('disabled', true);
        return;
    }

    const selectedType = window.issueTypesData.find(type => type.id === selectedTypeId);

    if (selectedType && selectedType.subtypes && selectedType.subtypes.length > 0) {
        subtypeDropdown.empty();
        subtypeDropdown.append($('<option>').val('').text('Select Subtype'));

        selectedType.subtypes.forEach(subtype => {
            subtypeDropdown.append($('<option>').val(subtype.id).text(subtype.title));
        });

        subtypeDropdown.prop('disabled', false);
    } else {
        subtypeDropdown.empty();
        subtypeDropdown.append($('<option>').val('').text('No subtypes available'));
        subtypeDropdown.prop('disabled', true);
    }

    // Check if form is complete to enable continue button
    validateModalForm();
}

export function validateModalForm() {
    const title = $('#issueTitle').val().trim();
    const typeId = $('#modalIssueTypes').val();
    const subtypeId = $('#modalIssueSubTypes').val();
    const continueButton = $('#continueToPlacement');

    const isFormValid = title && typeId && subtypeId;
    continueButton.prop('disabled', !isFormValid);

    return isFormValid;
}

export async function startPositionCapture() {
    const viewer = window.viewer;
    return new Promise(async (resolve, reject) => {
        if (!viewer || !viewer.model) {
            alert('Please load a 3D model first');
            reject(new Error('No model loaded'));
            return;
        }

        try {
            let pushPinExtension = await viewer.getExtension('Autodesk.BIM360.Extension.PushPin');

            if (!pushPinExtension) {
                pushPinExtension = await viewer.loadExtension('Autodesk.BIM360.Extension.PushPin');
            }

            try {
                pushPinExtension.pushPinManager.removeEventListener('pushpin.created');
                pushPinExtension.endCreateItem();
            } catch (e) {
                // Ignore if not in creation mode
            }

            const onPushpinCreated = function (e) {
                pushPinExtension.pushPinManager.removeEventListener('pushpin.created', onPushpinCreated);
                pushPinExtension.endCreateItem();

                let pin = e?.value?.data;
                // Required in order to align pushpin positioning values
                if (pushPinExtension?.getLegacyPushPinData) {
                    pin = pushPinExtension.getLegacyPushPinData(e?.value);
                }

                if (pin === null) {
                    reject(new Error('Failed to capture position'));
                    return;
                }

                let placements = buildPlacements(pin);
                console.log('placements:', placements); 
                viewer.container.style.cursor = 'default';

                resolve({ placements: placements });
            };

            pushPinExtension.pushPinManager.addEventListener('pushpin.created', onPushpinCreated);

            // Start pushpin creation mode
            pushPinExtension.startCreateItem({
                label: window.pendingIssue.title,
                status: window.pendingIssue.status || 'open',
                type: 'issues'
            });

            viewer.container.style.setProperty('cursor', 'crosshair', 'important');
        } catch (error) {
            reject(error);
        }
    });
}

export function buildPlacements(newIssue) {
    const viewer = window.viewer; 
    
    let model = viewer.model;
    let documentNode = model.getDocumentNode();
    let documentVersionUrn = window.documentVersionUrn;
    let position = getPositionData(newIssue);
    const createdAtVersion = Number(documentVersionUrn.split('version=')[1])

    // Build pins object
    let pin =
    {
        viewableInfo: {
            documentVersionUrn
        },
        position: position
    };

    // Add 3D specific data
    if (viewer.model.is3d()) {
        pin.viewerState = newIssue.viewerState;
        pin.externalId = newIssue.externalId || null;
        pin.objectId = newIssue.objectId ? String(newIssue.objectId) : null
    }

    // Build placements object
    let placements = [
        {
            type: "file",
            createdAtVersion: createdAtVersion,
            lineageUrn: documentNode.lineageUrn(),
            viewable: {
                guid: documentNode.data.guid,
                viewableId: documentNode.data.viewableID,
                name: documentNode.data.name,
                is3D: viewer.model.is3d()
            },
            pins: [pin]
        }
    ];
    return placements;
}


/**
 * Given a model, calculates the transformation needed to map coordinates
 * between Scribble (Markups Backend) coordinates and LMV coordinates.
 *
 * @param model An instance of a `Autodesk.Viewing.Model`
 */
/**
 * Given a model, calculates the transformation needed to map coordinates
 * between Scribble (Markups Backend) coordinates and LMV coordinates.
 *
 * @param model An instance of a `Autodesk.Viewing.Model`
 */
export const calculateLmvToUnitTransformation = (model) => {
    if (!model.getBoundingBox || !model.isPageCoordinates) {
        return new THREE.Matrix4().identity();
    }
    const bbox = model.getBoundingBox(false, true);
    return makeViewTransformation(
        // == LMV ==
        // Point 1:
        0,
        model.isPageCoordinates() ? bbox.max.y : 1,
        // Point 2:
        bbox.max.x,
        bbox.max.y - bbox.max.x,
        // == Scribble ==
        // Point 1:
        0,
        0,
        // Point 2:
        1,
        1
    );
};

/**
 * Uses 2 given known points of two coordinate systems to return a `THREE.Matrix4`
 * object to convert between the two coordinates.
 *
 * See https://tinyurl.com/2d-coordinates-mapping for more details.
 */
export const makeViewTransformation = (
    sx1,
    sy1,
    sx2,
    sy2,
    lx1,
    ly1,
    lx2,
    ly2
) => {
    const xTranslateFactor = (lx2 * sx1 - lx1 * sx2) / (sx1 - sx2);
    const xScalingFactor = (lx2 - lx1) / (sx2 - sx1);

    const yTranslateFactor = (ly2 * sy1 - ly1 * sy2) / (sy1 - sy2);
    const yScalingFactor = (ly2 - ly1) / (sy2 - sy1);

    // USE THE REFERENCE IMPLEMENTATION - this is critical!
    const scale = new THREE.Vector3(xScalingFactor, yScalingFactor, 1);
    const offset = new THREE.Vector3(xTranslateFactor, yTranslateFactor, 0);

    const m = new THREE.Matrix4();
    m.setPosition(offset);
    m.scale(scale);
    return m;
};

/**
 * Converts MODEL coordinates to UNIT/Surface coordinates for Leaflet/rasterized PDFs
 * (where isPageCoordinates() returns false)
 *
 * Leaflet PDF textures are stored rotated 90° in LMV, so we need to:
 * 1. Use pageToModelTransform.invert() to get the rotation
 * 2. Apply axis swap when normalizing
 */
const convertLeafletCoordinates = (model, position) => {
    const data = model.getData();
    if (!data || !data.pageToModelTransform) {
        return { x: position.x, y: position.y };
    }

    // Convert from MODEL to PAGE space (includes 90° rotation)
    const pageToModel = new THREE.Matrix4().fromArray(data.pageToModelTransform.elements);
    const modelToPage = pageToModel.clone().invert();

    const pagePos = new THREE.Vector3(position.x, position.y, position.z || 0);
    pagePos.applyMatrix4(modelToPage);

    // Get page dimensions for normalization
    const bbox = model.getBoundingBox(false, true);
    const bboxMinPage = new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.min.z);
    const bboxMaxPage = new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.max.z);
    bboxMinPage.applyMatrix4(modelToPage);
    bboxMaxPage.applyMatrix4(modelToPage);
    const pageWidth = bboxMaxPage.x - bboxMinPage.x;

    // Axis swap required because Leaflet textures are rotated 90°
    return {
        x: pagePos.y / pageWidth,
        y: Math.abs(pagePos.x) / pageWidth,
    };
};

/**
 * Converts UNIT coordinates (0-1 range) to MODEL coordinates for loading pins
 * This is the inverse of getPositionData()
 */
export function convertUnitToModelPosition(model, unitPosition) {
    if (model.is3d()) {
        // 3D models use direct coordinates
        return unitPosition;
    }

    // 2D models need transformation
    const isPageCoords = model.isPageCoordinates && model.isPageCoordinates();

    if (isPageCoords) {
        // Vector PDFs, DWGs: inverse of calculateLmvToUnitTransformation
        const lmvToUnitTransform = calculateLmvToUnitTransformation(model);
        const inverseTransform = lmvToUnitTransform.clone().invert();
        const unitVec = new THREE.Vector3(unitPosition.x, unitPosition.y, 0);
        unitVec.applyMatrix4(inverseTransform);
        return { x: unitVec.x, y: unitVec.y };
    } else {
        // Leaflet/rasterized PDFs: inverse of convertLeafletCoordinates
        const data = model.getData();
        if (!data || !data.pageToModelTransform) {
            return unitPosition;
        }

        const bbox = model.getBoundingBox(false, true);
        const pageToModel = new THREE.Matrix4().fromArray(data.pageToModelTransform.elements);
        const modelToPage = pageToModel.clone().invert();

        const bboxMinPage = new THREE.Vector3(bbox.min.x, bbox.min.y, bbox.min.z);
        const bboxMaxPage = new THREE.Vector3(bbox.max.x, bbox.max.y, bbox.max.z);
        bboxMinPage.applyMatrix4(modelToPage);
        bboxMaxPage.applyMatrix4(modelToPage);
        const pageWidth = bboxMaxPage.x - bboxMinPage.x;

        // Reverse the axis swap and normalization
        // Forward: unitX = pagePos.y / pageWidth, unitY = Math.abs(pagePos.x) / pageWidth
        // Reverse: pagePos.y = unitX * pageWidth, pagePos.x = -(unitY * pageWidth)
        const pagePos = new THREE.Vector3(
            -(unitPosition.y * pageWidth),  // Negative because Math.abs() was applied in forward direction
            unitPosition.x * pageWidth,
            0
        );

        // Convert from page to model space
        pagePos.applyMatrix4(pageToModel);
        return { x: pagePos.x, y: pagePos.y };
    }
}

export function getPositionData(issue) {
    let model = window.viewer.model;
    let position = {
        x: issue.position.x,
        y: issue.position.y,
        ...(model.is3d() && { z: issue.position.z })
    };

    if (!model.is3d()) {
        const isPageCoords = model.isPageCoordinates && model.isPageCoordinates();

        if (isPageCoords) {
            const lmvToUnitTransform = calculateLmvToUnitTransformation(model);
            const transformed = new THREE.Vector3(issue.position.x, issue.position.y, issue.position.z || 0);
            transformed.applyMatrix4(lmvToUnitTransform);
            position = { x: transformed.x, y: transformed.y };
        } else {
            position = convertLeafletCoordinates(model, issue.position);
        }
    }

    return position;
}