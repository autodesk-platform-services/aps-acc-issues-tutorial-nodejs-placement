const { Scopes } = require('@aps_sdk/authentication');
require('dotenv').config();

let { APS_CLIENT_ID, APS_CLIENT_SECRET, APS_CALLBACK_URL, SERVER_SESSION_SECRET, PORT } = process.env;
if (!APS_CLIENT_ID || !APS_CLIENT_SECRET || !APS_CALLBACK_URL || !SERVER_SESSION_SECRET) {
    console.warn('Missing some of the environment variables.');
    process.exit(1);
}
const INTERNAL_TOKEN_SCOPES = [Scopes.DataRead, Scopes.DataWrite,Scopes.AccountRead,Scopes.ViewablesRead];
PORT = PORT || 8080;

const APS_BASE_URL = 'https://developer.api.autodesk.com';
const betaEndpoints = { 
     pins_batch_get:`${APS_BASE_URL}/construction/issues/v1/projects/{0}/pins:batch-get`,
     placements_upsert:`${APS_BASE_URL}/construction/issues/v1/projects/{0}/issues/{1}/placements:upsert`
} 

module.exports = {
    APS_CLIENT_ID,
    APS_CLIENT_SECRET,
    APS_CALLBACK_URL,
    SERVER_SESSION_SECRET,
    INTERNAL_TOKEN_SCOPES,
    PORT,
    betaEndpoints
};